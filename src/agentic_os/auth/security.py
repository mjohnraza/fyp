import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import OAuth2PasswordBearer, SecurityScopes
from pydantic import BaseModel
from pwdlib import PasswordHash

from src.agentic_os.auth.store import UserRecord, auth_store

ACCESS_TOKEN_EXPIRE_SECONDS = 3600
SESSION_COOKIE = "agentic_os_session"
TOKEN_ISSUER = "agentic-os"
_PASSWORD_HASH = PasswordHash.recommended()
_DUMMY_HASH = _PASSWORD_HASH.hash(secrets.token_urlsafe(32))
_PROCESS_SIGNING_SECRET = secrets.token_urlsafe(48)

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/v1/auth/token",
    scopes={
        "pipeline:run": "Execute the opportunity discovery pipeline",
        "agent:run": "Execute live MCP agents",
        "memo:approve": "Approve checkpoints and unlock memos",
        "admin:read": "Inspect platform users",
    },
    auto_error=False,
)


class PublicUser(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    scopes: list[str]
    auth_provider: str

    @classmethod
    def from_record(cls, user: UserRecord, scopes: list[str] | None = None):
        return cls(
            user_id=user.user_id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            scopes=user.scopes if scopes is None else scopes,
            auth_provider=user.auth_provider,
        )


def hash_password(password: str) -> str:
    return _PASSWORD_HASH.hash(password)


def verify_password(password: str, stored_hash: str | None) -> bool:
    if len(password) > 128:
        return False
    return _PASSWORD_HASH.verify(password, stored_hash or _DUMMY_HASH) and stored_hash is not None


def signing_secret() -> str:
    secret = os.environ.get("AGENTIC_OS_JWT_SECRET")
    if secret and len(secret.encode()) < 32:
        raise RuntimeError("AGENTIC_OS_JWT_SECRET must be at least 32 bytes")
    return secret or _PROCESS_SIGNING_SECRET


def create_access_token(user: UserRecord, scopes: list[str]) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user.user_id,
            "iss": TOKEN_ISSUER,
            "scopes": scopes,
            "iat": now,
            "exp": now + timedelta(seconds=ACCESS_TOKEN_EXPIRE_SECONDS),
        },
        signing_secret(),
        algorithm="HS256",
    )


def decode_access_token(token: str) -> dict:
    return jwt.decode(
        token, signing_secret(), algorithms=["HS256"], issuer=TOKEN_ISSUER,
        options={"require": ["sub", "iss", "iat", "exp", "scopes"]},
    )


def require_workspace_request(request: Request) -> None:
    # A cross-origin page cannot add this header without a permitted CORS preflight.
    if request.headers.get("X-Workspace-Request") != "1":
        raise HTTPException(status_code=403, detail="Missing workspace request header.")


def get_current_user(
    request: Request,
    security_scopes: SecurityScopes,
    token: str | None = Depends(oauth2_scheme),
) -> PublicUser:
    scopes = None
    if token:
        try:
            payload = decode_access_token(token)
            scopes = payload["scopes"]
            user = auth_store().by_id(payload["sub"])
        except jwt.InvalidTokenError:
            user = None
    elif session := request.cookies.get(SESSION_COOKIE):
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            require_workspace_request(request)
        user = auth_store().session_user(session)
    else:
        user = None

    if user is None or not user.can_sign_in:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sign in to continue.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    granted = [scope for scope in user.scopes if scopes is None or scope in scopes]
    for required_scope in security_scopes.scopes:
        if required_scope not in granted:
            raise HTTPException(status_code=403, detail=f"Missing permission: {required_scope}.")
    return PublicUser.from_record(user, granted)


def require_admin(current_user: PublicUser = Security(get_current_user, scopes=["admin:read"])) -> PublicUser:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required.")
    return current_user
