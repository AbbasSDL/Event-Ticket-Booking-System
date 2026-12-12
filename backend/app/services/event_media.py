import logging
from pathlib import Path, PurePosixPath
from uuid import uuid4

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.event import Event
from app.services.events import EventNotFound, EventService

logger = logging.getLogger(__name__)


def _remove_image(path: Path) -> None:
    try:
        path.unlink(missing_ok=True)
    except OSError:
        logger.warning("Could not remove an event media file", exc_info=True)


def store_event_image(
    session: Session,
    media_directory: Path,
    event_id: int,
    image: bytes,
    extension: str,
) -> Event:
    directory = media_directory / "events"
    directory.mkdir(parents=True, exist_ok=True)
    image_path = directory / f"{uuid4().hex}{extension}"

    try:
        image_path.write_bytes(image)
        event, previous_url = EventService().update_image_url(
            session, event_id, f"/media/events/{image_path.name}"
        )
    except (EventNotFound, OSError, SQLAlchemyError):
        session.rollback()
        _remove_image(image_path)
        raise

    if previous_url and previous_url.startswith("/media/events/"):
        filename = PurePosixPath(previous_url).name
        if filename and filename not in {".", "..", image_path.name}:
            _remove_image(directory / filename)
    return event
