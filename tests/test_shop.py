import httpx

from app import shop
from tests.conftest import signup


class _R:
    status_code = 200

    def json(self):
        return {"items": [
            {"title": "<b>마녀공장</b> 퓨어 클렌징 오일 200ml", "brand": "마녀공장", "category1": "화장품/미용", "category3": "클렌징",
             "category4": "클렌징오일", "image": "https://shopping-phinf.pstatic.net/a.jpg", "link": "https://search.shopping.naver.com/x", "lprice": "18900"},
            {"title": "클렌징 오일 디스펜서 용기", "category1": "생활/건강", "image": "", "link": "", "lprice": "3000"},
            {"title": "<b>마녀공장</b> 퓨어 클렌징 오일 200ml", "brand": "마녀공장", "category1": "화장품/미용", "image": "", "link": "", "lprice": "19000"},
        ]}


def test_shop_search_filters_and_find_includes_it(client, monkeypatch):
    shop.cache.clear()
    assert shop.search("클렌징오일") == []  # 키가 없으면 조용히 빈 결과
    monkeypatch.setenv("NAVER_CLIENT_ID", "id")
    monkeypatch.setenv("NAVER_CLIENT_SECRET", "secret")
    calls = []
    monkeypatch.setattr(httpx, "get", lambda url, **kw: calls.append(kw) or _R())
    items = shop.search("클렌징오일")
    assert [i["name"] for i in items] == ["마녀공장 퓨어 클렌징 오일 200ml"]  # 화장품만, 중복 없이, 태그 없이
    assert items[0]["price"] == 18900 and items[0]["buy_url"].startswith("https://")
    shop.search("클렌징오일")
    assert len(calls) == 1  # 잠깐 기억해 둔다
    h = signup(client, "shop1")
    r = client.get("/products/find", params={"q": "마녀공장 클렌징"}, headers=h).json()
    assert r["shop_enabled"] and r["shop"][0]["brand"] == "마녀공장"


def test_product_photo(client, monkeypatch):
    shop.cache.clear()
    h = signup(client, "photo1")
    assert client.get("/products/photo", params={"name": "퓨어 클렌징 오일"}, headers=h).json() == {"image": ""}  # 키 없으면 빈 값
    monkeypatch.setenv("NAVER_CLIENT_ID", "id")
    monkeypatch.setenv("NAVER_CLIENT_SECRET", "secret")
    monkeypatch.setattr(httpx, "get", lambda url, **kw: _R())
    r = client.get("/products/photo", params={"name": "퓨어 클렌징 오일", "brand": "마녀공장"}, headers=h).json()
    assert r["image"] == "https://shopping-phinf.pstatic.net/a.jpg"
    assert client.get("/products/photo", params={"name": "x"}).status_code == 401
