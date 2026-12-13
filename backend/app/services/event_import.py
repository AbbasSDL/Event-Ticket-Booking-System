import base64
import http.client
import ipaddress
import json
import socket
import ssl
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, InvalidOperation
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, urlunsplit


from app.core.event_images import IMAGE_EXTENSIONS, MAX_EVENT_IMAGE_BYTES, matches_image_signature

MAX_PAGE_BYTES = 2 * 1024 * 1024
MAX_REDIRECTS = 5
REQUEST_TIMEOUT_SECONDS = 8

class EventImportError(Exception):
    pass


@dataclass(frozen=True)
class _FetchedResource:
    content_type: str
    content: bytes
    url: str


@dataclass(frozen=True)
class _ValidatedUrl:
    hostname: str
    port: int
    address: str
    request_target: str
    host_header: str
    secure: bool


class _PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host: str, port: int, address: str) -> None:
        super().__init__(host, port, timeout=REQUEST_TIMEOUT_SECONDS)
        self._address = address

    def connect(self) -> None:
        self.sock = socket.create_connection(
            (self._address, self.port),
            self.timeout,
        )


class _PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host: str, port: int, address: str) -> None:
        super().__init__(host, port, timeout=REQUEST_TIMEOUT_SECONDS)
        self._address = address

    def connect(self) -> None:
        raw_socket = socket.create_connection(
            (self._address, self.port),
            self.timeout,
        )
        try:
            context = self._context or ssl.create_default_context()
            self.sock = context.wrap_socket(
                raw_socket,
                server_hostname=self.host,
            )
        except (OSError, ssl.SSLError, ValueError):
            raw_socket.close()
            raise


def _validated_url(value: str) -> _ValidatedUrl:
    if len(value) > 2048 or any(ord(char) < 33 or ord(char) == 127 for char in value):
        raise EventImportError("Enter a valid public event page URL.")

    try:
        parsed = urlsplit(value)
        hostname = parsed.hostname
        port = parsed.port
    except ValueError as error:
        raise EventImportError("Enter a valid public event page URL.") from error

    if (
        parsed.scheme.lower() not in {"http", "https"}
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise EventImportError("Only public HTTP or HTTPS event page links are supported.")

    secure = parsed.scheme.lower() == "https"
    expected_port = 443 if secure else 80
    if port not in (None, expected_port):
        raise EventImportError("Event links must use the standard HTTP or HTTPS port.")
    port = expected_port

    try:
        hostname = hostname.encode("idna").decode("ascii").rstrip(".")
        try:
            literal_address = ipaddress.ip_address(hostname)
            addresses = [literal_address]
        except ValueError:
            records = socket.getaddrinfo(
                hostname,
                port,
                type=socket.SOCK_STREAM,
            )
            addresses = list(
                {
                    ipaddress.ip_address(record[4][0].split("%", 1)[0])
                    for record in records
                }
            )
    except (UnicodeError, OSError, ValueError) as error:
        raise EventImportError("The event page host could not be resolved.") from error

    if not addresses or any(not address.is_global for address in addresses):
        raise EventImportError("Event links must resolve only to public internet addresses.")

    path = parsed.path or "/"
    request_target = urlunsplit(("", "", path, parsed.query, ""))
    host_header = f"[{hostname}]" if ":" in hostname else hostname
    return _ValidatedUrl(
        hostname=hostname,
        port=port,
        address=str(addresses[0]),
        request_target=request_target,
        host_header=host_header,
        secure=secure,
    )


def _fetch_public_resource(
    url: str,
    *,
    max_bytes: int,
    accept: str,
) -> _FetchedResource:
    current_url = url
    for redirect_number in range(MAX_REDIRECTS + 1):
        target = _validated_url(current_url)
        connection: http.client.HTTPConnection
        if target.secure:
            connection = _PinnedHTTPSConnection(
                target.hostname,
                target.port,
                target.address,
            )
        else:
            connection = _PinnedHTTPConnection(
                target.hostname,
                target.port,
                target.address,
            )

        try:
            connection.request(
                "GET",
                target.request_target,
                headers={
                    "Accept": accept,
                    "Accept-Encoding": "identity",
                    "Connection": "close",
                    "Host": target.host_header,
                    "User-Agent": "EventideEventImporter/1.0",
                },
            )
            response = connection.getresponse()
            if response.status in {301, 302, 303, 307, 308}:
                location = response.getheader("Location")
                if not location or redirect_number == MAX_REDIRECTS:
                    raise EventImportError("The event page has too many redirects.")
                current_url = urljoin(current_url, location)
                continue
            if response.status != 200:
                raise EventImportError(
                    f"The event page returned HTTP {response.status}."
                )

            content_length = response.getheader("Content-Length")
            if content_length:
                try:
                    declared_size = int(content_length)
                    if declared_size < 0:
                        raise EventImportError(
                            "The event page returned an invalid response size."
                        )
                    if declared_size > max_bytes:
                        raise EventImportError("The event page response is too large.")
                except ValueError as error:
                    raise EventImportError(
                        "The event page returned an invalid response size."
                    ) from error

            content_encoding = response.getheader("Content-Encoding", "identity")
            if content_encoding.lower() != "identity":
                raise EventImportError("Compressed event page responses are not supported.")

            body = response.read(max_bytes + 1)
            if len(body) > max_bytes:
                raise EventImportError("The event page response is too large.")
            content_type = response.getheader("Content-Type", "").split(";", 1)[0]
            return _FetchedResource(content_type.strip().lower(), body, current_url)
        except (OSError, ssl.SSLError, http.client.HTTPException) as error:
            raise EventImportError("The event page could not be downloaded.") from error
        finally:
            connection.close()

    raise EventImportError("The event page has too many redirects.")


def download_event_image(url: str) -> tuple[bytes, str]:
    try:
        image = _fetch_public_resource(
            url,
            max_bytes=MAX_EVENT_IMAGE_BYTES,
            accept=", ".join(IMAGE_EXTENSIONS),
        )
    except EventImportError as error:
        raise EventImportError(
            "The image could not be downloaded. Check that the link is public and the image is 5 MB or smaller."
        ) from error
    if not matches_image_signature(image.content_type, image.content):
        raise EventImportError("The link must point to a JPEG, PNG, or WebP image.")
    return image.content, image.content_type


class _EventPageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.metadata: dict[str, str] = {}
        self.title_parts: list[str] = []
        self.json_ld_scripts: list[str] = []
        self._in_title = False
        self._in_json_ld = False
        self._script_parts: list[str] = []

    def handle_starttag(
        self,
        tag: str,
        attrs: list[tuple[str, str | None]],
    ) -> None:
        attributes = {key.lower(): value for key, value in attrs if value is not None}
        if tag == "meta":
            key = (
                attributes.get("property")
                or attributes.get("name")
                or attributes.get("itemprop")
                or ""
            ).lower()
            content = attributes.get("content", "").strip()
            if key and content and key not in self.metadata:
                self.metadata[key] = content
        elif tag == "title":
            self._in_title = True
        elif (
            tag == "script"
            and attributes.get("type", "").lower() == "application/ld+json"
        ):
            self._in_json_ld = True
            self._script_parts = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        elif tag == "script" and self._in_json_ld:
            self._in_json_ld = False
            script = "".join(self._script_parts).strip()
            if script:
                self.json_ld_scripts.append(script)
            self._script_parts = []

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title_parts.append(data)
        if self._in_json_ld:
            self._script_parts.append(data)


def _event_objects(value: object, depth: int = 0) -> list[dict[str, object]]:
    if depth > 8:
        return []
    if isinstance(value, list):
        return [
            event
            for item in value
            for event in _event_objects(item, depth + 1)
        ]
    if not isinstance(value, dict):
        return []

    event_type = value.get("@type")
    event_types = event_type if isinstance(event_type, list) else [event_type]
    if any(
        isinstance(item, str) and item.lower().endswith("event")
        for item in event_types
    ):
        return [value]
    return [
        event
        for child in value.values()
        for event in _event_objects(child, depth + 1)
    ]


def _text(value: object, max_length: int) -> str | None:
    if isinstance(value, str):
        cleaned = " ".join(value.split())
        return cleaned[:max_length] or None
    return None


def _event_date(value: object) -> str | None:
    raw = _text(value, 100)
    if not raw:
        return None
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        return None
    return parsed.isoformat()


def _event_price(value: object) -> str | None:
    try:
        price = Decimal(str(value))
        if (
            not price.is_finite()
            or price < 0
            or price > Decimal("99999999.99")
            or price.quantize(Decimal("0.01")) != price
        ):
            return None
    except (InvalidOperation, ValueError):
        return None
    return format(price, ".2f")


def _first_offer_price(offers: object) -> str | None:
    values = offers if isinstance(offers, list) else [offers]
    for offer in values:
        if isinstance(offer, dict):
            price = _event_price(offer.get("price"))
            if price is not None:
                return price
    return None


def _image_url(
    event: dict[str, object],
    parser: _EventPageParser,
    page_url: str,
) -> str | None:
    image = event.get("image")
    if isinstance(image, list):
        image = image[0] if image else None
    if isinstance(image, dict):
        image = image.get("url") or image.get("contentUrl")
    image = _text(image, 2048) or parser.metadata.get("og:image")
    return urljoin(page_url, image) if image else None


def _event_fields(
    parser: _EventPageParser,
    page_url: str,
) -> tuple[dict[str, str | None], str | None]:
    event: dict[str, object] = {}
    for script in parser.json_ld_scripts:
        if len(script) > 512 * 1024:
            continue
        try:
            data = json.loads(script)
        except json.JSONDecodeError:
            continue
        matches = _event_objects(data)
        if matches:
            event = matches[0]
            break

    location = event.get("location")
    if isinstance(location, list):
        location = location[0] if location else None
    venue = location.get("name") if isinstance(location, dict) else location
    offers = event.get("offers")
    genre = event.get("genre") or event.get("keywords")
    if isinstance(genre, list):
        genre = genre[0] if genre else None

    fields = {
        "name": (
            _text(event.get("name"), 200)
            or _text(parser.metadata.get("og:title"), 200)
            or _text("".join(parser.title_parts), 200)
        ),
        "venue": _text(venue, 200),
        "category": (
            _text(genre, 50)
            or _text(parser.metadata.get("category"), 50)
        ),
        "starts_at": _event_date(event.get("startDate")),
        "ticket_price": _first_offer_price(offers),
    }
    return fields, _image_url(event, parser, page_url)


def get_event_import_preview(source_url: str) -> dict[str, object]:
    page = _fetch_public_resource(
        source_url,
        max_bytes=MAX_PAGE_BYTES,
        accept="text/html,application/xhtml+xml",
    )
    if page.content_type not in {"text/html", "application/xhtml+xml"}:
        raise EventImportError("The link must point to a public HTML event page.")

    parser = _EventPageParser()
    parser.feed(page.content.decode("utf-8", errors="replace"))
    event_fields, image_url = _event_fields(parser, page.url)
    fields: dict[str, object] = {
        **event_fields,
        "image_base64": None,
        "image_media_type": None,
        "warnings": [],
    }
    if not any(
        fields[key]
        for key in ("name", "venue", "category", "starts_at", "ticket_price")
    ):
        raise EventImportError("No event details were found on that page.")

    if image_url:
        try:
            content, media_type = download_event_image(image_url)
            fields["image_base64"] = base64.b64encode(content).decode("ascii")
            fields["image_media_type"] = media_type
        except EventImportError:
            fields["warnings"] = [
                "The page image could not be imported. Upload a file or paste a direct image URL."
            ]
    else:
        fields["warnings"] = ["No event image was found on the page."]

    return fields
