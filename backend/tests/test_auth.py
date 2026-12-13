from types import SimpleNamespace

from fastapi import HTTPException, Response
import pytest
from starlette.requests import Request

from app.api.v1 import auth
from app.core import rate_limit
from app.schemas.accounts import Credentials


class _Session:
    def scalar(self, _query):
        return SimpleNamespace(password_hash="test-password-hash")


def test_successful_login_supports_rate_limit_response_headers(monkeypatch) -> None:
    """SlowAPI needs the endpoint's injected Response object on success."""

    monkeypatch.setenv("TASTERA_AUTH_SECRET", "test-secret-that-is-at-least-32-characters")
    monkeypatch.setattr(auth, "verify_password", lambda _password, _hash: True)
    monkeypatch.setattr(auth, "_auth_response", lambda _account: {"ok": True})

    request = Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/api/v1/auth/login",
            "headers": [],
            "client": ("127.0.0.1", 12345),
        }
    )

    result = auth.login(
        request=request,
        response=Response(),
        credentials=Credentials(email="rate-limit-test@example.com", password="test-password"),
        session=_Session(),
    )

    assert result == {"ok": True}

@pytest.mark.parametrize(("endpoint", "message"), [
    (auth.register, "Registration is temporarily unavailable."),
    (auth.login, "Sign-in is temporarily unavailable."),
])
def test_unexpected_auth_error_is_generic(monkeypatch, caplog, endpoint, message) -> None:
    monkeypatch.setenv("TASTERA_AUTH_SECRET", "test-secret-that-is-at-least-32-characters")

    class FailingSession:
        def scalar(self, _query):
            raise RuntimeError("sensitive database details")

        def rollback(self):
            pass

    request = Request({
        "type": "http", "method": "POST", "path": f"/api/v1/auth/{endpoint.__name__}",
        "headers": [], "client": ("127.0.0.2", 12345),
    })
    with pytest.raises(HTTPException) as error:
        endpoint(
            request=request, response=Response(),
            credentials=Credentials(email="rate-limit-test@example.com", password="test-password"),
            session=FailingSession(),
        )
    assert error.value.status_code == 500
    assert error.value.detail == message
    assert "RuntimeError" in caplog.text
    assert "sensitive database details" not in caplog.text


@pytest.mark.parametrize(("render", "header", "expected"), [
    (False, b"203.0.113.4", "127.0.0.1"),
    (True, b"203.0.113.4", "203.0.113.4"),
    (True, b"2001:db8::4", "2001:db8::4"),
    (True, b"", "render-client-unavailable"),
])
def test_rate_limit_key_uses_render_edge_only_in_production(monkeypatch, render, header, expected) -> None:
    monkeypatch.setattr(rate_limit, "_USE_RENDER_EDGE_IP", render)
    request = Request({
        "type": "http", "headers": [(b"cf-connecting-ip", header)], "client": ("127.0.0.1", 12345),
    })
    assert rate_limit.client_rate_limit_key(request) == expected
