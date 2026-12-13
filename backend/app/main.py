from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from starlette.responses import Response

from app.api.errors import validation_error
from app.api.routes.auth import router as auth_router
from app.api.routes.bookings import router as bookings_router
from app.api.routes.events import router as events_router
from app.config import Settings
from app.services.auth import AuthService


def create_app(
    settings: Settings | None = None,
    session_factory: Callable[[], Session] | None = None,
) -> FastAPI:
    settings = settings or Settings()
    engine = None
    if session_factory is None:
        engine = create_engine(settings.database_url, pool_pre_ping=True)
        session_factory = sessionmaker(
            bind=engine,
            autoflush=False,
            expire_on_commit=False,
        )

    app = FastAPI(title="Event Ticket Booking API")
    app.add_exception_handler(RequestValidationError, validation_error)

    @app.middleware("http")
    async def response_headers(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    app.state.settings = settings
    app.state.session_factory = session_factory
    app.state.engine = engine
    app.state.media_directory = settings.media_directory
    app.state.auth_service = AuthService(
        jwt_secret_key=settings.jwt_secret_key.get_secret_value(),
        access_token_expire_minutes=settings.access_token_expire_minutes,
    )
    settings.media_directory.mkdir(parents=True, exist_ok=True)
    app.mount(
        "/media",
        StaticFiles(directory=settings.media_directory),
        name="media",
    )
    app.include_router(auth_router)
    app.include_router(events_router)
    app.include_router(bookings_router)
    return app


app = create_app()
