"""관리자: 회원 목록(아이디 A→Z)과 접속자 수.

접속자 수는 로그인한 사용자가 마지막으로 RUTI를 쓴 시각(users.last_seen_at, 1분 단위)으로 센다.
"""
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from .db import get_db, utcnow
from .models import AuthSession, ScanResult, User
from .plans import is_plus, today_start_utc
from .security import hash_password, require_admin

router = APIRouter(prefix="/admin", tags=["관리자 회원"])
ONLINE_MINUTES = 5


@router.get("/stats/visitors")
def visitors(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    now, today_start = utcnow(), today_start_utc()
    count = lambda *where: db.scalar(select(func.count()).select_from(User).where(*where)) or 0  # noqa: E731
    return {
        "online_now": count(User.last_seen_at >= now - timedelta(minutes=ONLINE_MINUTES)),
        "today": count(User.last_seen_at >= today_start),
        "week": count(User.last_seen_at >= now - timedelta(days=7)),
        "total_users": count(),
        "new_today": count(User.created_at >= today_start),
        "online_minutes": ONLINE_MINUTES,
    }


@router.get("/users")
def list_users(q: str = "", limit: int = 200, _admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    stmt = select(User).order_by(func.lower(User.username)).limit(max(1, min(limit, 500)))
    q = q.strip()
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(User.username.ilike(like), User.nickname.ilike(like), User.name.ilike(like)))
    users = db.scalars(stmt).all()
    scans = dict(db.execute(select(ScanResult.user_id, func.count()).where(ScanResult.user_id.in_([u.id for u in users]))
                            .group_by(ScanResult.user_id)).all()) if users else {}
    online_since = utcnow() - timedelta(minutes=ONLINE_MINUTES)
    return {"users": [{
        "username": u.username, "name": u.name, "nickname": u.nickname, "is_admin": u.is_admin,
        "plan": "plus" if is_plus(u) else "free", "created_at": u.created_at.isoformat(),
        "last_seen_at": u.last_seen_at.isoformat() if u.last_seen_at else None,
        "online": bool(u.last_seen_at and u.last_seen_at >= online_since), "scans": scans.get(u.id, 0),
    } for u in users]}


@router.post("/users/{username}/reset-password")
def reset_password(username: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """비밀번호를 잊은 회원(고객센터 문의)에게 임시 비밀번호를 만들어 준다. 그 회원의 모든 로그인은 끊는다.
    임시 비밀번호는 이 응답에서 한 번만 보이며 저장하지 않는다."""
    user = db.scalar(select(User).where(User.username == username.strip().lower()))
    if not user:
        raise HTTPException(404, "그런 아이디가 없어요.")
    if user.is_admin and user.id != admin.id:
        raise HTTPException(403, "다른 관리자의 비밀번호는 여기서 바꿀 수 없어요.")
    temp = "ruti-" + secrets.token_urlsafe(6)
    from .errors import record  # 관리자 작업 기록 (계정 탈취 시 흔적이 남게)
    record("admin", "/admin/users/reset-password", f"{admin.username} → {user.username} 비밀번호 재설정")
    user.password_hash = hash_password(temp)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.commit()
    return {"username": user.username, "temp_password": temp}


@router.get("/debug/client-ip")
def debug_client_ip(request: Request, _admin: User = Depends(require_admin)):
    """배포 환경에서 어떤 헤더에 진짜 접속 IP가 들어오는지 확인 (RUTI_CLIENT_IP_HEADER 설정용). 관리자 본인 요청의 값만 보여 준다."""
    from .security import client_ip
    names = ("x-forwarded-for", "cf-connecting-ip", "true-client-ip", "x-real-ip", "forwarded")
    return {"used_for_rate_limit": client_ip(request), "client_host": request.client.host if request.client else None,
            "headers": {n: request.headers.get(n) for n in names}}
