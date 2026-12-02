import pytest


@pytest.fixture(autouse=True)
def isolated_auth_database(tmp_path, monkeypatch):
    monkeypatch.setenv("AGENTIC_OS_AUTH_DB", str(tmp_path / "auth.sqlite3"))
    monkeypatch.setenv("AGENTIC_OS_DEMO_AUTH", "1")
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLIENT_SECRET", raising=False)
