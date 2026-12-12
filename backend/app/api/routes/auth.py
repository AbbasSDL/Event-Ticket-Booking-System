from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_auth_service, get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from app.services.auth import AuthService, EmailAlreadyRegistered

router = APIRouter(prefix="/api/auth", tags=["authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    session: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> UserResponse:
    try:
        user = service.register(
            session,
            str(payload.email),
            payload.password,
            payload.full_name,
            payload.phone_number,
            payload.gender,
            payload.address,
        )
    except EmailAlreadyRegistered:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from None
    return UserResponse.model_validate(user)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> UserResponse:
    if user.role == "user" and not payload.phone_number:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Phone number is required for user profiles",
        )
    updated_user = service.update_profile(
        session,
        user,
        payload.full_name,
        payload.phone_number,
        payload.gender,
        payload.address,
    )
    return UserResponse.model_validate(updated_user)


@router.get("/profile", response_model=UserResponse)
def get_profile(
    user: User = Depends(get_current_user),
) -> UserResponse:
    return UserResponse.model_validate(user)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    session: Session = Depends(get_db),
    service: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    user = service.authenticate(session, str(payload.email), payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenResponse(
        access_token=service.create_token(user),
        expires_in=service.access_token_expire_minutes * 60,
        role=user.role,
        profile_complete=bool(user.full_name and user.full_name.strip()),
    )
