"""셀카 → AI 만화 아바타 (선택 기능, 별도 동의).

- 원본 사진은 메모리에서만 쓰고 저장하지 않는다. 변환 직후 버린다.
- 결과 그림(작은 WebP/PNG)만 users.avatar_image 에 저장. 탈퇴하면 사용자 행과 함께 지워진다.
- 비용이 드는 기능이라 사람마다 30일 횟수 제한(무료/Plus) + 하루 전체 AI 예산을 함께 지킨다.
"""
from __future__ import annotations

import base64
import logging
from datetime import timedelta

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import env, env_int
from .db import get_db, utcnow
from .llm import _float, providers, usage
from .models import AvatarMake, Consent, User
from .plans import is_plus
from .scan import ScanError, decode_image
from .security import current_user

log = logging.getLogger("ruti")
router = APIRouter(prefix="/routine/avatar", tags=["routine"])

CONSENT_KIND = "face_ai"
CONSENT_VERSION = "2026-11-30"
MAX_RESULT_BYTES = 600_000

PROMPT = (
    "Turn the person in this photo into a cute, friendly 2D cartoon avatar in a soft Korean webtoon style. "
    "Keep their recognizable features: face shape, hairstyle, hair color, skin tone, glasses or accessories if any. "
    "Head and shoulders only, facing the camera, face centered and filling the middle of the image, gentle smile, "
    "clean even skin with no blemishes, flat soft pastel solid background, no text, no logo, no frame. "
    "If there is no clear human face, draw a cute generic cartoon face instead."
)


def monthly_limit(user: User) -> int:
    if user.is_admin:
        return 0  # 0 = 제한 없음
    return env_int("RUTI_PLUS_AVATAR_PER_30D", 5) if is_plus(user) else env_int("RUTI_FREE_AVATAR_PER_30D", 1)


def used_30d(db: Session, user: User) -> int:
    since = utcnow() - timedelta(days=30)
    return db.scalar(select(func.count()).select_from(AvatarMake).where(AvatarMake.user_id == user.id, AvatarMake.created_at >= since)) or 0


def quota(db: Session, user: User) -> dict:
    lim = monthly_limit(user)
    used = used_30d(db, user)
    return {"limit": lim, "used": used, "left": None if lim == 0 else max(0, lim - used), "plus": is_plus(user)}


class CartoonIn(BaseModel):
    image: str = Field(min_length=10, max_length=9_000_000, description="셀카 base64 또는 data URL (JPG/PNG/WEBP)")
    agree: bool = Field(description="얼굴 사진을 OpenAI(미국)로 보내 그림으로 바꾸는 데 동의")


def _cost(u: dict) -> float:
    """gpt-image 계열 토큰 가격(1M당, 달러). 환경변수로 바꿀 수 있다."""
    text_in = _float("OPENAI_IMAGE_PRICE_TEXT_IN_PER_M", 5.0)
    img_in = _float("OPENAI_IMAGE_PRICE_IMAGE_IN_PER_M", 10.0)
    out = _float("OPENAI_IMAGE_PRICE_OUTPUT_PER_M", 40.0)
    d = u.get("input_tokens_details") or {}
    ti, ii = int(d.get("text_tokens") or 0), int(d.get("image_tokens") or 0)
    if not (ti or ii):
        ii = int(u.get("input_tokens") or 0)
    return (ti * text_in + ii * img_in + int(u.get("output_tokens") or 0) * out) / 1_000_000


def make_cartoon(raw: bytes, mime: str) -> tuple[bytes, str]:
    provs = [p for p in providers() if p.name == "primary"]
    if not provs:
        raise HTTPException(503, "지금은 AI 그림 만들기를 쓸 수 없어요.")
    budget = _float("RUTI_DAILY_BUDGET_USD", 0.0)
    if budget > 0 and usage.cost_today() >= budget:
        raise HTTPException(503, "오늘 AI 사용량이 많아서 그림 만들기를 잠시 쉬어요. 내일 다시 해 주세요.")
    p = provs[0]
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[mime]
    # 기본 모델을 못 쓰거나 모델이 없어졌으면 다음 모델로
    models = list(dict.fromkeys([env("OPENAI_IMAGE_MODEL", "gpt-image-2"), "gpt-image-2", "gpt-image-1-mini", "gpt-image-1"]))
    resp, model = None, models[0]
    for model in models:
        data = {"model": model, "prompt": PROMPT, "size": "1024x1024", "quality": env("OPENAI_IMAGE_QUALITY", "medium"),
                "output_format": "webp", "output_compression": "80", "n": "1"}
        try:
            resp = httpx.post(f"{p.base_url}/images/edits", data=data, files={"image": (f"selfie.{ext}", raw, mime)},
                              headers={"Authorization": f"Bearer {p.api_key}"}, timeout=120)
        except httpx.HTTPError:
            usage.record(p.name, model, "avatar", error=True)
            raise HTTPException(502, "그림을 만들지 못했어요. 잠시 후 다시 해 주세요.") from None
        text = (getattr(resp, "text", "") or "")[:400]
        if resp.status_code < 400:
            break
        usage.record(p.name, model, "avatar", error=True)
        log.warning("avatar cartoon failed model=%s status=%s body=%s", model, resp.status_code, " ".join(text.split()))
        no_model = resp.status_code in (400, 403, 404) and ("does not exist" in text or "verif" in text or "model" in text and "access" in text)
        if not no_model:
            break
    else:
        raise HTTPException(503, "AI 그림 만들기는 준비 중이에요. 조금만 기다려 주세요. (닮은 아바타 자동 맞추기는 지금 쓸 수 있어요)")
    if resp.status_code >= 400:
        if resp.status_code == 400 and ("safety" in text or "moderation" in text):
            raise HTTPException(422, "이 사진으로는 그림을 만들 수 없어요. 얼굴이 잘 보이는 다른 셀카로 해 주세요.")
        raise HTTPException(502, "그림을 만들지 못했어요. 잠시 후 다시 해 주세요.")
    try:
        body = resp.json()
        out = base64.b64decode(body["data"][0]["b64_json"])
    except (ValueError, KeyError, IndexError, TypeError):
        usage.record(p.name, model, "avatar", error=True)
        raise HTTPException(502, "그림을 만들지 못했어요. 잠시 후 다시 해 주세요.") from None
    u = body.get("usage") or {}
    usage.record(p.name, model, "avatar", prompt=int(u.get("input_tokens") or 0), completion=int(u.get("output_tokens") or 0), cost=_cost(u))
    out_mime = "image/webp" if out[:4] == b"RIFF" and out[8:12] == b"WEBP" else "image/png" if out[:4] == b"\x89PNG" else "image/jpeg"
    return out, out_mime


@router.get("/cartoon")
def cartoon_info(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {"quota": quota(db, user), "has_image": bool(user.avatar_image)}


@router.post("/cartoon")
def cartoon(payload: CartoonIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not payload.agree:
        raise HTTPException(400, "얼굴 사진을 AI로 보내는 데 동의해야 만들 수 있어요.")
    q = quota(db, user)
    if q["left"] == 0:
        more = "" if q["plus"] else " RUTI Plus는 30일에 더 많이 만들 수 있어요."
        raise HTTPException(429, f"AI 그림은 30일에 {q['limit']}번까지 만들 수 있어요.{more}")
    try:
        raw, mime = decode_image(payload.image)
    except ScanError as e:
        raise HTTPException(e.status, e.message) from None
    db.add(Consent(user_id=user.id, kind=CONSENT_KIND, agreed=True, version=CONSENT_VERSION))
    db.commit()
    out, out_mime = make_cartoon(raw, mime)
    del raw  # 원본 사진은 여기서 끝. 어디에도 저장하지 않는다
    if len(out) > MAX_RESULT_BYTES:
        raise HTTPException(502, "그림이 너무 커서 저장하지 못했어요. 다시 해 주세요.")
    user.avatar_image = f"data:{out_mime};base64,{base64.b64encode(out).decode()}"
    db.add(AvatarMake(user_id=user.id))
    db.commit()
    log.info("avatar cartoon ok user=%s bytes=%d", user.id, len(out))
    return {"image": user.avatar_image, "quota": quota(db, user)}


@router.delete("/cartoon")
def delete_cartoon(user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.avatar_image = ""
    db.commit()
    return {"ok": True}
