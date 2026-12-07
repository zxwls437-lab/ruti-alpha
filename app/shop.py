"""네이버 쇼핑 검색 (선택): 우리 DB에 없는 일반 화장품도 이름·사진·가격으로 찾게 한다.

- 키(NAVER_CLIENT_ID / NAVER_CLIENT_SECRET)가 없으면 조용히 빈 결과.
- 검색할 때만 실시간으로 부르고 결과를 DB에 쌓지 않는다 (잠깐 메모리에만 보관).
- 화장품/미용 분류만 보여준다. 전성분은 네이버에 없으니 '성분표 찍기'로 이어진다.
"""
from __future__ import annotations

import html
import logging
import re
import threading
import time
from collections import OrderedDict

import httpx

from .config import env

log = logging.getLogger("ruti")
URL = "https://openapi.naver.com/v1/search/shop.json"
_TAG = re.compile(r"<[^>]+>")
_TTL, _MAX = 6 * 3600, 500


def enabled() -> bool:
    return bool(env("NAVER_CLIENT_ID") and env("NAVER_CLIENT_SECRET"))


class _Cache:
    def __init__(self) -> None:
        self._lock, self._d = threading.Lock(), OrderedDict()

    def get(self, k: str):
        with self._lock:
            v = self._d.get(k)
            if not v or v[0] < time.time():
                return None
            self._d.move_to_end(k)
            return v[1]

    def put(self, k: str, v) -> None:
        with self._lock:
            self._d[k] = (time.time() + _TTL, v)
            while len(self._d) > _MAX:
                self._d.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._d.clear()


cache = _Cache()


def clean(text: str) -> str:
    return html.unescape(_TAG.sub("", text or "")).strip()


def search(q: str, limit: int = 10) -> list[dict]:
    q = q.strip()
    if not enabled() or len(q) < 2:
        return []
    key = f"{q}|{limit}"
    hit = cache.get(key)
    if hit is not None:
        return hit
    try:
        r = httpx.get(URL, params={"query": q, "display": min(40, limit * 3), "sort": "sim"}, timeout=8,
                      headers={"X-Naver-Client-Id": env("NAVER_CLIENT_ID"), "X-Naver-Client-Secret": env("NAVER_CLIENT_SECRET")})
    except httpx.HTTPError:
        return []
    if r.status_code != 200:
        log.warning("naver shop search failed status=%s", r.status_code)
        return []
    out, seen = [], set()
    for it in (r.json().get("items") or []):
        if it.get("category1") != "화장품/미용":
            continue
        name = clean(it.get("title"))
        brand = clean(it.get("brand") or it.get("maker"))
        norm = re.sub(r"\s+", "", name.lower())
        if not name or norm in seen:
            continue
        seen.add(norm)
        image = it.get("image") or ""
        link = it.get("link") or ""
        out.append({
            "id": None, "source": "shop", "name": name, "brand": brand,
            "image": image if image.startswith("https://") else "",
            "buy_url": link if link.startswith("https://") else "",
            "price": int(it["lprice"]) if str(it.get("lprice") or "").isdigit() else None,
            "category": " > ".join(c for c in (it.get("category3"), it.get("category4")) if c),
            "functions": "", "usage": "", "ingredients": [],
        })
        if len(out) >= limit:
            break
    cache.put(key, out)
    return out


def photo(name: str, brand: str = "") -> str:
    """제품 이름으로 네이버 쇼핑 대표 사진 주소 하나. 키가 없거나 못 찾으면 빈 문자열 (그림으로 대신 보여준다).

    사진은 우리 서버에 저장하지 않고 네이버 이미지 주소만 잠깐 기억한다.
    """
    name = clean(name)[:60]
    if not enabled() or len(name) < 2:
        return ""
    q = f"{brand} {name}".strip() if brand and brand not in name else name
    for it in search(q, 3) or (search(name, 3) if q != name else []):
        if it["image"]:
            return it["image"]
    return ""
