import base64

import httpx

from app import avatar_ai
from tests.conftest import signup

# 1x1 PNG (얼굴은 아니지만 형식 검사용)
PNG = base64.b64encode(bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")).decode()
WEBP_OUT = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 24


class _Resp:
    status_code = 200
    text = ""

    def json(self):
        return {"data": [{"b64_json": base64.b64encode(WEBP_OUT).decode()}],
                "usage": {"input_tokens": 300, "output_tokens": 1056, "input_tokens_details": {"text_tokens": 100, "image_tokens": 200}}}


def test_cartoon_needs_consent_limits_and_keeps_no_photo(client, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    sent = {}

    def fake_post(url, **kw):
        sent["url"], sent["files"] = url, kw.get("files")
        return _Resp()
    monkeypatch.setattr(httpx, "post", fake_post)
    h = signup(client, "cartoon1")
    assert client.post("/routine/avatar/cartoon", headers=h, json={"image": PNG, "agree": False}).status_code == 400
    r = client.post("/routine/avatar/cartoon", headers=h, json={"image": PNG, "agree": True})
    assert r.status_code == 200, r.text
    assert sent["url"].endswith("/images/edits") and sent["files"]["image"][2] == "image/png"
    assert r.json()["image"].startswith("data:image/webp;base64,")
    av = client.get("/routine/avatar", headers=h).json()
    assert av["image"] == r.json()["image"]
    # 무료는 30일에 1번
    r2 = client.post("/routine/avatar/cartoon", headers=h, json={"image": PNG, "agree": True})
    assert r2.status_code == 429
    # 그림을 지우면 photo 스타일은 기본 그림으로 돌아간다
    client.put("/routine/avatar/look", headers=h, json={"kind": "photo", "bg": "mint", "o": {}})
    assert client.get("/routine/avatar", headers=h).json()["look"]["kind"] == "photo"
    client.delete("/routine/avatar/cartoon", headers=h)
    assert client.get("/routine/avatar", headers=h).json()["look"]["kind"] == "ruti"


def test_cartoon_cost_estimate():
    c = avatar_ai._cost({"input_tokens": 300, "output_tokens": 1056, "input_tokens_details": {"text_tokens": 100, "image_tokens": 200}})
    assert 0.04 < c < 0.05


def test_cartoon_model_not_available_message(client, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    tried = []

    class Bad:
        status_code = 400
        text = '{"error": {"message": "The model \'gpt-image-1\' does not exist.", "param": "model"}}'

    def fake_post(url, **kw):
        tried.append(kw["data"]["model"])
        return Bad()
    monkeypatch.setattr(httpx, "post", fake_post)
    h = signup(client, "cartoon2")
    r = client.post("/routine/avatar/cartoon", headers=h, json={"image": PNG, "agree": True})
    assert r.status_code == 503 and "준비 중" in r.json()["detail"]
    assert tried == ["gpt-image-2", "gpt-image-1-mini", "gpt-image-1"]
    # 실패는 횟수로 세지 않는다
    assert client.get("/routine/avatar/cartoon", headers=h).json()["quota"]["used"] == 0
