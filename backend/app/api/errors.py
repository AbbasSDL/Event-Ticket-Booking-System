from fastapi import Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

_AUTH_BODY_FIELDS = {
    "email": "Enter a valid email address.",
    "password": "Enter a password between 8 and 128 characters.",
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
            message = _AUTH_BODY_FIELDS.get(location[1], message)
        details.append({"loc": location, "type": kind, "msg": message})
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": details},
    )
