from fastapi import Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.security import NEW_PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, WEAK_PASSWORD_MESSAGE
from app.schemas.auth import INDIAN_MOBILE_MESSAGE

_AUTH_BODY_FIELDS = {
    "email": "Enter a valid email address.",
    "password": f"Enter a password between 8 and {PASSWORD_MAX_LENGTH} characters.",
    "phone_number": INDIAN_MOBILE_MESSAGE,
}


async def validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    details = []
    for issue in error.errors():
        location = issue["loc"]
        kind = issue["type"]
        # Arbitrary JSON keys and validation inputs can contain private account data.
        if kind == "extra_forbidden":
            location = location[:1]
        message = issue["msg"]
        if request.url.path.startswith("/api/auth/") and len(location) > 1:
            field = location[1]
            if field == "password" and request.url.path.endswith("/register"):
                message = (
                    WEAK_PASSWORD_MESSAGE
                    if kind == "value_error"
                    else f"Enter a password between {NEW_PASSWORD_MIN_LENGTH} and {PASSWORD_MAX_LENGTH} characters."
                )
            else:
                message = _AUTH_BODY_FIELDS.get(field, message)
        details.append({"loc": location, "type": kind, "msg": message})
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": details},
    )
