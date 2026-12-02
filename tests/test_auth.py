import urllib.parse

import httpx
import pytest
from fastapi.testclient import TestClient

from src.agentic_os.api.app import app
import src.agentic_os.auth.router as auth_routes
from src.agentic_os.auth.security import SESSION_COOKIE
from src.agentic_os.auth.store import AuthStore, auth_store

client = TestClient(app)
WORKSPACE_HEADERS = {"X-Workspace-Request": "1"}


@pytest.fixture(autouse=True)
def clear_cookies():
    client.cookies.clear()
    yield
    client.cookies.clear()


def _get_token(username: str, password: str) -> str:
    resp = client.post(
        "/api/v1/auth/token",
        data={"username": username, "password": password},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]


def test_unauthenticated_pipeline_rejected():
    resp = client.post("/api/v1/pipeline/run", json={"founder_name": "Anon"})
    assert resp.status_code == 401


def test_oauth2_password_login_and_me():
    token = _get_token("ahmed@nu.edu.pk", "founder123")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "ahmed@nu.edu.pk"
    assert me.json()["role"] == "founder"


def test_wrong_password_rejected():
    resp = client.post(
        "/api/v1/auth/token",
        data={"username": "ahmed@nu.edu.pk", "password": "wrongpassword"},
    )
    assert resp.status_code == 401


def test_register_new_founder():
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "newfounder@nu.edu.pk",
            "full_name": "New Founder",
            "password": "securepassword123",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["token_type"] == "bearer"
    assert data["user"]["role"] == "founder"


def test_rbac_admin_endpoint():
    founder_tok = _get_token("ahmed@nu.edu.pk", "founder123")
    r_forbidden = client.get("/api/v1/auth/admin/users", headers={"Authorization": f"Bearer {founder_tok}"})
    assert r_forbidden.status_code == 403

    admin_tok = _get_token("admin@nu.edu.pk", "admin123")
    r_ok = client.get("/api/v1/auth/admin/users", headers={"Authorization": f"Bearer {admin_tok}"})
    assert r_ok.status_code == 200
    assert len(r_ok.json()) >= 2


def test_oauth2_authorization_code_sandbox_flow():
    # Step 1: Initiate OAuth 2.0 login
    login_resp = client.get("/api/v1/auth/oauth2/sandbox/login?redirect=false")
    assert login_resp.status_code == 200
    auth_url = login_resp.json()["authorization_url"]
    state = login_resp.json()["state"]

    # Step 2: Visit sandbox consent page to mint authorization code
    consent_resp = client.get(auth_url)
    assert consent_resp.status_code == 200
    assert "code=" in consent_resp.text

    # Extract code from consent page HTML link
    marker = "code="
    start = consent_resp.text.index(marker) + len(marker)
    end = consent_resp.text.index("&", start)
    code = consent_resp.text[start:end]

    # Step 3: Exchange authorization code + state for Bearer JWT
    cb_resp = client.get(
        f"/api/v1/auth/oauth2/sandbox/callback?code={urllib.parse.quote(code)}&state={urllib.parse.quote(state)}"
    )
    assert cb_resp.status_code == 200
    cb_data = cb_resp.json()
    assert cb_data["token_type"] == "bearer"
    assert cb_data["user"]["email"] == "ahmed@nu.edu.pk"


def test_workspace_account_storage_and_session_revocation():
    account = {
        "email": "persistent@example.com", "full_name": "Persistent Founder",
        "password": "local-test-password",
    }
    response = client.post("/api/v1/auth/session/register", json=account, headers=WORKSPACE_HEADERS)
    assert response.status_code == 201
    assert "access_token" not in response.json()
    assert "HttpOnly" in response.headers["set-cookie"]
    assert "SameSite=lax" in response.headers["set-cookie"]
    token = client.cookies[SESSION_COOKIE]

    reopened_store = AuthStore(auth_store().path)
    user = reopened_store.by_email(account["email"])
    assert user.user_id == response.json()["user_id"]
    assert user.hashed_password.startswith("$argon2id$")
    assert reopened_store.session_user(token).user_id == user.user_id
    assert client.get("/api/v1/auth/me").json()["user_id"] == user.user_id
    assert client.post("/api/v1/pipeline/run", json={}).status_code == 403
    assert client.post("/api/v1/auth/session/logout").status_code == 403

    assert client.post("/api/v1/auth/session/logout", headers=WORKSPACE_HEADERS).status_code == 204
    client.cookies.set(SESSION_COOKIE, token)
    assert client.get("/api/v1/auth/me").status_code == 401

    signed_in = client.post("/api/v1/auth/session/login", headers=WORKSPACE_HEADERS, data={
        "username": account["email"], "password": account["password"],
    })
    assert signed_in.status_code == 200
    assert signed_in.json()["user_id"] == user.user_id
    assert client.post("/api/v1/auth/session/register", json=account, headers=WORKSPACE_HEADERS).status_code == 409


def test_google_browser_session_uses_verified_subject(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-google-client")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-google-secret")
    monkeypatch.setenv("AGENTIC_OS_SECURE_COOKIES", "1")
    browser = TestClient(app, base_url="https://testserver")
    profile = {"sub": "google-id-123", "email": "google-user@example.com", "email_verified": True}
    exchange_data = {}

    def exchange(url, *, data, timeout):
        assert url == "https://oauth2.googleapis.com/token"
        exchange_data.update(data)
        return httpx.Response(200, json={"id_token": "test-id-token"}, request=httpx.Request("POST", url))

    def verify(token, request, client_id):
        assert (token, client_id) == ("test-id-token", "test-google-client")
        return profile.copy()

    monkeypatch.setattr(auth_routes.httpx, "post", exchange)
    monkeypatch.setattr(auth_routes, "verify_oauth2_token", verify)

    def attempt():
        start = browser.get("/api/v1/auth/oauth2/google/login", follow_redirects=False)
        query = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(start.headers["location"]).query))
        assert query["code_challenge_method"] == "S256"
        profile["nonce"] = query["nonce"]
        return query, {"code": "example-code", "state": query["state"]}

    query, params = attempt()
    callback = "/api/v1/auth/oauth2/google/callback"
    assert TestClient(app, base_url="https://testserver").get(callback, params=params).status_code == 400
    result = browser.get(callback, params=params, follow_redirects=False)
    assert result.status_code == 303
    assert result.headers["location"] == "/app"
    assert any("HttpOnly" in cookie and "Secure" in cookie for cookie in result.headers.get_list("set-cookie"))
    assert exchange_data["code_verifier"] != query["code_challenge"]
    user_id = browser.get("/api/v1/auth/me").json()["user_id"]
    assert browser.get(callback, params=params, follow_redirects=False).status_code == 400

    profile["email"] = "changed-email@example.com"
    _, params = attempt()
    assert browser.get(callback, params=params, follow_redirects=False).headers["location"] == "/app"
    assert browser.get("/api/v1/auth/me").json()["user_id"] == user_id

    profile.update(sub="another-google-id", email="admin@nu.edu.pk")
    _, params = attempt()
    assert browser.get(callback, params=params, follow_redirects=False).headers["location"] == "/app?auth_error=account_exists"


def test_demo_signin_is_disabled_by_default(monkeypatch):
    _get_token("ahmed@nu.edu.pk", "founder123")
    monkeypatch.delenv("AGENTIC_OS_DEMO_AUTH")
    assert client.get("/api/v1/auth/options").json()["sandbox"] is False
    assert client.get("/api/v1/auth/oauth2/sandbox/login").status_code == 404
    assert client.post("/api/v1/auth/token", data={
        "username": "ahmed@nu.edu.pk", "password": "founder123",
    }).status_code == 401


def test_repeated_password_attempts_are_throttled():
    form = {"username": "ahmed@nu.edu.pk", "password": "incorrect-password"}
    for _ in range(8):
        assert client.post("/api/v1/auth/token", data=form).status_code == 401
    response = client.post("/api/v1/auth/session/login", data=form, headers=WORKSPACE_HEADERS)
    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0
