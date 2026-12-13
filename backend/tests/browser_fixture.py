"""Serve a disposable, seeded Eventide instance for the browser checks."""

import os
import secrets
import struct
import zlib
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

scratch = Path(os.environ["EVENTIDE_VALIDATION_DIR"])
scratch.mkdir(parents=True, exist_ok=True)
root = Path(os.environ["EVENTIDE_VALIDATION_DIST"]).resolve()
os.environ["DATABASE_URL"] = "sqlite+pysqlite:///" + str(scratch / "test.db")
os.environ["JWT_SECRET_KEY"] = secrets.token_hex(32)
os.environ["MEDIA_DIRECTORY"] = str(scratch / "media")

from app.core.security import hash_password
from app.db.base import Base
from app.main import app
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.services import event_import

_DEMO_IMPORT_URL = "https://events.example.com/eventide-demo"
_DEMO_IMPORT_IMAGE = "https://events.example.com/poster.png"
_DEMO_IMPORT_HTML = b"""
<title>Browser Verification Conference</title>
<script type="application/ld+json">
  {
    "@type": "Event",
    "name": "Browser Verification Conference",
    "startDate": "2032-11-17T18:00:00Z",
    "location": {"name": "Browser Test Hall"},
    "genre": "Tech",
    "offers": {"price": "16.00"},
    "image": "/poster.png"
  }
</script>
"""

password_hash = hash_password("Synthetic-only!123")

def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

def poster():
    width, height = 320, 160
    rows = (
        b"\0" + bytes(
            channel
            for x in range(width)
            for channel in (30 + x // 4, 55 + y // 2, 105 + (x + y) // 5)
        )
        for y in range(height)
    )
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(b"".join(rows)))
        + chunk(b"IEND", b"")
    )

def _fixture_fetch(url: str, *, max_bytes: int, accept: str) -> event_import._FetchedResource:
    if url == _DEMO_IMPORT_URL:
        return event_import._FetchedResource("text/html", _DEMO_IMPORT_HTML, url)
    if url == _DEMO_IMPORT_IMAGE:
        return event_import._FetchedResource("image/png", poster(), url)
    raise event_import.EventImportError("No event details were found on that page.")


# Keep all browser scenarios on synthetic data. The importer still parses the HTML and image.
event_import._fetch_public_resource = _fixture_fetch

media = scratch / "media" / "events"
media.mkdir(parents=True, exist_ok=True)
(media / "sample.png").write_bytes(poster())
Base.metadata.create_all(app.state.engine)
with Session(app.state.engine) as db:
    if not db.scalar(select(func.count(User.id))):
        user = User(
            email="viewer@example.com",
            full_name="Demo Viewer",
            phone_number="+919876501234",
            password_hash=password_hash,
            role="user",
        )
        admin = User(
            email="organizer@example.com", password_hash=password_hash, role="admin"
        )
        qa_admin = User(
            email="qa-organizer@example.com", password_hash=password_hash, role="admin"
        )
        db.add_all((user, admin, qa_admin))

        event_definitions = [
            ("Q2B-QUANTUM", "Quantum Futures", "Hall A", "Quantum", 12, "120.00", None),
            ("NVIDIA-GTC", "Hardware Lab", "Exhibit Hall", "Hardware", 0, "38.25", None),
            ("NEURIPS", "Applied AI Forum", "Convention Center", "AI", 8, "250.00", None),
            (
                "TECH-NIGHT", "Technology Night", "Main Stage", "Tech",
                20, "1234.50", "/media/events/sample.png",
            ),
        ]
        first_date = datetime(2032, 6, 1, 15, tzinfo=UTC)
        events = [
            Event(
                event_code=code,
                name=name,
                venue=venue,
                category=category,
                seats_available=seats,
                ticket_price=Decimal(price),
                starts_at=first_date + timedelta(days=index),
                image_url=image,
            )
            for index, (code, name, venue, category, seats, price, image)
            in enumerate(event_definitions)
        ]
        db.add_all(events)
        db.flush()
        db.add_all([
            Booking(
                user_id=user.id,
                event_id=events[0].id,
                tickets=1,
                total_price=Decimal("120.00"),
                payment_method="demo_card",
                status="confirmed",
            ),
            Booking(
                user_id=user.id,
                event_id=events[1].id,
                tickets=1,
                total_price=Decimal("38.25"),
                payment_method="demo_upi",
                status="cancelled",
            ),
        ])
        db.commit()


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    asset = (root / path).resolve()
    if root not in asset.parents and asset != root:
        raise HTTPException(404)
    if asset.is_file():
        return FileResponse(asset)
    if path.startswith(("api/", "assets/", "media/")):
        raise HTTPException(404)
    return FileResponse(root / "index.html")
