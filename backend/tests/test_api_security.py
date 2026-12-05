import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.api.main import app
from backend.api.auth import get_client_ip, get_current_user
from backend.db.models import Base, TaskRun, get_db


@pytest.fixture()
def isolated_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal
    app.dependency_overrides.clear()


def test_get_client_ip_prefers_proxy_headers():
    assert get_client_ip({"X-Forwarded-For": "203.0.113.9, 10.0.0.1"}, "127.0.0.1") == "203.0.113.9"
    assert get_client_ip({"CF-Connecting-IP": "198.51.100.5"}, "127.0.0.1") == "198.51.100.5"
    assert get_client_ip({}, "127.0.0.1") == "127.0.0.1"


def test_guest_rate_limit_isolated_by_forwarded_ip(isolated_client):
    client, _ = isolated_client
    app.dependency_overrides[get_current_user] = lambda: "guest_user"

    # Disable background graph execution during API test
    from backend.api import routes
    original_cb = routes._run_graph_callback
    routes._run_graph_callback = None
    try:
        r1 = client.post("/api/runs", json={"task": "Test task one"}, headers={"X-Forwarded-For": "1.1.1.1"})
        r2 = client.post("/api/runs", json={"task": "Test task two"}, headers={"X-Forwarded-For": "1.1.1.1"})
        r3 = client.post("/api/runs", json={"task": "Test task three"}, headers={"X-Forwarded-For": "1.1.1.1"})
        r_other_ip = client.post("/api/runs", json={"task": "Different guest"}, headers={"X-Forwarded-For": "2.2.2.2"})

        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r3.status_code == 429
        assert r_other_ip.status_code == 200
    finally:
        routes._run_graph_callback = original_cb


def test_guest_cannot_access_or_cancel_another_users_run(isolated_client):
    client, SessionLocal = isolated_client
    db = SessionLocal()
    db.add(TaskRun(id="user-run-123", task="Private task", status="running", user_id="real-user-uuid"))
    db.commit()
    db.close()

    app.dependency_overrides[get_current_user] = lambda: "guest_user"
    assert client.get("/api/runs/user-run-123").status_code == 403
    assert client.post("/api/runs/user-run-123/cancel").status_code == 403
    assert client.post("/api/runs/user-run-123/interrupt", json={"instruction": "hijack"}).status_code == 403


def test_input_validation_rejects_blank_and_oversized_tasks(isolated_client):
    client, _ = isolated_client
    app.dependency_overrides[get_current_user] = lambda: "user-1"

    assert client.post("/api/runs", json={"task": "   "}).status_code == 422
    assert client.post("/api/runs", json={"task": "x" * 5000}).status_code == 422
    assert client.post("/api/runs/some-id/interrupt", json={"instruction": "   "}).status_code == 422
