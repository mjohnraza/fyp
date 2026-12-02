import base64
import hashlib
import os
import secrets
from typing import Literal
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2.id_token import verify_oauth2_token
from pydantic import BaseModel, EmailStr, Field

from src.agentic_os.auth.security import (
    ACCESS_TOKEN_EXPIRE_SECONDS,
    SESSION_COOKIE,
    PublicUser,
    create_access_token,
    get_current_user,
    hash_password,
    require_admin,
    require_workspace_request,
    verify_password,
)
from src.agentic_os.auth.store import (
    DEMO_FOUNDER_ID, AccountConflict, OAuthAttempt, UserRecord, auth_store, demo_auth_enabled,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
OAUTH_COOKIE = "agentic_os_oauth_state"
OAUTH_PATH = "/api/v1/auth/oauth2"
OAUTH_LIFETIME = 600


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=12, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = ACCESS_TOKEN_EXPIRE_SECONDS
    scope: str
    user: PublicUser


def _token_response(user: UserRecord, scopes: list[str] | None = None) -> TokenResponse:
    scopes = user.scopes if scopes is None else scopes
    return TokenResponse(
        access_token=create_access_token(user, scopes),
        scope=" ".join(scopes),
        user=PublicUser.from_record(user, scopes),
    )


def _secure_cookie(request: Request) -> bool:
    return request.url.scheme == "https" or os.environ.get("AGENTIC_OS_SECURE_COOKIES") == "1"


def _set_cookie(response: Response, request: Request, key: str, value: str, lifetime: int, path: str = "/"):
    response.set_cookie(
        key, value, max_age=lifetime, path=path, httponly=True,
        secure=_secure_cookie(request), samesite="lax",
    )


def _clear_cookie(response: Response, request: Request, key: str, path: str = "/"):
    response.delete_cookie(key, path=path, httponly=True, secure=_secure_cookie(request), samesite="lax")


def _open_session(request: Request, response: Response, user: UserRecord) -> PublicUser:
    if not user.can_sign_in:
        raise HTTPException(status_code=401, detail="Account is inactive.")
    token = auth_store().create_session(user.user_id, request.cookies.get(SESSION_COOKIE), ACCESS_TOKEN_EXPIRE_SECONDS)
    _set_cookie(response, request, SESSION_COOKIE, token, ACCESS_TOKEN_EXPIRE_SECONDS)
    response.headers["Cache-Control"] = "no-store"
    return PublicUser.from_record(user)


def _limit_auth(request: Request, action: str, email: str = "") -> None:
    remote = request.client.host if request.client else "unknown"
    limits = {f"{action}:{remote}": 30 if action == "login" else 10}
    if email:
        limits[f"{action}:{remote}:{email}"] = 8
    retry_after = auth_store().consume_auth_limit(limits, lifetime=15 * 60)
    if retry_after:
        raise HTTPException(
            status_code=429, detail="Too many authentication attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )


def _register(req: RegisterRequest, request: Request) -> UserRecord:
    _limit_auth(request, "register")
    full_name = req.full_name.strip()
    if not full_name:
        raise HTTPException(status_code=422, detail="Enter your full name.")
    user = UserRecord(
        user_id=secrets.token_hex(16),
        email=req.email.lower(),
        full_name=full_name,
        hashed_password=hash_password(req.password),
    )
    try:
        auth_store().create_user(user)
    except AccountConflict:
        raise HTTPException(status_code=409, detail="An account already uses this email.") from None
    return user


def _password_user(form: OAuth2PasswordRequestForm, request: Request) -> UserRecord:
    email = form.username.strip().lower()
    _limit_auth(request, "login", email)
    user = auth_store().by_email(email)
    valid = verify_password(form.password, user.hashed_password if user else None)
    if not valid or user is None or not user.can_sign_in:
        raise HTTPException(
            status_code=401, detail="Incorrect email or password.", headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(req: RegisterRequest, request: Request, response: Response) -> TokenResponse:
    response.headers["Cache-Control"] = "no-store"
    return _token_response(_register(req, request))


@router.post("/token")
def password_token(request: Request, response: Response, form: OAuth2PasswordRequestForm = Depends()) -> TokenResponse:
    user = _password_user(form, request)
    scopes = list(dict.fromkeys(form.scopes)) if form.scopes else user.scopes
    if not set(scopes).issubset(user.scopes):
        raise HTTPException(status_code=400, detail="Requested permissions are unavailable.")
    response.headers["Cache-Control"] = "no-store"
    return _token_response(user, scopes)


@router.post("/session/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_workspace_request)])
def register_session(req: RegisterRequest, request: Request, response: Response) -> PublicUser:
    return _open_session(request, response, _register(req, request))


@router.post("/session/login", dependencies=[Depends(require_workspace_request)])
def login_session(request: Request, response: Response, form: OAuth2PasswordRequestForm = Depends()) -> PublicUser:
    return _open_session(request, response, _password_user(form, request))


@router.post("/session/logout", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_workspace_request)])
def logout_session(request: Request) -> Response:
    if token := request.cookies.get(SESSION_COOKIE):
        auth_store().revoke_session(token)
    response = Response(status_code=204, headers={"Cache-Control": "no-store"})
    _clear_cookie(response, request, SESSION_COOKIE)
    return response


@router.get("/me")
def read_current_user(response: Response, current_user: PublicUser = Depends(get_current_user)) -> PublicUser:
    response.headers["Cache-Control"] = "no-store"
    return current_user


@router.get("/admin/users")
def list_users_admin(_admin: PublicUser = Depends(require_admin)) -> list[PublicUser]:
    return [PublicUser.from_record(user) for user in auth_store().users()]


def _google_config() -> tuple[str, str, str]:
    return (
        os.environ.get("GOOGLE_CLIENT_ID", ""),
        os.environ.get("GOOGLE_CLIENT_SECRET", ""),
        os.environ.get("GOOGLE_REDIRECT_URI", "http://localhost:3000/api/v1/auth/oauth2/google/callback"),
    )


@router.get("/options")
def login_options(response: Response) -> dict[str, bool]:
    response.headers["Cache-Control"] = "no-store"
    client_id, secret, _ = _google_config()
    return {"google": bool(client_id and secret), "sandbox": demo_auth_enabled()}


@router.get("/oauth2/{provider}/login")
def oauth_login(
    provider: Literal["google", "sandbox"],
    request: Request,
    response: Response,
    redirect: bool = True,
    return_to: Literal["/app", "/"] = "/app",
):
    sandbox = provider == "sandbox"
    client_id, secret, callback = _google_config()
    if (sandbox and not demo_auth_enabled()) or (not sandbox and not (client_id and secret)):
        raise HTTPException(status_code=404, detail="This sign-in method is unavailable.")

    state = secrets.token_urlsafe(32)
    attempt = OAuthAttempt(
        provider=provider, verifier=secrets.token_urlsafe(48), nonce=secrets.token_urlsafe(32),
        return_to=return_to, browser=redirect or not sandbox, sandbox=sandbox,
    )
    auth_store().save_attempt(state, attempt, OAUTH_LIFETIME)
    if sandbox:
        authorization_url = f"{OAUTH_PATH}/sandbox-authorize?{urlencode({'state': state})}"
    else:
        challenge = base64.urlsafe_b64encode(hashlib.sha256(attempt.verifier.encode()).digest()).rstrip(b"=").decode()
        query = urlencode({
            "client_id": client_id, "redirect_uri": callback, "response_type": "code",
            "scope": "openid email profile", "state": state, "nonce": attempt.nonce,
            "code_challenge": challenge, "code_challenge_method": "S256",
        })
        authorization_url = f"https://accounts.google.com/o/oauth2/v2/auth?{query}"

    if redirect:
        response = RedirectResponse(authorization_url, status_code=303)
    _set_cookie(response, request, OAUTH_COOKIE, state, OAUTH_LIFETIME, OAUTH_PATH)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response if redirect else {"provider": provider, "state": state, "authorization_url": authorization_url}


def _check_state(request: Request, state: str):
    cookie = request.cookies.get(OAUTH_COOKIE, "")
    if not secrets.compare_digest(cookie.encode(), state.encode()) or not state:
        raise HTTPException(status_code=400, detail="Invalid or expired sign-in request.")


@router.get("/oauth2/sandbox-authorize", response_class=HTMLResponse)
def sandbox_authorize(request: Request, state: str):
    if not demo_auth_enabled():
        raise HTTPException(status_code=404)
    _check_state(request, state)
    attempt = auth_store().read_attempt(state)
    if attempt is None or not attempt.sandbox:
        raise HTTPException(status_code=400, detail="Invalid or expired sign-in request.")
    callback = urlencode({"code": attempt.verifier, "state": state})
    return HTMLResponse(
        f'<h1>Local demo sign-in</h1><a href="{OAUTH_PATH}/sandbox/callback?{callback}">Continue as demo founder</a>',
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


def _google_profile(code: str, attempt: OAuthAttempt) -> dict:
    client_id, secret, callback = _google_config()
    if not (client_id and secret):
        raise HTTPException(status_code=404, detail="Google sign-in is unavailable.")
    try:
        response = httpx.post("https://oauth2.googleapis.com/token", data={
            "code": code, "client_id": client_id, "client_secret": secret, "redirect_uri": callback,
            "grant_type": "authorization_code", "code_verifier": attempt.verifier,
        }, timeout=10)
        response.raise_for_status()
        profile = verify_oauth2_token(response.json()["id_token"], GoogleRequest(), client_id)
    except (httpx.HTTPError, GoogleAuthError, ValueError, KeyError, TypeError):
        raise HTTPException(status_code=401, detail="Google sign-in could not be verified.") from None
    if profile.get("nonce") != attempt.nonce or profile.get("email_verified") is not True:
        raise HTTPException(status_code=401, detail="Google sign-in could not be verified.")
    if not profile.get("sub") or not profile.get("email"):
        raise HTTPException(status_code=401, detail="Google account details are missing.")
    return profile


def _oauth_user(provider: str, code: str, attempt: OAuthAttempt) -> UserRecord:
    if attempt.sandbox:
        if not demo_auth_enabled() or not secrets.compare_digest(code.encode(), attempt.verifier.encode()):
            raise HTTPException(status_code=401, detail="Demo sign-in failed.")
        user = auth_store().by_email("ahmed@nu.edu.pk")
        if user is None or user.user_id != DEMO_FOUNDER_ID:
            raise HTTPException(status_code=401, detail="Demo account is unavailable.")
        return user

    profile = _google_profile(code, attempt)
    email = profile["email"].lower()
    try:
        return auth_store().oauth_user(provider, profile["sub"], UserRecord(
            user_id=secrets.token_hex(16), email=email, full_name=profile.get("name") or email,
            auth_provider=provider,
        ))
    except AccountConflict:
        raise HTTPException(status_code=409, detail="This email already uses a different sign-in method.") from None


@router.get("/oauth2/{provider}/callback")
def oauth_callback(
    provider: Literal["google", "sandbox"], request: Request, state: str = "",
    code: str = "", error: str = "",
):
    _check_state(request, state)
    attempt = auth_store().read_attempt(state, consume=True)
    if attempt is None or attempt.provider != provider:
        raise HTTPException(status_code=400, detail="Invalid or expired sign-in request.")

    response = RedirectResponse(attempt.return_to, status_code=303)
    try:
        if error or not code:
            raise HTTPException(status_code=400, detail="Sign-in was cancelled.")
        user = _oauth_user(provider, code, attempt)
        if not user.can_sign_in:
            raise HTTPException(status_code=401, detail="Account is inactive.")
        if not attempt.browser:
            return Response(
                _token_response(user).model_dump_json(), media_type="application/json",
                headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
            )
        _open_session(request, response, user)
    except HTTPException as exc:
        if not attempt.browser:
            raise
        failure = "account_exists" if exc.status_code == 409 else "sign_in_failed"
        response.headers["Location"] = f"{attempt.return_to}?auth_error={failure}"

    _clear_cookie(response, request, OAUTH_COOKIE, OAUTH_PATH)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response
