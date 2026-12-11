"""관리자 대시보드: RUTI의 '속'을 한 번에 보는 숫자 (정확도·AI 비용·활동·사용자 흐름).

- 날짜는 한국 시간 기준. 활동 = 상담·분석·루틴 체크·피부 기록 중 하나라도 한 날.
- 사용자 흐름은 최근 30일 가입자(관리자 제외)만 센다.
"""
from collections import defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import llm
from .config import env
from .db import get_db, utcnow
from .models import ChatMessage, LlmUsage, Memory, RoutineCheck, ScanResult, SkinLog, User
from .security import require_admin

router = APIRouter(prefix="/admin", tags=["관리자 대시보드"])
KST = timedelta(hours=9)
ACTIVITY = (ChatMessage, ScanResult, RoutineCheck, SkinLog)


def kst_day(dt: datetime) -> date:
    return (dt + KST).date()


@router.get("/overview")
def overview(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    now = utcnow()
    today = kst_day(now)
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    since = now - timedelta(days=8)

    # 1) 최근 7일 하루 활동한 사람 수
    admins = set(db.scalars(select(User.id).where(User.is_admin.is_(True))).all())
    active: dict[date, set[int]] = defaultdict(set)
    for model in ACTIVITY:
        for uid, at in db.execute(select(model.user_id, model.created_at).where(model.created_at >= since)).all():
            if uid not in admins:
                active[kst_day(at)].add(uid)
    daily_active = [{"day": d.isoformat(), "users": len(active.get(d, ()))} for d in days]

    # 2) AI 비용: 오늘(예산 대비)·최근 7일, 활동한 사람 1명당 하루 비용 → 200명일 때 예상
    cost_rows = dict(db.execute(select(LlmUsage.day, func.sum(LlmUsage.cost_usd))
                                .where(LlmUsage.day >= days[0].isoformat(), LlmUsage.purpose != "eval").group_by(LlmUsage.day)).all())
    daily_cost = [{"day": d.isoformat(), "usd": round(float(cost_rows.get(d.isoformat()) or 0), 4)} for d in days]
    week_cost = sum(x["usd"] for x in daily_cost)
    person_days = sum(x["users"] for x in daily_active)
    per_user_day = week_cost / person_days if person_days and week_cost > 0 else None  # 비용 기록이 없으면 추정하지 않음
    budget = float(env("RUTI_DAILY_BUDGET_USD", "0") or 0)

    # 3) 사용자 흐름 (최근 30일 가입자): 가입 → 피부 정보 → 첫 분석 → 다음 날 이후 다시 옴
    cohort = dict(db.execute(select(User.id, User.created_at)
                             .where(User.created_at >= now - timedelta(days=30), User.is_admin.is_(False))).all())
    ids = list(cohort)
    with_skin = set(db.scalars(select(Memory.user_id).where(Memory.user_id.in_(ids)).distinct()).all()) if ids else set()
    with_scan = set(db.scalars(select(ScanResult.user_id).where(ScanResult.user_id.in_(ids)).distinct()).all()) if ids else set()
    returned: set[int] = set()
    if ids:
        for model in ACTIVITY:
            for uid, at in db.execute(select(model.user_id, model.created_at).where(model.user_id.in_(ids))).all():
                if kst_day(at) > kst_day(cohort[uid]):
                    returned.add(uid)
    funnel = [{"step": "가입", "users": len(ids)}, {"step": "피부 정보 입력", "users": len(with_skin)},
              {"step": "첫 분석", "users": len(with_scan)}, {"step": "다음 날 이후 다시 옴", "users": len(returned)}]

    # 4) 사진 분석 정확도 (최근 30일, 사용자가 누른 답)
    rated = db.execute(select(ScanResult.feedback, func.count()).where(
        ScanResult.source == "image", ScanResult.created_at >= now - timedelta(days=30),
        ScanResult.feedback.in_(("ok", "wrong"))).group_by(ScanResult.feedback)).all()
    fb = dict(rated)
    n_rated = fb.get("ok", 0) + fb.get("wrong", 0)

    return {
        "today": today.isoformat(),
        "daily_active": daily_active,
        "ai": {"today_usd": round(llm.usage.cost_today(), 4), "budget_usd": budget, "daily": daily_cost,
               "week_usd": round(week_cost, 4),
               "per_user_day_usd": round(per_user_day, 4) if per_user_day is not None else None,
               "for_200_users_usd": round(per_user_day * 200, 2) if per_user_day is not None else None},
        "funnel": funnel,
        "scan_accuracy": {"rated": n_rated, "ok": fb.get("ok", 0),
                          "percent": round(fb.get("ok", 0) / n_rated * 100, 1) if n_rated else None, "target": 95},
        "users": {"total": db.scalar(select(func.count()).select_from(User).where(User.is_admin.is_(False))) or 0},
    }
