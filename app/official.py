"""브랜드 공식 홈페이지에 공개된 전성분 (data/official_lists.json).

운영자가 인기 제품을 골라 브랜드 공식 홈페이지에서 하나씩 확인해 옮긴 목록이다 (자동 대량 수집 아님).
해외 판매 사이트 기준이라 국내 판매 제품과 조금 다를 수 있어서, 화면에 출처와 함께 그 점을 알린다.
서버가 켜질 때 한 번 넣는다. 같은 제품·같은 목록이 이미 있으면 출처만 채우고, 사용자 확인 횟수는 건드리지 않는다.
"""
import hashlib
import json
import logging
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import ProductIngredientList
from .scan import name_key, normalize

log = logging.getLogger("ruti.official")
DATA = Path(__file__).resolve().parent.parent / "data" / "official_lists.json"


def load_official_lists(db: Session, path: Path = DATA) -> int:
    """반환: 새로 넣은 목록 수."""
    if not path.exists():
        return 0
    added = 0
    for item in json.loads(path.read_text(encoding="utf-8")).get("products", []):
        names = [n.strip() for n in item.get("ingredients", []) if n.strip()]
        if len(names) < 3 or not item.get("source_url"):
            continue
        list_hash = hashlib.sha256("|".join(normalize(n) for n in names).encode()).hexdigest()
        # 한글 이름과 영어 이름 둘 다로 찾을 수 있게 두 줄로 넣는다 (앞면 사진은 영어로 읽히는 경우가 많음)
        for brand, name in ((item["brand_ko"], item["name_ko"]), (item["brand_en"], item["name_en"])):
            key = name_key(brand, name)[:400]
            if len(key) < 2:
                continue
            row = db.scalar(select(ProductIngredientList).where(ProductIngredientList.name_key == key,
                                                                ProductIngredientList.list_hash == list_hash))
            if row:
                if not row.source_url:
                    row.source_url = item["source_url"][:500]
                continue
            db.add(ProductIngredientList(brand=brand[:150], name=name[:200], name_key=key,
                                         ingredients=json.dumps(names, ensure_ascii=False), list_hash=list_hash,
                                         created_by=None, first_finder=False, source_url=item["source_url"][:500]))
            added += 1
    db.commit()
    if added:
        log.info("official lists added=%d", added)
    return added
