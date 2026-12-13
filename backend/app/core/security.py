import re
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash


password_hash = PasswordHash.recommended()

NEW_PASSWORD_MIN_LENGTH = 15
PASSWORD_MAX_LENGTH = 128
WEAK_PASSWORD_MESSAGE = "Choose a less predictable password or use a passphrase."

_COMMON_PASSWORD = re.compile(
    r"(?:admin|changeme|eventide|iloveyou|letmein|passw0rd|password|qwerty(?:uiop)?|welcome)[0-9]*"
)
_PASSWORD_SEQUENCES = (
    "1234567890" * 3,
    "0987654321" * 3,
    "abcdefghijklmnopqrstuvwxyz",
    "zyxwvutsrqponmlkjihgfedcba",
    "qwertyuiopasdfghjklzxcvbnm",
)


def is_weak_password(password: str) -> bool:
    candidate = password.lower().strip()
    compact = "".join(character for character in candidate if character.isalnum()) or candidate
    return (
        not compact
        or _COMMON_PASSWORD.fullmatch(compact) is not None
        or re.fullmatch(r"(.+?)\1+", compact, flags=re.DOTALL) is not None
        or any(compact in sequence for sequence in _PASSWORD_SEQUENCES)
    )


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return password_hash.verify(password, hashed_password)


def create_access_token(
    *,
    user_id: int,
    role: str,
    secret_key: str,
    expires_in_minutes: int,
) -> str:
    expires_at = datetime.now(UTC) + timedelta(minutes=expires_in_minutes)
    return jwt.encode(
        {"sub": str(user_id), "role": role, "exp": expires_at},
        secret_key,
        algorithm="HS256",
    )
