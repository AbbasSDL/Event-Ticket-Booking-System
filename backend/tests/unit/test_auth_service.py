import pytest
from pwdlib import PasswordHash

from app.models.user import User
from app.services.auth import AuthService, EmailAlreadyRegistered


def test_register_stores_a_password_hash_and_assigns_regular_role(db_session):
    service = AuthService(jwt_secret_key="test-secret")

    user = service.register(
        db_session,
        email="  Attendee@example.com ",
        password="correct-horse-battery",
        full_name="Attendee Example",
        phone_number="+1 555 0100",
    )

    assert user.email == "attendee@example.com"
    assert user.role == "user"
    assert user.password_hash != "correct-horse-battery"
    assert PasswordHash.recommended().verify(
        "correct-horse-battery",
        user.password_hash,
    )


def test_register_rejects_duplicate_email_case_insensitively(db_session):
    service = AuthService(jwt_secret_key="test-secret")
    service.register(
        db_session,
        email="attendee@example.com",
        password="correct-horse-battery",
        full_name="Attendee Example",
        phone_number="+1 555 0100",
    )

    with pytest.raises(EmailAlreadyRegistered):
        service.register(
            db_session,
            email="ATTENDEE@example.com",
            password="another-correct-password",
            full_name="Another Attendee",
            phone_number="+1 555 0101",
        )


def test_authenticate_returns_user_only_for_matching_password(db_session):
    service = AuthService(jwt_secret_key="test-secret")
    service.register(
        db_session,
        email="attendee@example.com",
        password="correct-horse-battery",
        full_name="Attendee Example",
        phone_number="+1 555 0100",
    )

    assert service.authenticate(
        db_session,
        email="attendee@example.com",
        password="correct-horse-battery",
    ) is not None
    assert service.authenticate(
        db_session,
        email="attendee@example.com",
        password="incorrect-password",
    ) is None


