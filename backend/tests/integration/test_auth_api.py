from datetime import UTC, datetime

import jwt
import pytest
from sqlalchemy import select

from app.core.security import hash_password
from app.models.user import User


def test_register_returns_safe_user_and_never_promotes_to_admin(client):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "attendee@example.com",
            "password": "correct-horse-battery",
            "full_name": "Attendee Example",
            "phone_number": "+91 98765-43210",
            "gender": "Prefer not to say",
            "address": "100 Event Street",
        },
    )

    assert response.status_code == 201
    assert response.json()["email"] == "attendee@example.com"
    assert response.json()["full_name"] == "Attendee Example"
    assert response.json()["phone_number"] == "+919876543210"
    assert response.json()["gender"] == "Prefer not to say"
    assert response.json()["address"] == "100 Event Street"
    assert response.json()["role"] == "user"
    assert "password" not in response.json()
    assert "password_hash" not in response.json()


def test_register_rejects_admin_role_in_request(client):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "attacker@example.com",
            "password": "correct-horse-battery",
            "full_name": "Attacker Example",
            "phone_number": "+91 98765-43210",
            "role": "admin",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize("full_name", ["", "   "])
def test_register_rejects_blank_full_name(client, full_name):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "attendee@example.com",
            "password": "correct-horse-battery",
            "full_name": full_name,
            "phone_number": "+91 98765-43210",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "phone_number",
    [None, "", "   ", "5123456789", "987654321", "98765432100", "98765a3210", "+1 202-555-0100"],
)
def test_register_requires_a_valid_indian_mobile_number(client, phone_number):
    payload = {
        "email": "attendee@example.com",
        "password": "correct-horse-battery",
        "full_name": "Attendee Example",
    }
    if phone_number is not None:
        payload["phone_number"] = phone_number

    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("password", "error_type"),
    [
        ("Short123", "string_too_short"),
        ("Password123456789!", "value_error"),
        ("123456789012345", "value_error"),
        ("abcabcabcabcabc", "value_error"),
        ("m" * 129, "string_too_long"),
    ],
)
def test_registration_rejects_predictable_passwords_and_invalid_lengths(client, password, error_type):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "new-user@example.com",
            "password": password,
            "full_name": "New User",
            "phone_number": "9876543210",
        },
    )

    assert response.status_code == 422
    issue = response.json()["detail"][0]
    assert issue["loc"] == ["body", "password"]
    assert issue["type"] == error_type
    assert password not in response.text


def test_an_existing_account_can_sign_in_with_its_original_password(client):
    password = "12341234"
    with client.app.state.session_factory() as session:
        session.add(
            User(email="existing@example.com", password_hash=hash_password(password), role="admin")
        )
        session.commit()

    response = client.post(
        "/api/auth/login", json={"email": "existing@example.com", "password": password}
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


@pytest.mark.parametrize("email", ["not-an-email", "missing-domain@"])
@pytest.mark.parametrize(
    "endpoint",
    ["/api/auth/register", "/api/auth/login"],
)
def test_auth_rejects_malformed_email(client, endpoint, email):
    response = client.post(
        endpoint,
        json={
            "email": email,
            "password": "correct-horse-battery",
            "full_name": "Test User",
            "phone_number": "+91 98765-43210",
        },
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "email"]


def test_register_rejects_duplicate_email(client):
    payload = {
        "email": "attendee@example.com",
        "password": "correct-horse-battery",
        "full_name": "Attendee Example",
        "phone_number": "+91 98765-43210",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201

    response = client.post(
        "/api/auth/register",
        json={**payload, "email": "ATTENDEE@example.com"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists"


def test_login_returns_bearer_token_for_valid_credentials(client):
    client.post(
        "/api/auth/register",
        json={
            "email": "attendee@example.com",
            "password": "correct-horse-battery",
            "full_name": "Attendee Example",
            "phone_number": "+91 98765-43210",
        },
    )

    response = client.post(
        "/api/auth/login",
        json={
            "email": "attendee@example.com",
            "password": "correct-horse-battery",
        },
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]
    assert response.json()["role"] == "user"
    claims = jwt.decode(
        response.json()["access_token"],
        "test-only-secret-key-with-at-least-32-characters",
        algorithms=["HS256"],
    )
    assert claims["sub"] == "1"
    assert claims["role"] == "user"


def test_login_returns_admin_role_for_admin_account(client):
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "admin@example.com",
            "password": "correct-horse-battery",
            "full_name": "Admin Example",
            "phone_number": "+91 98765-43210",
        },
    )
    assert registration.status_code == 201

    with client.app.state.session_factory() as session:
        user = session.scalar(
            select(User).where(User.email == "admin@example.com")
        )
        assert user is not None
        user.role = "admin"
        session.commit()

    response = client.post(
        "/api/auth/login",
        json={
            "email": "admin@example.com",
            "password": "correct-horse-battery",
        },
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"
    assert response.json()["profile_complete"] is True


def test_login_rejects_invalid_password_without_disclosing_account_state(client):
    client.post(
        "/api/auth/register",
        json={
            "email": "attendee@example.com",
            "password": "correct-horse-battery",
            "full_name": "Attendee Example",
            "phone_number": "+91 98765-43210",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={
            "email": "attendee@example.com",
            "password": "incorrect-password",
        },
    )
    unknown_account_response = client.post(
        "/api/auth/login",
        json={
            "email": "unknown@example.com",
            "password": "incorrect-password",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
    assert unknown_account_response.status_code == response.status_code
    assert unknown_account_response.json() == response.json()


def test_admin_without_profile_can_complete_profile_after_sign_in(client):
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "admin@example.com",
            "password": "correct-horse-battery",
            "full_name": "Temporary Name",
            "phone_number": "+91 98765-43210",
        },
    )
    assert registration.status_code == 201

    with client.app.state.session_factory() as session:
        user = session.scalar(
            select(User).where(User.email == "admin@example.com")
        )
        assert user is not None
        user.role = "admin"
        user.full_name = None
        session.commit()

    login_response = client.post(
        "/api/auth/login",
        json={
            "email": "admin@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert login_response.status_code == 200
    assert login_response.json()["profile_complete"] is False
    headers = {"Authorization": f"Bearer {login_response.json()['access_token']}"}

    profile_response = client.put(
        "/api/auth/profile",
        headers=headers,
        json={
            "full_name": "Admin Example",
            "phone_number": "+91 98765-43210",
            "gender": "Prefer not to say",
            "address": "100 Event Street",
        },
    )

    assert profile_response.status_code == 200
    assert profile_response.json() | {"created_at": None} == {
        "id": 1,
        "email": "admin@example.com",
        "full_name": "Admin Example",
        "phone_number": "+919876543210",
        "gender": "Prefer not to say",
        "address": "100 Event Street",
        "role": "admin",
        "created_at": None,
    }

    verified_login = client.post(
        "/api/auth/login",
        json={
            "email": "admin@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert verified_login.json()["profile_complete"] is True


def test_user_can_read_and_update_their_profile(client):
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "user@example.com",
            "password": "correct-horse-battery",
            "full_name": "User Example",
            "phone_number": "+91 98765-43210",
        },
    )
    assert registration.status_code == 201
    login_response = client.post(
        "/api/auth/login",
        json={
            "email": "user@example.com",
            "password": "correct-horse-battery",
        },
    )
    headers = {
        "Authorization": f"Bearer {login_response.json()['access_token']}"
    }

    profile = client.get("/api/auth/profile", headers=headers)
    updated = client.put(
        "/api/auth/profile",
        headers=headers,
        json={
            "full_name": "Updated User",
            "phone_number": "+91 87654-32109",
            "gender": "Prefer not to say",
            "address": "200 Event Street",
        },
    )
    missing_phone = client.put(
        "/api/auth/profile",
        headers=headers,
        json={"full_name": "Updated User", "phone_number": "   "},
    )
    invalid_phone = client.put(
        "/api/auth/profile",
        headers=headers,
        json={"full_name": "Updated User", "phone_number": "5876543210"},
    )

    assert profile.status_code == 200
    assert profile.json()["full_name"] == "User Example"
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Updated User"
    assert updated.json()["phone_number"] == "+918765432109"
    assert updated.json()["gender"] == "Prefer not to say"
    assert updated.json()["address"] == "200 Event Street"
    assert missing_phone.status_code == 422
    assert invalid_phone.status_code == 422


def test_profile_update_requires_authentication(client):
    response = client.put(
        "/api/auth/profile",
        json={"full_name": "Admin Example"},
    )

    assert response.status_code == 401


def test_login_duration_matches_token_claims_and_is_not_cached(client):
    payload = {
        "email": "lifetime@example.com",
        "password": "test-password-123",
        "full_name": "Test Attendee",
        "phone_number": "9876543210",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201
    before_login = int(datetime.now(UTC).timestamp())
    response = client.post(
        "/api/auth/login", json={"email": payload["email"], "password": payload["password"]}
    )

    assert response.status_code == 200
    lifetime = response.json()["expires_in"]
    claims = client.app.state.auth_service.decode_token(response.json()["access_token"])
    assert lifetime == client.app.state.settings.access_token_expire_minutes * 60
    assert before_login <= claims["exp"] - lifetime <= int(datetime.now(UTC).timestamp())
    assert response.headers["Cache-Control"] == "no-store"


def test_auth_validation_omits_private_values(client):
    password = "test"
    response = client.post(
        "/api/auth/login", json={"email": "example@example.com", "password": password}
    )

    assert response.status_code == 422
    issue = response.json()["detail"][0]
    assert issue["loc"] == ["body", "password"]
    assert set(issue) == {"loc", "type", "msg"}
    assert issue["msg"] == "Enter a password between 8 and 128 characters."
