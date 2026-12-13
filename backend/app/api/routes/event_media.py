from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.dependencies import require_admin
from app.core.event_images import IMAGE_EXTENSIONS, MAX_EVENT_IMAGE_BYTES, matches_image_signature
from app.db.session import get_db
from app.models.user import User
from app.repositories.event import EventRepository
from app.schemas.events import EventImageLinkRequest, EventResponse
from app.services.event_import import EventImportError, download_event_image
from app.services.event_media import store_event_image
from app.services.events import EventNotFound

router = APIRouter()


@router.post("/image-preview", response_class=Response)
def preview_event_image(
    payload: EventImageLinkRequest,
    _admin: User = Depends(require_admin),
) -> Response:
    try:
        image, media_type = download_event_image(payload.image_url.strip())
    except EventImportError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(error),
        ) from error
    return Response(content=image, media_type=media_type)


def _image_too_large() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
        detail="Event images must be 5 MB or smaller.",
    )


async def read_event_image(request: Request) -> tuple[bytes, str]:
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    extension = IMAGE_EXTENSIONS.get(content_type)
    if extension is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a JPEG, PNG, or WebP image.",
        )

    declared_size = request.headers.get("content-length")
    if declared_size is not None:
        try:
            size = int(declared_size)
            if size < 0:
                raise ValueError
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Content-Length header.",
            ) from None
        if size > MAX_EVENT_IMAGE_BYTES:
            raise _image_too_large()

    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_EVENT_IMAGE_BYTES:
            raise _image_too_large()
        data.extend(chunk)

    image = bytes(data)
    if not matches_image_signature(content_type, image):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="The uploaded file is not a supported image.",
        )
    return image, extension


@router.put("/{event_id}/image", response_model=EventResponse)
async def upload_event_image(
    event_id: int,
    request: Request,
    session: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> EventResponse:
    event = await run_in_threadpool(EventRepository.get_by_id, session, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    image, extension = await read_event_image(request)
    try:
        updated = await run_in_threadpool(
            store_event_image, session, request.app.state.media_directory, event_id, image, extension
        )
    except EventNotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found") from None
    return EventResponse.model_validate(updated)
