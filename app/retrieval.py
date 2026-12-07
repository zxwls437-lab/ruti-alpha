"""질문에 맞는 제품·성분을 DB에서 찾는다 (제품이 수만 개여도 전부 불러오지 않음)."""
import re
import threading
import time

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .models import PRODUCT_APPROVED, SOURCE_MANUAL, SOURCE_MFDS, Ingredient, Product

# 한국어 조사·어미 (긴 것부터 떼어냄)
_PARTICLES = sorted(["이랑", "에서", "으로", "에게", "한테", "까지", "부터", "처럼", "인데", "인가요", "인가", "이에요", "예요", "이야",
                     "을", "를", "이", "가", "은", "는", "에", "로", "랑", "도", "만", "의", "와", "과", "요", "야"], key=len, reverse=True)
_STOP = {"추천", "추천해줘", "추천해", "알려줘", "제품", "화장품", "어떤", "어때", "어때요", "좋은", "있어", "있나요", "해줘", "뭐가", "뭐야",
         "너무", "요즘", "그리고", "근데", "피부", "사용", "써도", "돼요", "되나요", "있는", "하나만", "골라줘"}


def like(text: str) -> str:
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def keywords(text: str, limit: int = 12) -> list[str]:
    out: list[str] = []
    for raw in re.split(r"[\s,./()\[\]!?~·'\"]+", text.lower()):
        word = raw
        for p in _PARTICLES:
            if len(word) > len(p) + 1 and word.endswith(p):
                word = word[: -len(p)]
                break
        if len(word) >= 2 and word not in _STOP and word not in out:
            out.append(word)
    return out[:limit]


# 제품 종류를 물으면(폼클렌징 추천해줘) 그 종류만 후보로. 더 구체적인 것부터 검사한다 (선크림이 '크림'에 먼저 걸리지 않게)
PRODUCT_TYPES = [
    ("cleansing_oil", ("클렌징오일", "클렌징 오일", "오일클렌저", "오일 클렌저", "클렌징밤", "클렌징 밤"), ("클렌징오일", "오일클렌", "클렌징밤", "클렌징 오일")),
    ("cleansing_water", ("클렌징워터", "클렌징 워터", "미셀라"), ("클렌징워터", "미셀라")),
    ("foam_cleanser", ("폼클렌징", "폼 클렌징", "클렌징폼", "클렌징 폼", "폼클렌저", "세안제", "클렌저", "세안폼", "세안 폼"), ("폼클렌", "클렌징폼", "클렌징 폼", "폼 클렌", "클렌저", "세안폼", "버블폼", "젤클렌")),
    ("sunscreen", ("선크림", "썬크림", "선블록", "썬블록", "자외선 차단", "자외선차단", "선스틱", "썬스틱", "선로션", "선젤", "선쿠션"), ("선크림", "썬크림", "선블록", "썬블럭", "선블럭", "선스틱", "썬스틱", "선로션", "선젤", "선쿠션", "썬쿠션", "선플루이드", "선세럼", "선밀크")),
    ("eye_cream", ("아이크림", "눈가 크림"), ("아이크림", "아이 크림")),
    ("toner", ("토너", "스킨토너", "토너패드", "닦토"), ("토너",)),
    ("serum", ("세럼", "에센스", "앰플", "앰플"), ("세럼", "에센스", "앰플")),
    ("lotion", ("로션", "에멀전", "에멀젼"), ("로션", "에멀전", "에멀젼")),
    ("mask", ("마스크팩", "시트팩", "팩 추천", "마스크 팩"), ("마스크", "시트팩")),
    ("cream", ("크림", "수분크림", "보습크림"), ("크림",)),
]
_NOT_TYPE = {"cream": ("선크림", "썬크림", "아이크림", "클렌징크림", "핸드크림", "비비크림", "씨씨크림"), "lotion": ("선로션", "바디로션"), "serum": ("선세럼",)}


# 사람들이 말하는 고민 ↔ 제품 이름에 흔히 쓰이는 말
_ALSO = {"트러블": ("아크네", "여드름", "트러블", "ac"), "여드름": ("아크네", "트러블", "ac"), "건성": ("보습", "수분", "촉촉", "모이스처"),
         "건조": ("보습", "수분", "촉촉", "모이스처"), "민감": ("약산성", "저자극", "시카", "센텔라", "판테놀"), "지성": ("피지", "모공", "산뜻", "오일컨트롤"),
         "모공": ("모공", "포어", "블랙헤드"), "미백": ("미백", "브라이트", "화이트닝", "톤업", "비타"), "주름": ("주름", "탄력", "레티놀", "펩타이드")}


def product_type(message: str) -> tuple[str, tuple[str, ...]] | None:
    m = message.replace("  ", " ")
    for kind, asks, names in PRODUCT_TYPES:
        if any(a in m for a in asks):
            return kind, names
    return None


def _typed_candidates(db: Session, kind: str, names: tuple[str, ...], message: str, memories: list[str], limit: int) -> list[dict]:
    """종류를 물었을 때: 이름에 그 종류가 들어간 제품만. 직접 등록 제품 → 최신 식약처 제품 순, 내 피부 고민과 맞는 것 먼저."""
    name_cond = or_(*(Product.name.ilike(like(n), escape="\\") for n in names), *(Product.category.ilike(like(n), escape="\\") for n in names))
    rows = list(db.scalars(select(Product).where(Product.status == PRODUCT_APPROVED, Product.source != SOURCE_MFDS, name_cond).limit(100)).all())
    rows += list(db.scalars(select(Product).where(Product.status == PRODUCT_APPROVED, Product.source == SOURCE_MFDS, name_cond)
                            .order_by(Product.id.desc()).limit(150)).all())
    bad = _NOT_TYPE.get(kind, ())
    rows = [r for r in rows if not any(b in r.name for b in bad)]
    kws = [k for k in keywords(message + " " + " ".join(memories)) if not any(k in n or n in k for n in names)]
    kws += [w for k in list(kws) for key, ws in _ALSO.items() if key in k for w in ws]

    def score(p: Product) -> tuple:
        text = " ".join((p.name, p.brand, p.category, p.key_ingredients, p.description, p.skin_types)).lower()
        return (-sum(1 for k in kws if k in text), p.source != SOURCE_MANUAL, -bool(p.key_ingredients), -p.id)

    return [p.to_public() for p in sorted(rows, key=score)[:limit]]


def candidate_products(db: Session, message: str, memories: list[str], limit: int) -> list[dict]:
    typed = product_type(message)
    if typed:
        found = _typed_candidates(db, typed[0], typed[1], message, memories, limit)
        if found:
            return found
    kws = keywords(message + " " + " ".join(memories))
    cols = (Product.name, Product.brand, Product.category, Product.key_ingredients, Product.description, Product.skin_types)
    rows: list[Product] = []
    if kws:
        # 직접 등록(검증)한 제품은 설명까지 넓게 찾고, 식약처 기능성 제품(약 20만 개)은 사용자가 제품명·브랜드를
        # 말했을 때만 찾는다 (설명의 '피부' 같은 흔한 말로 오래된 제품이 마구 추천되지 않게)
        cond = or_(*(c.ilike(like(k), escape="\\") for k in kws for c in cols))
        rows = list(db.scalars(select(Product).where(Product.status == PRODUCT_APPROVED, Product.source != SOURCE_MFDS, cond).limit(300)).all())
        named = [k for k in keywords(message) if len(k) >= 2]  # 식약처 제품은 질문에 나온 말로만 (피부 정보 단어로 엉뚱한 제품이 차지하지 않게)
        if named:
            name_cond = or_(*(c.ilike(like(k), escape="\\") for k in named for c in (Product.name, Product.brand)))
            rows += list(db.scalars(select(Product).where(Product.status == PRODUCT_APPROVED, Product.source == SOURCE_MFDS, name_cond).limit(50)).all())
    if len(rows) < limit:
        # 직접 등록한(검증한) 제품은 키워드가 안 맞아도 후보로 보여준다
        seen = {r.id for r in rows}
        extra = db.scalars(select(Product).where(Product.status == PRODUCT_APPROVED, Product.source == SOURCE_MANUAL)
                           .order_by(Product.id).limit(limit)).all()
        rows += [r for r in extra if r.id not in seen]

    def score(p: Product) -> tuple:
        text = " ".join((p.name, p.brand, p.category, p.key_ingredients, p.description, p.skin_types)).lower()
        return (-sum(1 for k in kws if k in text), p.source != SOURCE_MANUAL, p.id)

    return [p.to_public() for p in sorted(rows, key=score)[:limit]]


class _IngredientNames:
    """성분 이름 목록을 메모리에 들고 있다가, 개수가 바뀌면 다시 읽는다."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._names: list[tuple[str, int]] = []
        self._count = -1
        self._checked = 0.0

    def get(self, db: Session) -> list[tuple[str, int]]:
        with self._lock:
            if time.monotonic() - self._checked > 30 or self._count < 0:
                count = db.scalar(select(func.count()).select_from(Ingredient)) or 0
                self._checked = time.monotonic()
                if count != self._count:
                    names = []
                    for iid, ko, en in db.execute(select(Ingredient.id, Ingredient.name_ko, Ingredient.name_en)):
                        if ko and len(ko) >= 2:
                            names.append((ko.lower(), iid))
                        if en and len(en) >= 4:
                            names.append((en.lower(), iid))
                    names.sort(key=lambda x: -len(x[0]))
                    self._names, self._count = names, count
            return self._names

    def reset(self) -> None:
        with self._lock:
            self._count, self._names = -1, []


ingredient_names = _IngredientNames()


def ingredients_in_text(db: Session, text: str, limit: int = 5) -> list[dict]:
    """질문에 등장하는 성분 이름을 찾아 성분 정보를 돌려준다 (긴 이름 우선)."""
    lowered = text.lower()
    found: list[int] = []
    matched: list[str] = []
    for name, iid in ingredient_names.get(db):
        if name in lowered and iid not in found and not any(name in m for m in matched):
            found.append(iid)
            matched.append(name)
            if len(found) >= limit:
                break
    if not found:
        return []
    rows = {i.id: i for i in db.scalars(select(Ingredient).where(Ingredient.id.in_(found)))}
    result = []
    for iid in found:
        d = rows[iid].to_public()
        d["description"] = d["description"][:400]
        d["synonyms"] = d["synonyms"][:200]
        d["restriction"] = d["restriction"][:600]
        result.append(d)
    return result


# ---------- 상담에 넣는 '내 제품' 맥락 ----------
# 내 화장대 제품과 최근 분석 결과, 사용자가 이름을 말한 제품의 공유된 전성분을 짧게 정리한다.
# (AI가 '그 제품은 목록에 없어요' 대신 실제 성분을 보고 답하게)
def my_products_context(db: Session, user_id: int, limit: int = 8) -> list[dict]:
    import json as _json  # noqa: PLC0415

    from .models import ScanResult, VanityItem  # noqa: PLC0415
    from .routine import item_view  # noqa: PLC0415
    out: list[dict] = []
    for v in db.scalars(select(VanityItem).where(VanityItem.user_id == user_id).order_by(VanityItem.id.desc()).limit(limit)):
        i = item_view(v)
        out.append({"where": "내 화장대", "name": i["product_name"], "step": i["step_label"],
                    "when": "·".join("아침" if s == "am" else "저녁" for s in i["slots"]), "ingredients": i["ingredients"][:30]})
    seen = {o["name"] for o in out}
    for r in db.scalars(select(ScanResult).where(ScanResult.user_id == user_id).order_by(ScanResult.id.desc()).limit(4)):
        if not r.product_name or r.product_name in seen:
            continue
        try:
            data = _json.loads(r.result)
        except ValueError:
            continue
        verdict = data.get("verdict") or {}
        out.append({"where": "최근 분석", "name": r.product_name, "verdict": verdict.get("title", ""),
                    "reasons": [str(x)[:120] for x in (verdict.get("reasons") or [])][:3]})
        seen.add(r.product_name)
    return out[:limit + 4]


def named_products_context(db: Session, message: str, limit: int = 2) -> list[dict]:
    """메시지에 이름이 들어 있는 제품의 공유 전성분 (사용자들이 찍어 등록한 것)."""
    import json as _json  # noqa: PLC0415

    from sqlalchemy import func, literal  # noqa: PLC0415

    from .models import ProductIngredientList  # noqa: PLC0415
    from .scan import name_key  # noqa: PLC0415
    key = name_key("", message)
    if len(key) < 4:
        return []
    rows = db.scalars(select(ProductIngredientList).where(func.length(ProductIngredientList.name_key) >= 4,
                                                          literal(key).contains(ProductIngredientList.name_key))
                      .order_by(func.length(ProductIngredientList.name_key).desc()).limit(limit)).all()
    return [{"brand": r.brand, "name": r.name, "ingredients": _json.loads(r.ingredients)[:40]} for r in rows]
