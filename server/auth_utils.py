import base64
import hashlib
import hmac
import json
import secrets
import time
from fastapi import Header, HTTPException
from config import AUTH_SECRET

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 210000)
    return f"pbkdf2_sha256$sha256$210000${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"

def verify_password(password: str, stored_password: str) -> bool:
    if not stored_password.startswith("pbkdf2_sha256$"):
        return hmac.compare_digest(stored_password, password)
    try:
        parts = stored_password.split("$")
        if len(parts) == 5:
            prefix, algorithm, iterations, encoded_salt, encoded_digest = parts
            if prefix != "pbkdf2_sha256" or algorithm != "sha256":
                return False
        elif len(parts) == 4:
            prefix, iterations, encoded_salt, encoded_digest = parts
            if prefix != "pbkdf2_sha256":
                return False
        else:
            return False
        salt = base64.urlsafe_b64decode(encoded_salt.encode())
        expected = base64.urlsafe_b64decode(encoded_digest.encode())
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(iterations))
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False

def create_access_token(subject: str, role: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": subject, "role": role, "exp": int(time.time()) + 86400}

    def encode(value: dict) -> str:
        return base64.urlsafe_b64encode(json.dumps(value, separators=(",", ":")).encode()).decode().rstrip("=")

    unsigned = f"{encode(header)}.{encode(payload)}"
    signature = hmac.new(AUTH_SECRET.encode(), unsigned.encode(), hashlib.sha256).digest()
    return f"{unsigned}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"

def verify_access_token(authorization: str | None) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.split(" ", 1)[1].strip()
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=401, detail="Invalid access token.")
    unsigned, encoded_signature = ".".join(parts[:2]), parts[2]
    expected_signature = hmac.new(AUTH_SECRET.encode(), unsigned.encode(), hashlib.sha256).digest()
    try:
        supplied_signature = base64.urlsafe_b64decode((encoded_signature + "=" * (-len(encoded_signature) % 4)).encode())
        payload = json.loads(base64.urlsafe_b64decode((parts[1] + "=" * (-len(parts[1]) % 4)).encode()))
    except (ValueError, TypeError, json.JSONDecodeError):
        raise HTTPException(status_code=401, detail="Invalid access token.")
    if not hmac.compare_digest(supplied_signature, expected_signature) or int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Expired or invalid access token.")
    if payload.get("role") not in {"admin", "user"} or not payload.get("sub"):
        raise HTTPException(status_code=401, detail="Invalid access token claims.")
    return payload

def require_admin(authorization: str | None = Header(default=None)) -> dict:
    identity = verify_access_token(authorization)
    if identity.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return identity

def require_user_or_admin(authorization: str | None = Header(default=None)) -> dict:
    return verify_access_token(authorization)

def require_user_ownership(email: str, authorization: str | None = Header(default=None)) -> dict:
    identity = verify_access_token(authorization)
    if identity.get("role") == "admin":
        return identity
    if identity.get("sub", "").strip().lower() != email.strip().lower():
        raise HTTPException(status_code=403, detail="Access denied: Cannot access or modify another user's data.")
    return identity
