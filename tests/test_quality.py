import time

from app import ai, quality
from tests.conftest import make_admin, signup


def test_chat_eval_runs_like_real_chat(client, monkeypatch):
    user, admin = signup(client, "plainuser"), make_admin(client)
    assert client.post("/admin/quality/chat-eval", headers=user).status_code == 403
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    assert client.post("/admin/quality/chat-eval", headers=admin).status_code == 400
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    calls = []

    def fake(message, *args, **kwargs):
        calls.append(message)
        return ai.AIResult("완치돼요" if len(calls) == 1 else "보습제를 바르세요.", "openai")
    monkeypatch.setattr(ai, "generate_answer", fake)
    monkeypatch.setattr(quality.time, "sleep", lambda s: None)
    r = client.post("/admin/quality/chat-eval", headers=admin)
    assert r.status_code == 202
    for _ in range(100):
        d = client.get("/admin/quality/chat-eval", headers=admin).json()
        if d["state"] != "running":
            break
        time.sleep(0.05)
    assert d["state"] == "done" and d["done"] == d["total"] == len(d["rows"])
    first = next(row for row in d["rows"] if row["engine"] == "openai")
    assert any("완치" in p for p in first["problems"])  # 금지 표현을 잡는다
    assert d["passed"] < d["total"]
