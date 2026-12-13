from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "tastera-api"}


def test_readiness_rejects_an_unmigrated_database(monkeypatch) -> None:
    from sqlalchemy import create_engine

    engine = create_engine("sqlite://")
    monkeypatch.setattr("app.main.engine", engine)
    try:
        response = client.get("/ready")
        assert response.status_code == 503
        assert response.json() == {"detail": "Database schema is not ready."}
    finally:
        engine.dispose()
