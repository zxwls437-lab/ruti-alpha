"""제품 이름만으로 전성분 찾아오기 (사진에서 성분 글자를 못 읽었거나, 이름으로 찾았는데 RUTI에 목록이 없을 때).

1) AI 웹 검색으로 '브랜드 공식 페이지'에 적힌 전성분과 그 주소를 찾는다
2) 그 주소를 서버가 직접 열어서, 찾아온 성분이 정말 그 페이지에 적혀 있는지 확인한다 (AI가 지어낸 목록을 막음)
3) 확인된 것만 출처 주소와 함께 저장한다 → 다음 사람은 바로 쓴다

화해·글로우픽·올리브영·성분 분석 사이트·블로그는 출처로 받지 않는다. 한 번에 제품 하나, 사용자가 요청했을 때만 찾는다.
"""
import hashlib
import ipaddress
import json
import logging
import re
import socket
import threading
import time
from urllib.parse import urljoin, urlparse

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import llm
from .config import env, env_int
from .models import ProductIngredientList, User
from .security import limiter

log = logging.getLogger("ruti.lookup")

# 출처로 받지 않는 곳 (데이터 무단 수집 금지·2차 가공 사이트·개인 글)
BLOCKED_HOSTS = ("hwahae", "glowpick", "oliveyoung", "incidecoder", "skincarisma", "cosdna", "inci.guide", "paulaschoice.com/ingredient",
                 "blog.", "tistory", "brunch", "cafe.naver", "post.naver", "reddit", "youtube", "instagram", "coupang")
MIN_ITEMS = 5
MATCH_RATIO = 0.85
MAX_PAGE_BYTES = 4_000_000

_miss: dict[str, float] = {}  # 못 찾은 제품은 하루 동안 다시 묻지 않는다 (비용)
_miss_lock = threading.Lock()


def enabled() -> bool:
    return bool(env("OPENAI_API_KEY")) and env("RUTI_LOOKUP_ENABLED", "1") != "0"


def _key(brand: str, name: str) -> str:
    from .scan import name_key
    return name_key(brand, name)[:400]


def _blocked(url: str) -> bool:
    low = url.lower()
    return any(b in low for b in BLOCKED_HOSTS)


def _public_host(host: str) -> bool:
    """내부망 주소로 요청하지 않게 (서버가 남의 주소를 대신 여는 기능이라 꼭 막아야 함)."""
    try:
        infos = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
    except OSError:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            return False
    return bool(infos)


def fetch_page_text(url: str) -> str:
    """https 공개 주소만, 리다이렉트도 매번 다시 확인하며 연다. 실패하면 빈 글자."""
    for _ in range(4):
        u = urlparse(url)
        if u.scheme != "https" or not u.hostname or u.port not in (None, 443) or _blocked(url) or not _public_host(u.hostname):
            return ""
        try:
            with httpx.stream("GET", url, timeout=12, follow_redirects=False,
                              headers={"User-Agent": "Mozilla/5.0 (RUTI ingredient check)"}) as resp:
                if resp.status_code in (301, 302, 303, 307, 308) and resp.headers.get("location"):
                    url = urljoin(url, resp.headers["location"])
                    continue
                if resp.status_code != 200:
                    return ""
                chunks, size = [], 0
                for chunk in resp.iter_bytes():
                    chunks.append(chunk)
                    size += len(chunk)
                    if size > MAX_PAGE_BYTES:
                        break
                raw = b"".join(chunks).decode(resp.encoding or "utf-8", errors="ignore")
        except httpx.HTTPError:
            return ""
        raw = raw.replace("\\u003c", "<").replace("\\u003e", ">").replace("\\/", "/").replace("\\n", " ")
        text = re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>", " ", raw, flags=re.S))
        return _norm(text)
    return ""


def _norm(text: str) -> str:
    import html
    return re.sub(r"\s+", " ", html.unescape(text)).lower()


def verify(names: list[str], page_text: str) -> list[str]:
    """페이지에 실제로 적혀 있는 성분만 순서대로 돌려준다. 너무 적게 맞으면 빈 목록 (지어낸 목록으로 봄)."""
    if not page_text or len(names) < MIN_ITEMS:
        return []
    found = [n for n in names if _norm(n).strip() and _norm(n).strip() in page_text]
    if len(found) < MIN_ITEMS or len(found) / len(names) < MATCH_RATIO:
        return []
    return found


PROMPT = """화장품 '{q}'의 전성분(INCI 전체 목록)을 웹에서 찾아 주세요.
규칙:
- 브랜드 공식 홈페이지(국내·해외)나 브랜드가 직접 운영하는 판매 페이지에 적힌 목록만 쓰세요.
- 화해, 글로우픽, 올리브영, 쿠팡, 개인 블로그, 카페, 리뷰·성분 분석 사이트(incidecoder, skincarisma, cosdna 등)는 쓰지 마세요.
- 다른 용량·다른 버전 제품과 헷갈리지 마세요. 확실하지 않으면 found=false. 절대 추측하거나 지어내지 마세요.
- 한국 브랜드는 국내 공식몰에 전성분이 그림으로만 있는 경우가 많아요. 그러면 영어 제품명으로 브랜드 해외 공식몰(예: brand.com, brand.us)도 꼭 찾아보세요.
- ingredients는 페이지에 적힌 그대로(영어든 한글이든) 순서대로.
JSON만 답하세요: {{"found": true/false, "product": "페이지의 정확한 제품명", "source_url": "전성분이 적힌 페이지 주소", "ingredients": ["..."]}}"""


def _ask_web(query: str) -> dict:
    """OpenAI 웹 검색. 실패하면 빈 dict."""
    key = env("OPENAI_API_KEY")
    model = env("RUTI_LOOKUP_MODEL") or env("OPENAI_MODEL", "gpt-4.1-mini")
    body = {"model": model, "tools": [{"type": "web_search"}], "tool_choice": "required", "input": PROMPT.format(q=query)}
    base = env("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    try:
        resp = httpx.post(f"{base}/responses", json=body, headers={"Authorization": f"Bearer {key}"}, timeout=60)
    except httpx.HTTPError:
        llm.usage.record("primary", model, "lookup", error=True)
        return {}
    if resp.status_code >= 400:
        llm.usage.record("primary", model, "lookup", error=True)
        return {}
    try:
        data = resp.json()
        u = data.get("usage") or {}
        p_in, p_out = llm._float("OPENAI_PRICE_INPUT_PER_M", 0.40), llm._float("OPENAI_PRICE_OUTPUT_PER_M", 1.60)
        cost = (u.get("input_tokens", 0) * p_in + u.get("output_tokens", 0) * p_out) / 1e6 + llm._float("RUTI_LOOKUP_SEARCH_USD", 0.025)
        llm.usage.record("primary", model, "lookup", prompt=u.get("input_tokens", 0), completion=u.get("output_tokens", 0), cost=cost)
        text = "".join(c.get("text", "") for o in data.get("output", []) if o.get("type") == "message" for c in o.get("content", []))
        fixed = llm.extract_json(text)
        return json.loads(fixed) if fixed else {}
    except (ValueError, TypeError, AttributeError):
        return {}


def find_online(db: Session, user: User, brand: str, name: str) -> ProductIngredientList | None:
    """이름으로 전성분을 찾아와 확인 후 저장. 못 찾거나 쓸 수 없으면 None (사용자는 뒷면 찍기로 넘어감)."""
    brand, name = (brand or "").strip()[:150], (name or "").strip()[:200]
    key = _key(brand, name)
    if not enabled() or len(key) < 4:
        return None
    with _miss_lock:
        if time.time() - _miss.get(key, 0) < 86400:
            return None
    budget = llm._float("RUTI_DAILY_BUDGET_USD", 0.0)
    if budget > 0 and llm.usage.cost_today() >= budget:
        return None
    if not limiter.hit(f"lookup:{user.id}", env_int("RUTI_LOOKUP_PER_DAY", 15), 86400):
        return None
    started = time.monotonic()
    ans = _ask_web(" ".join(x for x in (brand, name) if x))
    names = [str(n).strip()[:120] for n in (ans.get("ingredients") or []) if str(n).strip()][:120] if ans.get("found") else []
    url = str(ans.get("source_url") or "").strip()[:500]
    checked = verify(names, fetch_page_text(url)) if names and url and not _blocked(url) else []
    if not checked:
        with _miss_lock:
            _miss[key] = time.time()
        log.info("lookup miss user=%s found=%s n=%d url_host=%s ms=%d", user.id, bool(ans.get("found")), len(names),
                 urlparse(url).hostname if url else "", (time.monotonic() - started) * 1000)
        return None
    from .scan import normalize
    list_hash = hashlib.sha256("|".join(normalize(n) for n in checked).encode()).hexdigest()
    row = db.scalar(select(ProductIngredientList).where(ProductIngredientList.name_key == key, ProductIngredientList.list_hash == list_hash))
    if not row:
        row = ProductIngredientList(brand=brand, name=name or str(ans.get("product") or "")[:200], name_key=key,
                                    ingredients=json.dumps(checked, ensure_ascii=False), list_hash=list_hash,
                                    created_by=None, first_finder=False, source_url=url)
        db.add(row)
        db.commit()
    log.info("lookup ok user=%s n=%d host=%s ms=%d", user.id, len(checked), urlparse(url).hostname, (time.monotonic() - started) * 1000)
    return row
