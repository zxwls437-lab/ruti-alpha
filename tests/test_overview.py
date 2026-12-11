from datetime import timedelta

from app.db import SessionLocal, utcnow
from app.llm import kst_today
from app.models import LlmUsage, ScanResult, User
from tests.conftest import make_admin, signup


def test_overview_numbers(client):
    a, b = signup(client, "ovuser1"), signup(client, "ovuser2")
    admin = make_admin(client)
    assert client.get("/admin/overview", headers=a).status_code == 403
    client.post("/memory", headers=a, json={"content": "건성 피부"})
    client.post("/scan/text", headers=a, json={"text": "정제수, 글리세린"})
    s = client.post("/scan/text", headers=b, json={"text": "정제수"}).json()
    with SessionLocal() as db:  # 사진 분석 1건을 '맞아요'로, b는 가입을 이틀 전으로 옮겨 '다시 옴'에 잡히게
        row = db.get(ScanResult, s["id"]); row.source, row.feedback = "image", "ok"
        u = db.query(User).filter_by(username="ovuser2").one(); u.created_at = utcnow() - timedelta(days=2)
        db.commit()
    d = client.get("/admin/overview", headers=admin).json()
    assert [f["users"] for f in d["funnel"]] == [2, 1, 2, 1]
    assert d["daily_active"][-1]["users"] == 2 and len(d["daily_active"]) == 7
    assert d["scan_accuracy"] == {"rated": 1, "ok": 1, "percent": 100.0, "target": 95}
    assert d["users"]["total"] == 2
    assert d["ai"]["per_user_day_usd"] is None and d["ai"]["for_200_users_usd"] is None
    with SessionLocal() as db:  # 품질 시험 비용은 빼고, 실사용 비용만 1명당 비용에 넣는다
        for purpose, cost in (("eval", 5.0), ("chat", 0.2)):
            db.add(LlmUsage(day=kst_today().isoformat(), provider="openai", model="m", purpose=purpose, calls=1, cache_hits=0, errors=0, cost_usd=cost))
        db.commit()
    client.post("/scan/text", headers=admin, json={"text": "정제수"})  # 관리자 활동은 활동 수에 넣지 않는다
    d = client.get("/admin/overview", headers=admin).json()
    assert d["ai"]["week_usd"] == 0.2 and d["daily_active"][-1]["users"] == 2


def test_about_page_is_public(client):
    r = client.get("/about")
    assert r.status_code == 200 and "RUTI" in r.text and 'href="/home"' in r.text
