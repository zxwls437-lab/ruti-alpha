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


def test_extract_text_list_reads_label_lists():
    assert lookup.extract_text_list("Full Ingredients: " + ", ".join(LIST) + ", Water2, Glycerin2 How to use apply") [:6] == LIST
    ko = "전성분\n피부 장벽에 도움을 줘요\n정제수, 부틸렌글라이콜, 글리세린, 1,2-헥산다이올, 판테놀, 베타인, 알란토인, 잔탄검, 다이소듐이디티에이"
    out = lookup.extract_text_list(ko)
    assert out[0] == "정제수" and "1,2-헥산다이올" in out and len(out) == 9
    assert lookup.extract_text_list("배송, 교환, 반품 안내") == []


PAGE_HTML = "<div>Ingredients: " + ", ".join(LIST + ["Allantoin", "Xanthan Gum"]) + "</div>"


def _online(monkeypatch, urls, page=PAGE_HTML):
    monkeypatch.setenv("RUTI_LOOKUP_ENABLED", "1")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    lookup._miss.clear()
    calls = []
    monkeypatch.setattr(lookup, "_ask_web", lambda q: calls.append(q) or {"urls": urls})
    monkeypatch.setattr(lookup, "safe_get", lambda url, max_bytes=0: (page.encode(), url, "text/html"))
    monkeypatch.setattr(lookup, "dictionary_ok", lambda db, names, ratio=0.7: len(names) >= 5)
    monkeypatch.setattr(lookup, "read_from_detail_images", lambda db, raw, url: [])
    return calls


def test_lookup_endpoint_finds_reads_page_and_saves(client, monkeypatch):
    h = signup(client)
    calls = _online(monkeypatch, ["https://brand.example/potato"])
    r = client.post("/products/lookup", headers=h, json={"brand": "스킨푸드", "name": "포테이토 패드"}).json()
    assert r["found"] and r["ingredients"][:6] == LIST and r["source_url"] == "https://brand.example/potato"
    # 두 번째는 저장된 것을 쓴다 (다시 검색하지 않음)
    assert client.post("/products/lookup", headers=h, json={"brand": "스킨푸드", "name": "포테이토 패드"}).json()["found"]
    assert len(calls) == 1


def test_lookup_skips_blocked_sources_and_remembers_miss(client, monkeypatch):
    h = signup(client)
    calls = _online(monkeypatch, ["https://www.hwahae.co.kr/x", "https://www.oliveyoung.co.kr/y"])
    assert client.post("/products/lookup", headers=h, json={"name": "없는 크림"}).json() == {"found": False}
    assert client.post("/products/lookup", headers=h, json={"name": "없는 크림"}).json() == {"found": False}
    assert len(calls) == 1  # 못 찾은 제품은 하루 동안 다시 묻지 않음


def test_page_list_must_match_dictionary(client, monkeypatch):
    h = signup(client)
    _online(monkeypatch, ["https://brand.example/a"])
    monkeypatch.setattr(lookup, "dictionary_ok", lambda db, names, ratio=0.7: False)  # 성분 사전과 안 맞는 목록
    assert client.post("/products/lookup", headers=h, json={"name": "이상한 목록 크림"}).json() == {"found": False}


def test_unreadable_back_photo_uses_name_to_fetch_list(client, monkeypatch):
    seed_ingredients()
    h = signup(client)
    _online(monkeypatch, ["https://brand.example/potato"])
    # 성분 글자는 못 읽고 제품 이름만 읽힌 사진
    monkeypatch.setattr(scan.httpx, "post", lambda *x, **k: ocr_response([], False, side="back", brand="SKINFOOD", product_name="Potato Madecassoside Soothing Pad"))
    r = client.post("/scan/image", headers=h, json={"image": img(7)}).json()
    assert r["mode"] == "front_found" and r["from_database"]["source_url"] == "https://brand.example/potato"
    assert r["summary"]["total"] == len(LIST) + 2


def test_detail_images_skip_ui_and_reviews_and_tiles_from_bottom():
    html = ('<img src="//img.echosting.cafe24.com/btn.gif"><img src="/web/upload/detail_1.jpg">'
            '<img ec-data-src="https://cdn.example/detail_2.png"><img src="https://x.example/reviews/a.jpg">')
    assert lookup.detail_images(html, "https://brand.example/p/1") == ["https://cdn.example/detail_2.png", "https://brand.example/web/upload/detail_1.jpg"]
    from io import BytesIO
    from PIL import Image
    tall, small = BytesIO(), BytesIO()
    Image.new("RGB", (1000, 6000), "white").save(tall, "JPEG")
    Image.new("RGB", (300, 300), "white").save(small, "JPEG")
    assert 3 <= len(lookup._tiles(tall.getvalue())) <= 6
    assert lookup._tiles(small.getvalue()) == []


def test_public_ip_blocks_internal_ranges():
    from app import lookup
    for addr in ("127.0.0.1", "10.0.0.1", "100.64.0.1", "169.254.169.254", "::ffff:127.0.0.1", "fd00::1", "64:ff9b::7f00:1"):
        assert not lookup._public_ip(addr), addr
    assert lookup._public_ip("8.8.8.8") and lookup._public_ip("2606:4700::1")
