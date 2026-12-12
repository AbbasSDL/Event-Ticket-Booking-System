import jwt
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user import UserRepository


class EmailAlreadyRegistered(Exception):
    pass


class AuthService:
    def __init__(
        self,
        jwt_secret_key: str,
        access_token_expire_minutes: int = 30,
    ) -> None:
        self.jwt_secret_key = jwt_secret_key
        self.access_token_expire_minutes = access_token_expire_minutes
        self.users = UserRepository()

    def register(
        self,
        session: Session,
        email: str,
        password: str,
        full_name: str,
        phone_number: str,
        gender: str | None = None,
        address: str | None = None,
    ) -> User:
        normalized_email = email.strip().lower()
        if self.users.get_by_email(session, normalized_email) is not None:
            raise EmailAlreadyRegistered

        user = User(
            email=normalized_email,
            full_name=full_name.strip(),
            phone_number=phone_number,
            gender=gender,
            address=address,
            password_hash=hash_password(password),
            role="user",
        )
        session.add(user)

        try:
            session.commit()
        except IntegrityError as error:
            session.rollback()
            if self.users.get_by_email(session, normalized_email) is not None:
                raise EmailAlreadyRegistered from error
            raise

        session.refresh(user)
        return user

    def update_profile(
        self,
        session: Session,
        user: User,
        full_name: str,
        phone_number: str | None,
        gender: str | None,
        address: str | None,
    ) -> User:
        user.full_name = full_name.strip()
        user.phone_number = phone_number
        user.gender = gender
        user.address = address
        session.commit()
        session.refresh(user)
        return user

    def authenticate(
        self,
        session: Session,
        email: str,
        password: str,
    ) -> User | None:
        user = self.users.get_by_email(session, email.strip().lower())
        if user is None or not verify_password(password, user.password_hash):
            return None
        return user

    def create_token(self, user: User) -> str:
        return create_access_token(
            user_id=user.id,
            role=user.role,
            secret_key=self.jwt_secret_key,
            expires_in_minutes=self.access_token_expire_minutes,
        )

    def decode_token(self, token: str) -> dict[str, object]:
        return jwt.decode(
            token,
            self.jwt_secret_key,
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
