from app import routine
from tests.conftest import signup


def _add(client, headers, name, text):
    r = client.post("/vanity", headers=headers, json={"product_name": name, "text": text})
    assert r.status_code == 201, r.text
    return {i["product_name"]: i["id"] for i in r.json()["items"]}


def test_guess_step_and_slots():
    assert routine.guess_step("데일리 선크림 SPF50", ["정제수"]) == "sunscreen"
    assert routine.guess_step("이름없는 제품", ["정제수", "징크옥사이드"]) == "sunscreen"
    assert routine.guess_step("약산성 클렌징 폼", []) == "cleanser"
    assert routine.guess_step("수분 크림", []) == "cream"
    assert routine.guess_slots("serum", ["정제수", "레티놀"]) == "pm"
    assert routine.guess_slots("toner", ["살리실릭애씨드"]) == "pm"
    assert routine.guess_slots("sunscreen", []) == "am"
    assert routine.guess_slots("cream", ["글리세린"]) == "am,pm"


def test_recommend_rules():
    dry = routine.recommend(["건성 피부", "주름이 고민이에요"])
    assert dry["skin"] == "건성" and dry["am"][-1]["step"] == "sunscreen"
    assert any("레티놀" in s["title"] for s in dry["pm"])
    assert any("세라마이드" in s["look_for"] for s in dry["am"] if s["step"] == "cream")
    # 민감성: 단계 줄이고 레티놀·BHA 빼고 향료 피하기
    sens = routine.recommend(["건성 피부", "민감성 피부", "주름이 고민이에요"])
    assert not any(s["step"] == "toner" for s in sens["am"])
    assert not any("레티놀" in s["title"] for s in sens["pm"]) and "향료" in sens["avoid"]
    # 레티놀에 민감하다고 했으면 추천에서 뺌, 임신 중에도 뺌
    assert not any("레티놀" in s["title"] for s in routine.recommend(["주름이 고민이에요", "레티놀에 민감해요"])["pm"])
    preg = routine.recommend(["주름이 고민이에요", "임신·수유 중이에요"])
    assert not any("레티놀" in s["title"] for s in preg["pm"]) and any("임신" in n for n in preg["notes"])
    oily = routine.recommend(["지성 피부", "트러블이 잘 나요"])
    assert any("BHA" in s["title"] for s in oily["pm"])
    assert routine.recommend([])["needs_skin_info"]


def test_routine_api_checks_logs_and_conflicts(client):
    h = signup(client, "routine1")
    client.post("/memory", headers=h, json={"content": "향료에 민감해요"})
    ids = _add(client, h, "데일리 선크림", "정제수, 징크옥사이드, 글리세린")
    ids = _add(client, h, "나이트 레티놀 세럼", "정제수, 레티놀, 글리세린")
    ids = _add(client, h, "라벤더 수분 크림", "정제수, 글리세린, 향료")
    r = client.get("/routine/today", headers=h).json()
    am = [i["product_name"] for i in r["routine"]["am"]]
    pm = [i["product_name"] for i in r["routine"]["pm"]]
    assert am == ["라벤더 수분 크림", "데일리 선크림"]  # 보습 → 선크림 순서, 레티놀은 아침에 없음
    assert pm == ["나이트 레티놀 세럼", "라벤더 수분 크림"]
    assert next(i for i in r["routine"]["am"] if i["product_name"] == "라벤더 수분 크림")["conflict"] == "향료에 민감해요"
    # 오늘 체크
    r = client.post("/routine/check", headers=h, json={"item_id": ids["데일리 선크림"], "slot": "am"}).json()
    assert next(i for i in r["routine"]["am"] if i["id"] == ids["데일리 선크림"])["done"] is True
    r = client.post("/routine/check", headers=h, json={"item_id": ids["데일리 선크림"], "slot": "am", "done": False}).json()
    assert not any(i["done"] for i in r["routine"]["am"])
    # 단계·시간 바꾸기
    r = client.patch(f"/routine/items/{ids['라벤더 수분 크림']}", headers=h, json={"slots": ["pm"]}).json()
    assert [i["product_name"] for i in r["routine"]["am"]] == ["데일리 선크림"]
    # 피부 컨디션 기록 (하루 한 번, 다시 쓰면 바뀜)
    client.put("/routine/log", headers=h, json={"mood": 2})
    r = client.put("/routine/log", headers=h, json={"mood": 3, "note": "촉촉해요"}).json()
    assert len(r["logs"]) == 1 and r["logs"][0]["mood"] == 3
    # 화장대에서 빼면 체크 기록도 함께 지움
    client.post("/routine/check", headers=h, json={"item_id": ids["데일리 선크림"], "slot": "am"})
    assert client.delete(f"/vanity/{ids['데일리 선크림']}", headers=h).status_code == 200
    # 민감정보 동의를 철회하면 피부 컨디션 기록도 지우고, 새로 기록할 수 없음
    client.put("/me/consents", headers=h, json={"consents": {"sensitive": False}})
    r = client.get("/routine/today", headers=h).json()
    assert r["logs"] == [] and r["can_log"] is False
    assert client.put("/routine/log", headers=h, json={"mood": 1}).status_code == 403
    # 다른 사람 제품은 못 건드림
    other = signup(client, "routine2")
    assert client.post("/routine/check", headers=other, json={"item_id": ids["나이트 레티놀 세럼"], "slot": "pm"}).status_code == 404


def test_recommend_more_concerns():
    r = routine.recommend(["지성 피부", "속건조가 고민이에요", "다크서클이 고민이에요"])
    assert any(s["title"] == "아이크림" for s in r["am"])
    assert any("속건조" in n for n in r["notes"])
    r = routine.recommend(["탄력이 고민이에요", "레티놀에 민감해요"])
    assert any("펩타이드" in s["title"] for s in r["pm"]) and not any("레티놀 (" in s["title"] for s in r["pm"])
    r = routine.recommend(["여드름 자국이 고민이에요"])
    assert any("비타민C" in s["title"] for s in r["am"])
    r = routine.recommend(["중성 피부", "각질이 고민이에요"])
    assert any("각질 케어" in s["title"] for s in r["pm"])
    r = routine.recommend(["에센셜 오일에 민감해요", "파라벤에 민감해요"])
    assert {"에센셜 오일", "파라벤"} <= set(r["avoid"])


def test_step_examples(client):
    from app.db import SessionLocal
    from app.models import Product
    from tests.test_api import signup
    headers = signup(client, "examples1")
    routine._example_cache.clear()
    with SessionLocal() as db:
        db.add_all([
            Product(name="데일리 선크림", brand="A사", status="approved", source="mfds", description="[식약처]\n기능: 자외선 차단 SPF50+ PA4\n사용법: 외출 전 바른다"),
            Product(name="약한 선크림", brand="A사", status="approved", source="mfds", description="[식약처]\n기능: 자외선 차단 SPF30 PA2"),
            Product(name="무기자차 마일드 선크림", brand="B사", status="approved", source="mfds", description="[식약처]\n기능: 자외선 차단 SPF50+ PA4"),
            Product(name="비타 미백 세럼", brand="C사", status="approved", source="mfds", description="[식약처]\n기능: 피부의 미백에 도움을 준다."),
            Product(name="링클 아이크림", brand="C사", status="approved", source="mfds", description="[식약처]\n기능: 피부의 주름개선에 도움을 준다."),
        ])
        db.commit()
    sun = client.get("/routine/examples?kind=sun", headers=headers).json()
    names = {p["name"] for p in sun["products"]}
    assert "데일리 선크림" in names and "약한 선크림" not in names
    assert sun["products"][0]["functions"].startswith("자외선 차단")
    assert [p["name"] for p in client.get("/routine/examples?kind=sun_mild", headers=headers).json()["products"]] == ["무기자차 마일드 선크림"]
    assert [p["name"] for p in client.get("/routine/examples?kind=brighten", headers=headers).json()["products"]] == ["비타 미백 세럼"]
    assert [p["name"] for p in client.get("/routine/examples?kind=eye", headers=headers).json()["products"]] == ["링클 아이크림"]
    assert client.get("/routine/examples?kind=nope", headers=headers).status_code == 404
    # 추천 단계에 예시 종류가 붙는다
    rec = client.get("/routine/today", headers=headers).json()["recommendation"]
    assert next(s for s in rec["am"] if s["step"] == "sunscreen")["examples"] in ("sun", "sun_mild")


def test_mine_fits_only_with_recommended_ingredient():
    rec = {"am": [{"step": "serum", "look_for": ["히알루론산"]}, {"step": "cleanser", "look_for": ["약산성"]}], "pm": []}
    items = [{"id": 1, "product_name": "레티놀 세럼", "step": "serum", "slots": ["am"], "ingredients": ["정제수", "레티놀"]},
             {"id": 2, "product_name": "수분 세럼", "step": "serum", "slots": ["am"], "ingredients": ["정제수", "소듐하이알루로네이트", "히알루론산"]},
             {"id": 3, "product_name": "폼", "step": "cleanser", "slots": ["am"], "ingredients": ["정제수"]}]
    routine._match_products(rec, items)
    assert [(m["product_name"], m["fits"]) for m in rec["am"][0]["mine"]] == [("레티놀 세럼", False), ("수분 세럼", True)]
    assert rec["am"][1]["mine"][0]["fits"] is True


def test_add_by_name_only(client):
    headers = signup(client, "nameonly1")
    assert client.post("/vanity", json={"product_name": "라운드랩 독도 토너", "name_only": True}, headers=headers).status_code == 201
    assert client.post("/vanity", json={"product_name": "라운드랩 독도 토너", "name_only": True}, headers=headers).status_code == 409
    assert client.post("/vanity", json={"product_name": "a", "name_only": True}, headers=headers).status_code == 422
    d = client.get("/routine/today", headers=headers).json()
    item = d["items"][0]
    assert item["step"] == "toner" and item["no_ingredients"] is True and item["slots"]
    assert d["routine"]["am"][0]["product_name"] == "라운드랩 독도 토너"


def test_avatar_state():
    from datetime import datetime
    from app.plans import KST
    now = datetime(2026, 11, 27, 21, 0, tzinfo=KST)
    s = routine.avatar_state(["건성 피부", "트러블이 고민이에요"], [], set(), now)
    assert s["concerns"] == ["acne", "dry"] and s["level"] == 1 and s["streak"] == 0 and s["mood"] == 0
    days = {f"2026-11-{d}" for d in range(21, 28)}  # 7일 연속
    good = routine.avatar_state(["트러블"], [("2026-11-26", 3), ("2026-11-27", 3)], days, now)
    bad = routine.avatar_state(["트러블"], [("2026-11-26", 1), ("2026-11-27", 1)], days, now)
    assert good["intensity"] < bad["intensity"]  # 기록이 좋을수록 옅어짐
    assert good["streak"] == 7 and good["mood"] == 3 and good["level"] >= 2
    got = {b["id"] for b in good["badges"] if b["got"]}
    assert {"first_check", "first_log", "streak3", "streak7"} <= got and "streak14" not in got
    # 오늘 아직 안 했으면 어제까지의 연속을 센다
    assert routine.avatar_state([], [], {"2026-11-25", "2026-11-26"}, now)["streak"] == 2


def test_avatar_endpoint(client):
    headers = signup(client, "avatar1")
    d = client.get("/routine/avatar", headers=headers).json()
    assert d["level"] == 1 and d["level_name"] == "새싹" and len(d["badges"]) == 9


def test_avatar_style_saves_and_rejects_unknown(client):
    h = signup(client, "avstyle")
    assert client.get("/routine/avatar", headers=h).json()["style"]["hair"] == "bob"
    r = client.put("/routine/avatar/style", headers=h, json={"skin": "deep", "hair": "bun", "hair_color": "rose", "acc": "glasses", "bg": "sky"})
    assert r.status_code == 200
    assert client.get("/routine/avatar", headers=h).json()["style"] == {"skin": "deep", "hair": "bun", "hair_color": "rose", "acc": "glasses", "bg": "sky"}
    assert client.put("/routine/avatar/style", headers=h, json={"hair": "<script>"}).status_code == 422
    assert routine.parse_style('{"hair":"long","x":1}')["hair"] == "long"
    assert routine.parse_style("not json")["skin"] == "light"


def test_avatar_look_v2(client):
    h = signup(client, "avlook")
    # 예전 꾸미기를 이어받는다
    client.put("/routine/avatar/style", headers=h, json={"skin": "tan", "hair": "long", "hair_color": "black", "acc": "band", "bg": "pink"})
    look = client.get("/routine/avatar", headers=h).json()["look"]
    assert look == {"kind": "ruti", "bg": "pink", "o": {"skin": "tan", "hair": "long", "hair_color": "black", "acc": "band"}}
    body = {"kind": "adventurer", "bg": "lavender", "o": {"hair": "long05", "hairColor": "562306", "eyes": "variant12", "glasses": "none"}}
    assert client.put("/routine/avatar/look", headers=h, json=body).status_code == 200
    assert client.get("/routine/avatar", headers=h).json()["look"] == body
    assert client.put("/routine/avatar/look", headers=h, json={"kind": "evil", "o": {}}).status_code == 422
    assert client.put("/routine/avatar/look", headers=h, json={"kind": "lorelei", "o": {"hair": "<svg onload=x>"}}).status_code == 422
    assert client.put("/routine/avatar/look", headers=h, json={"kind": "lorelei", "o": {"onclick": "x"}}).status_code == 422


def test_first_finder_badge_only_for_first_photo_registration(client):
    from app import scan
    from app.db import SessionLocal
    from app.models import User
    h1, h2 = signup(client, "finder1"), signup(client, "finder2")
    with SessionLocal() as db:
        u1 = db.query(User).filter_by(username="finder1").one()
        u2 = db.query(User).filter_by(username="finder2").one()
        ing = ["정제수", "글리세린", "나이아신아마이드"]
        assert scan.save_ingredient_list(db, u1, "새브랜드", "첫 토너", ing, photo=True) == "first"
        assert scan.save_ingredient_list(db, u2, "새브랜드", "첫 토너", ing, photo=True) == "again"   # 같은 제품 → 확인만
        assert scan.save_ingredient_list(db, u2, "새브랜드", "첫 토너", ing + ["향료"], photo=True) == "new"  # 다른 목록이어도 첫 등록 아님
        assert scan.save_ingredient_list(db, u2, "", "붙여넣은 제품", ing) == "first"  # 글자 붙여넣기는 배지 없음
    a1 = client.get("/routine/avatar", headers=h1).json()
    a2 = client.get("/routine/avatar", headers=h2).json()
    assert a1["first_finds"] == 1 and next(b for b in a1["badges"] if b["id"] == "finder1")["got"] and a1["xp"] == 15
    assert a2["first_finds"] == 0


def test_season_picks_follow_season_and_skin():
    keys = lambda s, m: [p["key"] for p in routine.season_picks(s, m)]  # noqa: E731
    # 겨울: 건성은 장벽 크림 + 오일, 지성은 가벼운 젤크림, 둘 다 선크림
    assert keys("xmas", ["피부 타입: 건성"]) == ["cream", "oil", "sun"]
    assert routine.season_picks("winter", ["피부 타입: 지성"])[0]["title"] == "가벼운 수분 젤크림"
    # 여름: 지성·트러블은 BHA, 민감하면 BHA 대신 순한 세럼, 선크림이 맨 앞
    assert keys("summer", ["피부 타입: 지성", "고민: 트러블"]) == ["sun", "bha", "calm"]
    summer_sensitive = routine.season_picks("summer", ["피부 타입: 지성", "피부 타입: 민감성"])
    assert "bha" not in [p["key"] for p in summer_sensitive] and summer_sensitive[0]["examples"] == "sun_mild"
    # 가을: 잡티 고민이면 미백 기능성 예시
    assert routine.season_picks("autumn", ["고민: 잡티"])[1]["examples"] == "brighten"
    # 피부 정보가 없어도 3가지
    assert all(len(routine.season_picks(s, [])) == 3 for s in routine.SEASONS)


def test_season_endpoint(client):
    from tests.test_api import signup
    headers = signup(client, "season1")
    r = client.get("/routine/season?season=xmas", headers=headers)
    assert r.status_code == 200 and len(r.json()["picks"]) == 3
    assert client.get("/routine/season?season=nope", headers=headers).status_code == 404
