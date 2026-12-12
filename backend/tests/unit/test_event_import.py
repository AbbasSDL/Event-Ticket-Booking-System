import base64
import socket

import pytest

from app.services import event_import
from app.services.event_import import EventImportError


def test_import_preview_extracts_event_fields_and_downloads_image(monkeypatch):
    image = b"\x89PNG\r\n\x1a\nvalid"
    page = b"""
    <html>
      <head>
        <meta property="og:title" content="Fallback title">
        <script type="application/ld+json">
          {
            "@type": "MusicEvent",
            "name": "Summer Concert",
            "startDate": "2030-08-15T18:00:00+00:00",
            "location": {"@type": "Place", "name": "City Hall"},
            "genre": "Music",
            "offers": {"@type": "Offer", "price": "25.00"},
            "image": "/poster.png"
          }
        </script>
      </head>
    </html>
    """
    fetched: list[str] = []

    def fake_fetch(url: str, *, max_bytes: int, accept: str):
        fetched.append(url)
        if url.endswith("/poster.png"):
            assert max_bytes == event_import.MAX_EVENT_IMAGE_BYTES
            return event_import._FetchedResource("image/png", image, url)
        assert max_bytes == event_import.MAX_PAGE_BYTES
        return event_import._FetchedResource("text/html", page, url)

    monkeypatch.setattr(event_import, "_fetch_public_resource", fake_fetch)

    result = event_import.get_event_import_preview(
        "https://events.example/summer"
    )

    assert result["name"] == "Summer Concert"
    assert result["venue"] == "City Hall"
    assert result["category"] == "Music"
    assert result["starts_at"] == "2030-08-15T18:00:00+00:00"
    assert result["ticket_price"] == "25.00"
    assert result["image_base64"] == base64.b64encode(image).decode("ascii")
    assert result["image_media_type"] == "image/png"
    assert result["warnings"] == []
    assert fetched == [
        "https://events.example/summer",
        "https://events.example/poster.png",
    ]


def test_import_preview_rejects_loopback_addresses_before_connecting(monkeypatch):
    def unexpected_dns_lookup(*args, **kwargs):
        raise AssertionError("Loopback addresses must be rejected before DNS.")

    monkeypatch.setattr(socket, "getaddrinfo", unexpected_dns_lookup)

    with pytest.raises(EventImportError, match="public internet"):
        event_import._validated_url("http://127.0.0.1/private")


def test_import_preview_rejects_non_public_dns_results(monkeypatch):
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *args, **kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.12", 443)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("203.0.113.42", 443)),
        ],
    )

    with pytest.raises(EventImportError, match="public internet"):
        event_import._validated_url("https://events.example/page")


def test_import_preview_revalidates_redirect_destinations(monkeypatch):
    class RedirectResponse:
        status = 302

        @staticmethod
        def getheader(name: str):
            return "http://127.0.0.1/private" if name == "Location" else None

    class RedirectConnection:
        def __init__(self, *args, **kwargs):
            pass

        @staticmethod
        def request(*args, **kwargs):
            pass

        @staticmethod
        def getresponse():
            return RedirectResponse()

        @staticmethod
        def close():
            pass

    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda *args, **kwargs: [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("8.8.8.8", 80)),
        ],
    )
    monkeypatch.setattr(
        event_import,
        "_PinnedHTTPConnection",
        RedirectConnection,
    )

    with pytest.raises(EventImportError, match="public internet"):
        event_import._fetch_public_resource(
            "http://events.example/page",
            max_bytes=1024,
            accept="text/html",
        )


def test_import_preview_rejects_nonstandard_ports():
    with pytest.raises(EventImportError, match="standard HTTP or HTTPS port"):
        event_import._validated_url("https://events.example:8443/page")


def test_import_uses_the_final_page_url_for_relative_images(monkeypatch):
    requests = []

    def fetch(url, *, max_bytes, accept):
        requests.append(url)
        if len(requests) == 1:
            return event_import._FetchedResource(
                "text/html",
                b'<meta property="og:title" content="Conference"><meta property="og:image" content="poster.png">',
                "https://events.example/venues/10/details",
            )
        return event_import._FetchedResource("image/png", b"\x89PNG\r\n\x1a\nposter", url)

    monkeypatch.setattr(event_import, "_fetch_public_resource", fetch)

    preview = event_import.get_event_import_preview("https://events.example/conference")

    assert requests[1] == "https://events.example/venues/10/poster.png"
    assert preview["name"] == "Conference"
    assert preview["image_media_type"] == "image/png"
