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
import os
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
    return bool(infos) and all(_public_ip(info[4][0]) for info in infos)


def _public_ip(addr: str) -> bool:
    """인터넷에 공개된 주소만 (내부망·사내망 공유 주소 100.64.x·클라우드 메타데이터 169.254.x 등은 막는다)."""
    try:
        ip = ipaddress.ip_address(addr.split("%")[0])
    except ValueError:
        return False
    if getattr(ip, "ipv4_mapped", None):
        ip = ip.ipv4_mapped
    return ip.is_global and not (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved
                                 or ip.is_multicast or ip.is_unspecified)


def _peer_ok(resp: httpx.Response) -> bool:
    """실제로 연결된 서버 주소를 한 번 더 확인 (확인한 뒤 DNS 답을 바꿔 내부망으로 보내는 수법 방지).
    개발 환경처럼 프록시를 거치면 연결 상대가 프록시라 확인을 건너뛴다."""
    if any(os.environ.get(k) for k in ("HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy")):
        return True
    stream = resp.extensions.get("network_stream")
    peer = stream.get_extra_info("server_addr") if stream is not None else None
    return bool(peer) and _public_ip(str(peer[0]))


def safe_get(url: str, max_bytes: int = MAX_PAGE_BYTES) -> tuple[bytes, str, str] | None:
    """https 공개 주소만, 리다이렉트도 매번 다시 확인하며 연다. 반환 (내용, 최종 주소, 형식) 또는 None."""
    for _ in range(4):
        u = urlparse(url)
        if u.scheme != "https" or not u.hostname or u.port not in (None, 443) or _blocked(url) or not _public_host(u.hostname):
            return None
        try:
            with httpx.stream("GET", url, timeout=12, follow_redirects=False,
                              headers={"User-Agent": "Mozilla/5.0 (RUTI ingredient check)"}) as resp:
                if not _peer_ok(resp):
                    return None
                if resp.status_code in (301, 302, 303, 307, 308) and resp.headers.get("location"):
                    url = urljoin(url, resp.headers["location"])
                    continue
                if resp.status_code != 200:
                    return None
                chunks, size = [], 0
                for chunk in resp.iter_bytes():
                    chunks.append(chunk)
                    size += len(chunk)
                    if size > max_bytes:
                        return None if max_bytes != MAX_PAGE_BYTES else (b"".join(chunks), url, resp.headers.get("content-type", ""))
                return b"".join(chunks), url, resp.headers.get("content-type", "")
        except httpx.HTTPError:
            return None
    return None


def fetch_page(url: str) -> tuple[str, str, str]:
    """반환 (비교용 글자, 원본 HTML, 최종 주소). 실패하면 빈 값."""
    got = safe_get(url)
    if not got:
        return "", "", ""
    body, final, _ctype = got
    raw = body.decode("utf-8", errors="ignore")
    raw = raw.replace("\\u003c", "<").replace("\\u003e", ">").replace("\\/", "/").replace("\\n", " ")
    text = re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>", " ", raw, flags=re.S))
    return _norm(text), raw, final


def fetch_page_text(url: str) -> str:
    return fetch_page(url)[0]


# ---------- 국내 공식몰: 전성분이 상세 사진(상품정보 표) 안에 있는 경우 ----------
_UI_IMG = re.compile(r"(?i)review|/board/|profile|echosting\.cafe24|img\.cafe24\.com|/_dj/|icon|ico_|btn|logo|banner|bn_|gnb|sns|arrow|loading|/small/|/tiny/|/thumb")
IMG_SCHEMA = {"name": "label_list", "strict": True, "schema": {"type": "object", "additionalProperties": False,
              "required": ["found", "ingredients"], "properties": {"found": {"type": "boolean"},
              "ingredients": {"type": "array", "items": {"type": "string"}}}}}
IMG_PROMPT = ("이미지들은 한 화장품 공식몰 상세페이지를 아래에서부터 잘라낸 조각이에요. '전성분' 또는 '화장품법에 따라 기재해야 하는 모든 성분' "
              "항목이 보이면 그 목록을 적힌 그대로, 순서대로 쉼표 단위로 나눠 ingredients에 넣고 found=true. 다른 제품·세트 구성품 목록은 넣지 마세요. "
              "목록이 없거나 글자가 잘려 확실하지 않으면 found=false, ingredients=[]. 추측 금지.")


def detail_images(raw_html: str, page_url: str) -> list[str]:
    """상세 사진 후보 (아이콘·버튼·작은 사진 제외). 상품정보 표는 보통 맨 아래 사진에 있어서 뒤에서부터."""
    urls = re.findall(r'(?:ec-data-src|data-src|src)="([^"]+\.(?:jpe?g|png|webp)(?:\?[^"]*)?)"', raw_html, flags=re.I)
    out = []
    for u in urls:
        full = urljoin(page_url, "https:" + u if u.startswith("//") else u)
        if not _UI_IMG.search(full) and full not in out:
            out.append(full)
    return list(reversed(out))[:8]


def _tiles(data: bytes) -> list[bytes]:
    """긴 상세 사진을 아래에서부터 세로 조각으로 (글자가 읽히는 크기로)."""
    from io import BytesIO
    from PIL import Image
    try:
        im = Image.open(BytesIO(data))
        im.draft("RGB", (2000, 40000))
        im = im.convert("RGB")
    except Exception:  # noqa: BLE001 (깨진 사진·지원 안 하는 형식)
        return []
    w, h = im.size
    if w < 500 or h < 1200:  # 상세 사진이 아님
        return []
    if w > 1000:
        im, h = im.resize((1000, int(h * 1000 / w))), int(h * 1000 / w)
        w = 1000
    step, out, bottom = int(w * 1.5), [], h
    while bottom > 0 and len(out) < 6:
        top = max(0, bottom - step)
        buf = BytesIO()
        im.crop((0, top, w, bottom)).save(buf, "JPEG", quality=82)
        out.append(buf.getvalue())
        bottom = top + int(step * 0.1) if top > 0 else 0  # 조금씩 겹쳐서 줄이 잘리지 않게
    return out


def read_from_detail_images(db: Session, raw_html: str, page_url: str) -> list[str]:
    """상세 사진 조각을 AI가 읽고, 성분 사전과 대부분 맞을 때만 받아들인다 (사진 속 글자라 페이지 글자 비교를 못 하므로)."""
    import base64
    budget_imgs = 0
    for img_url in detail_images(raw_html, page_url):
        got = safe_get(img_url, max_bytes=12_000_000)
        if not got:
            continue
        tiles = _tiles(got[0])
        if not tiles:
            continue
        budget_imgs += 1
        for i in range(0, len(tiles), 3):  # 한 번에 3조각씩
            content = [{"type": "text", "text": "전성분 목록을 찾아 옮겨 주세요."}] + [
                {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(t).decode(), "detail": "high"}}
                for t in tiles[i:i + 3]]
            try:
                res = llm.chat([{"role": "system", "content": IMG_PROMPT}, {"role": "user", "content": content}],
                               purpose="lookup", schema=IMG_SCHEMA, max_tokens=1500, vision=True, timeout=60)
                ans = json.loads(res.content)
            except (llm.LLMError, ValueError, TypeError):
                return []
            names = []
            for n in (ans.get("ingredients") or []) if ans.get("found") else []:
                joined = re.sub(r"(\d)\s*[,，]\s*(\d)", r"\1§\2", str(n))  # 1,2-헥산다이올은 한 성분
                names += [x.strip().replace("§", ",") for x in re.split(r"[,，]", joined) if x.strip()]
            merged = []
            for n in names:  # ["1", "2-헥산다이올"]처럼 나뉘어 온 것도 합친다
                if merged and re.fullmatch(r"\d+", merged[-1]) and re.match(r"\d+-", n):
                    merged[-1] += "," + n
                else:
                    merged.append(n)
            names = [n[:120] for n in merged][:120]
            if len(names) >= 8:
                if dictionary_ok(db, names):
                    return names
                log.info("lookup image list rejected n=%d", len(names))
                return []
        if budget_imgs >= 3:
            break
    return []


def _norm(text: str) -> str:
    import html
    return re.sub(r"\s+", " ", html.unescape(text)).lower()


LABEL = re.compile(r"(?i)(?<!inactive )(?<!active )(전성분|모든\s*성분|full\s+ingredients?(?:\s+list)?|ingredients?\s+list|ingredients)\s*[:：×]?\s*")


def text_list_candidates(text: str) -> list[list[str]]:
    """페이지 글자에서 '전성분/Ingredients' 뒤에 쉼표로 이어진 목록 후보들 (AI가 아니라 페이지에 적힌 그대로)."""
    t = re.sub(r"(\d),\s?(\d)", r"\1§\2", text)  # 1,2-헥산다이올의 쉼표는 나누지 않음
    out = []
    for m in LABEL.finditer(t):
        # 라벨 바로 뒤에 설명 문장이 끼어 있는 경우가 있어 조금 떨어진 곳까지 찾는다
        run = re.search(r"((?:[^,;|<>\n]{1,80},\s*){7,}[^,;|<>.\n]{1,80})", t[m.end():m.end() + 3000])
        if not run:
            continue
        items = []
        for x in run.group(1).split(","):
            x = re.split(r"\s(?:How to|HOW TO|사용\s?방법|사용법|주의\s?사항|Directions|Caution)", x.replace("§", ","))[0].strip(" .")
            if not x or len(x) > 70 or len(x.split()) > 7 or re.search(r'["{}:=]', x):
                break
            items.append(x)
        if len(items) >= 8 and items[:120] not in out:
            out.append(items[:120])
        if len(out) >= 6:
            break
    return out


def extract_text_list(text: str) -> list[str]:
    c = text_list_candidates(text)
    return c[0] if c else []


def dictionary_ok(db: Session, names: list[str], ratio: float = 0.7) -> bool:
    """성분 사전(식약처)과 대부분 맞아야 진짜 전성분으로 본다 (엉뚱한 쉼표 목록·잘못 읽은 글자를 걸러냄)."""
    from .scan import analyze
    if len(names) < MIN_ITEMS:
        return False
    s = analyze(db, names, [])["summary"]
    return s["matched"] / max(1, s["total"]) >= ratio


def verify(names: list[str], page_text: str) -> list[str]:
    """(예전 방식 호환) 목록의 성분이 페이지에 실제로 적혀 있는지."""
    if not page_text or len(names) < MIN_ITEMS:
        return []
    found = [n for n in names if _norm(n).strip() and _norm(n).strip() in page_text]
    if len(found) < MIN_ITEMS or len(found) / len(names) < MATCH_RATIO:
        return []
    return found


PROMPT = """화장품 '{q}'의 브랜드 공식 '상품 상세 페이지' 주소를 웹에서 찾아 주세요.
- 국내 공식몰과 해외 공식몰(영문)이 둘 다 있으면 둘 다 주세요. 해외 공식몰은 영어 제품명으로 찾아보세요 (예: brand.com, brand.us).
- 그 제품 하나의 상세 페이지만 (메인·목록·검색·세트 페이지 말고). 용량만 다른 같은 제품은 괜찮아요.
- 화해, 글로우픽, 올리브영, 쿠팡, 네이버 쇼핑, 블로그, 카페, 리뷰·성분 분석 사이트는 넣지 마세요.
- 확실하지 않으면 빈 배열. 주소를 지어내지 마세요.
JSON만 답하세요: {{"urls": ["https://..."]}}"""


# 공식 사이트를 확인한 브랜드: 이 브랜드는 그 사이트 안에서만 찾는다 (엉뚱한 쇼핑몰·지어낸 주소를 막음)
BRAND_DOMAINS = [
    (("라운드랩", "round lab", "roundlab"), ["roundlab.co.kr", "roundlab.com"]),
    (("토리든", "torriden"), ["torriden.com", "torriden.us"]),
    (("스킨푸드", "skinfood", "skin food"), ["theskinfood.com"]),
    (("에스트라", "aestura"), ["aestura.com"]),
    (("닥터지", "dr.g", "dr. g", "dr-g"), ["dr-g.co.kr", "dr-g.com"]),
    (("코스알엑스", "cosrx"), ["cosrx.co.kr", "cosrx.com"]),
    (("조선미녀", "beauty of joseon"), ["beautyofjoseon.com"]),
    (("아누아", "anua"), ["anua.kr", "anua.us"]),
    (("스킨1004", "skin1004"), ["skin1004.com"]),
    (("엑시스와이", "axis-y"), ["axis-y.com"]),
    (("마녀공장", "manyo", "ma:nyo"), ["manyo.co.kr", "manyo.us"]),
    (("메디큐브", "medicube"), ["medicube.co.kr", "medicube.us"]),
    (("라네즈", "laneige"), ["laneige.com", "us.laneige.com"]),
    (("이니스프리", "innisfree"), ["innisfree.com", "us.innisfree.com"]),
    (("믹순", "mixsoon"), ["mixsoon.co.kr", "mixsoon.us"]),
    (("하루하루원더", "haruharu"), ["haruharuwonder.com"]),
]


def brand_domains(text: str) -> list[str]:
    low = (text or "").lower()
    for names, domains in BRAND_DOMAINS:
        if any(n in low for n in names):
            return domains
    return []


def _ask_web(query: str) -> dict:
    """OpenAI 웹 검색으로 공식 상품 페이지 주소만 받는다 (성분 목록은 AI가 아니라 페이지에서 직접 읽음)."""
    key = env("OPENAI_API_KEY")
    # 주소 찾기는 검색 범위를 공식 사이트로 좁힐 수 있는 모델로 (가벼운 추론)
    model = env("RUTI_LOOKUP_MODEL", "gpt-5.4-mini")
    tool = {"type": "web_search"}
    domains = brand_domains(query)
    if domains:
        tool["filters"] = {"allowed_domains": domains}
    body = {"model": model, "tools": [tool], "tool_choice": "required", "max_output_tokens": 2000,
            "reasoning": {"effort": "low"}, "input": PROMPT.format(q=query)}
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
        p_in, p_out = llm._float("RUTI_LOOKUP_PRICE_INPUT_PER_M", 0.75), llm._float("RUTI_LOOKUP_PRICE_OUTPUT_PER_M", 4.50)  # 추정치
        cost = (u.get("input_tokens", 0) * p_in + u.get("output_tokens", 0) * p_out) / 1e6 + llm._float("RUTI_LOOKUP_SEARCH_USD", 0.025)
        llm.usage.record("primary", model, "lookup", prompt=u.get("input_tokens", 0), completion=u.get("output_tokens", 0), cost=cost)
        text = "".join(c.get("text", "") for o in data.get("output", []) if o.get("type") == "message" for c in o.get("content", []))
        fixed = llm.extract_json(text)
        return json.loads(fixed) if fixed else {}
    except (ValueError, TypeError, AttributeError):
        return {}


def list_from_page(db: Session, url: str, images: bool) -> list[str]:
    """공식 페이지 하나에서 전성분을 꺼낸다: 글자로 적혀 있으면 그대로, 아니면 상세 사진 속 표를 읽는다."""
    got = safe_get(url)
    if not got:
        return []
    body, final, _ctype = got
    raw = body.decode("utf-8", errors="ignore").replace("\\u003c", "<").replace("\\u003e", ">").replace("\\/", "/").replace("\\n", " ")
    import html as _html
    text = re.sub(r"[ \t\r\f\v]+", " ", _html.unescape(re.sub(r"<[^>]+>", "\n", re.sub(r"<script.*?</script>|<style.*?</style>", " ", raw, flags=re.S))))
    # Shopify 등은 성분이 스크립트 속 JSON에만 있는 경우가 있어 한 번 더 본다
    for names in text_list_candidates(text) + text_list_candidates(re.sub(r"<[^>]+>", " ", _html.unescape(raw)).replace("\\n", " ")):
        if dictionary_ok(db, names):
            return names
    if images and env("RUTI_LOOKUP_IMAGES", "1") != "0":
        return read_from_detail_images(db, raw, final)
    return []


def find_online(db: Session, user: User, brand: str, name: str) -> ProductIngredientList | None:
    """이름으로 공식 페이지를 찾아 전성분을 읽어 와 저장. 못 찾거나 쓸 수 없으면 None (사용자는 뒷면 찍기로 넘어감)."""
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
    urls = [str(u).strip()[:500] for u in (ans.get("urls") or []) if str(u).startswith("https://") and not _blocked(str(u))][:3]
    checked, url, image_tries = [], "", 0
    for u in urls:
        # 사진 읽기는 비용이 들어서 주소 하나에서만
        checked = list_from_page(db, u, images=image_tries == 0)
        image_tries += 1
        if checked:
            url = u
            break
    if not checked:
        with _miss_lock:
            _miss[key] = time.time()
        log.info("lookup miss user=%s urls=%d hosts=%s ms=%d", user.id, len(urls), [urlparse(u).hostname for u in urls],
                 (time.monotonic() - started) * 1000)
        return None
    from .scan import normalize
    list_hash = hashlib.sha256("|".join(normalize(n) for n in checked).encode()).hexdigest()
    row = db.scalar(select(ProductIngredientList).where(ProductIngredientList.name_key == key, ProductIngredientList.list_hash == list_hash))
    if not row:
        row = ProductIngredientList(brand=brand, name=name, name_key=key,
                                    ingredients=json.dumps(checked, ensure_ascii=False), list_hash=list_hash,
                                    created_by=None, first_finder=False, source_url=url)
        db.add(row)
        db.commit()
    log.info("lookup ok user=%s n=%d host=%s ms=%d", user.id, len(checked), urlparse(url).hostname, (time.monotonic() - started) * 1000)
    return row
