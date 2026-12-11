import json
import re

from sqlalchemy import select

from app.db import SessionLocal
from app.models import ProductIngredientList
from app.official import DATA, load_official_lists
from app.scan import find_ingredient_list
from tests.conftest import signup


def test_official_data_file_is_clean():
    items = json.loads(DATA.read_text(encoding="utf-8"))["products"]
    assert len(items) >= 40
    for it in items:
        assert it["source_url"].startswith("https://"), it
        assert it["brand_ko"] and it["name_ko"] and it["brand_en"] and it["name_en"]
        assert len(it["ingredients"]) >= 8, it["name_en"]
        for n in it["ingredients"]:  # 설명 문장이 성분으로 섞여 들어오지 않았는지
            assert len(n.split()) <= 7 and not re.search(r"(?i)\b(apply|your|how to)\b", n), (it["name_en"], n)


def test_load_is_idempotent_and_findable_in_korean_and_english(client):
    headers = signup(client)
    with SessionLocal() as db:
        db.query(ProductIngredientList).delete()
        db.commit()
        first = load_official_lists(db)
        assert first >= 80  # 제품마다 한글·영어 두 줄
        assert load_official_lists(db) == 0
        ko = find_ingredient_list(db, "코스알엑스", "어드밴스드 스네일 96 뮤신 파워 에센스")
        en = find_ingredient_list(db, "COSRX", "Advanced Snail 96 Mucin Power Essence")
        assert ko and en and ko.source_url == en.source_url and ko.source_url.startswith("https://www.cosrx.com/")
        assert db.scalar(select(ProductIngredientList.created_by).where(ProductIngredientList.id == ko.id)) is None
    found = client.get("/products/find?q=스네일 96", headers=headers).json()["products"]
    assert found and found[0]["source"] == "official" and found[0]["source_url"]
