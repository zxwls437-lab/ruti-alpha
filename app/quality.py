"""관리자 '상담 품질 시험': data/eval_questions.json 질문을 실제 상담과 같은 방식으로 AI에 보내고 자동 검사한다.

- 운영 서버에 있는 AI 키로 돌기 때문에 질문 수만큼 AI 요금이 나간다 (하루 AI 예산에 함께 잡힘).
- 가짜 사용자(피부 정보는 질문에 적힌 것만)로 묻고, 상담 기록·사용자 데이터에는 아무것도 저장하지 않는다.
- 결과는 서버 메모리에만 둔다 (서버가 다시 켜지면 사라짐). 서버는 프로세스 1개로 돈다.
"""
import json
import logging
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from . import ai, retrieval
from .config import env
from .db import SessionLocal
from .models import User
from .security import require_admin

log = logging.getLogger("ruti")
router = APIRouter(prefix="/admin/quality", tags=["관리자 상담 품질"])
QUESTIONS = Path(__file__).resolve().parent.parent / "data" / "eval_questions.json"

_lock = threading.Lock()
job: dict = {"state": "idle", "done": 0, "total": 0, "rows": [], "started_at": None, "finished_at": None, "message": ""}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def ask(db, q: dict) -> tuple[ai.AIResult, bool, set[int]]:
    """실제 /conversation 과 같은 순서로 답을 만든다 (기록·리뷰·내 화장대는 없는 새 사용자 기준)."""
    message, memories = q["message"], q.get("memories", [])
    if ai.needs_safety_hold(message):
        return ai.AIResult(ai.SAFETY_ANSWER, "safety_rule"), True, set()
    products = retrieval.candidate_products(db, message, memories, int(env("RUTI_MAX_PRODUCTS_IN_PROMPT", "15")))
    ingredients = retrieval.ingredients_in_text(db, message + " " + " ".join(memories))
    named = retrieval.named_products_context(db, message)
    result = ai.generate_answer(message, memories, products, [], ingredients, [], "테스터", [], named, purpose="eval")
    allowed = {p["id"] for p in products} | {p["id"] for p in (named or []) if isinstance(p, dict) and "id" in p}
    return result, False, allowed


def _run(questions: list[dict]) -> None:
    from scripts.run_eval import check  # 검사 규칙은 명령줄 점검과 같은 것을 쓴다
    try:
        with SessionLocal() as db:
            for q in questions:
                result, held, allowed = ask(db, q)
                problems = check(q, result, held, allowed)
                job["rows"].append({"id": q["id"], "category": q.get("category", ""), "message": q["message"],
                                    "memories": q.get("memories", []), "answer": result.answer, "engine": result.engine,
                                    "chars": len(result.answer), "problems": problems})
                job["done"] += 1
                if result.engine in ("ai_quota_or_rate_limit", "ai_auth_error"):
                    job["message"] = "AI 키·크레딧·하루 예산 문제로 중간에 멈췄어요."
                    job["state"] = "stopped"
                    break
                time.sleep(0.5)
        if job["state"] == "running":
            job["state"] = "done"
    except Exception:  # noqa: BLE001  (관리자 화면에 실패를 보여주고 서버는 계속 돈다)
        log.exception("상담 품질 시험 실패")
        job["state"], job["message"] = "error", "시험 중 오류가 났어요. 오류 기록을 확인해 주세요."
    finally:
        job["finished_at"] = _now()


@router.post("/chat-eval", status_code=202)
def start_chat_eval(_admin: User = Depends(require_admin)):
    if not env("OPENAI_API_KEY"):
        raise HTTPException(400, "서버에 AI 키가 없어서 시험할 수 없어요.")
    with _lock:
        if job["state"] == "running":
            raise HTTPException(409, "이미 시험 중이에요.")
        questions = json.loads(QUESTIONS.read_text(encoding="utf-8"))
        job.update(state="running", done=0, total=len(questions), rows=[], started_at=_now(), finished_at=None, message="")
    threading.Thread(target=_run, args=(questions,), daemon=True).start()
    return status()


@router.get("/chat-eval")
def chat_eval(_admin: User = Depends(require_admin)):
    return status()


def status() -> dict:
    rows = list(job["rows"])
    passed = sum(1 for r in rows if not r["problems"])
    return {**{k: v for k, v in job.items() if k != "rows"}, "passed": passed, "rows": rows}
