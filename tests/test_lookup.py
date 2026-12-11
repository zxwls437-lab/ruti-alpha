from app import lookup, scan
from tests.conftest import signup
from tests.test_scan import img, ocr_response, seed_ingredients

LIST = ["Water", "Glycerin", "Butylene Glycol", "1,2-Hexanediol", "Niacinamide", "Fragrance"]
PAGE = "full ingredients: water, glycerin, butylene glycol, 1,2-hexanediol, niacinamide, fragrance how to use"


def test_verify_rejects_made_up_lists():
    assert lookup.verify(LIST, PAGE) == LIST
    assert lookup.verify(LIST + ["Unicorn Tears", "Moon Dust"], PAGE) == []  # 페이지에 없는 성분이 많으면 버림
    assert lookup.verify(LIST[:3], PAGE) == []  # 너무 짧은 목록
    assert lookup.verify(LIST, "") == []


def test_blocked_and_private_sources_are_never_fetched():
    assert lookup.fetch_page_text("https://www.hwahae.co.kr/products/1") == ""
    assert lookup.fetch_page_text("https://www.oliveyoung.co.kr/store/goods") == ""
    assert lookup.fetch_page_text("http://example.com/") == ""  # https만
    assert lookup.fetch_page_text("https://localhost/") == ""
    assert lookup.fetch_page_text("https://127.0.0.1/") == ""


def _online(monkeypatch, answer, page=PAGE):
    monkeypatch.setenv("RUTI_LOOKUP_ENABLED", "1")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    lookup._miss.clear()
    calls = []
    monkeypatch.setattr(lookup, "_ask_web", lambda q: calls.append(q) or answer)
    monkeypatch.setattr(lookup, "fetch_page_text", lambda url: page)
    return calls


def test_lookup_endpoint_finds_verifies_and_saves(client, monkeypatch):
    h = signup(client)
    calls = _online(monkeypatch, {"found": True, "product": "Potato Pad", "source_url": "https://brand.example/potato", "ingredients": LIST})
    r = client.post("/products/lookup", headers=h, json={"brand": "스킨푸드", "name": "포테이토 패드"}).json()
    assert r["found"] and r["ingredients"] == LIST and r["source_url"] == "https://brand.example/potato"
    # 두 번째는 저장된 것을 쓴다 (다시 검색하지 않음)
    assert client.post("/products/lookup", headers=h, json={"brand": "스킨푸드", "name": "포테이토 패드"}).json()["found"]
    assert len(calls) == 1


def test_lookup_rejects_blocked_source_and_remembers_miss(client, monkeypatch):
    h = signup(client)
    calls = _online(monkeypatch, {"found": True, "source_url": "https://www.hwahae.co.kr/x", "ingredients": LIST})
    assert client.post("/products/lookup", headers=h, json={"name": "없는 크림"}).json() == {"found": False}
    assert client.post("/products/lookup", headers=h, json={"name": "없는 크림"}).json() == {"found": False}
    assert len(calls) == 1  # 못 찾은 제품은 하루 동안 다시 묻지 않음


def test_unreadable_back_photo_uses_name_to_fetch_list(client, monkeypatch):
    seed_ingredients()
    h = signup(client)
    _online(monkeypatch, {"found": True, "source_url": "https://brand.example/potato", "ingredients": LIST})
    # 성분 글자는 못 읽고 제품 이름만 읽힌 사진
    monkeypatch.setattr(scan.httpx, "post", lambda *x, **k: ocr_response([], False, side="back", brand="SKINFOOD", product_name="Potato Madecassoside Soothing Pad"))
    r = client.post("/scan/image", headers=h, json={"image": img(7)}).json()
    assert r["mode"] == "front_found" and r["from_database"]["source_url"] == "https://brand.example/potato"
    assert r["summary"]["total"] == len(LIST)
