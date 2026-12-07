

def test_recommend_only_one_and_skip_conflicts():
    from app import ai
    prods = [{"id": 1, "name": "향 크림", "brand": "", "category": "크림", "skin_types": [], "key_ingredients": "향료, 글리세린", "description": ""},
             {"id": 2, "name": "순한 크림", "brand": "", "category": "크림", "skin_types": [], "key_ingredients": "세라마이드, 글리세린", "description": ""}]
    assert ai.conflicts_with_memories(prods[0], ["향료에 민감해요"]) is True
    assert ai.conflicts_with_memories(prods[1], ["향료에 민감해요"]) is False
    assert ai.conflicts_with_memories(prods[0], []) is False


def test_audience_mismatch():
    from app import ai
    mat = {"name": "부담제로매터니티크림", "category": "기능성화장품"}
    baby = {"name": "순한 베이비 로션", "category": ""}
    men = {"name": "옴므 올인원", "category": ""}
    plain = {"name": "데일리 수분 크림", "category": ""}
    assert ai.audience_mismatch(mat, ["건성 피부"], "크림 추천해 줘") is True
    assert ai.audience_mismatch(mat, ["임신·수유 중이에요"], "크림 추천해 줘") is False
    assert ai.audience_mismatch(baby, [], "크림 추천") is True and ai.audience_mismatch(baby, [], "아기한테 쓸 로션") is False
    assert ai.audience_mismatch(men, [], "추천") is True and ai.audience_mismatch(men, [], "남편 선물로 추천") is False
    assert ai.audience_mismatch(plain, [], "추천") is False


def test_mentioned_products():
    from app import ai
    prods = [{"id": 1, "name": "나이아신화이트닝 로션(건성/모든피부용)"}, {"id": 2, "name": "오아닉오트밀딥모이스쳐크림"}, {"id": 3, "name": "기타 크림"}]
    text = "아침용 '나이아신화이트닝 로션'과 저녁용 오아닉 오트밀딥모이스쳐크림을 추천해요"
    assert ai.mentioned_products(text, prods) == [1, 2]
    assert ai.mentioned_products("나이아신화이트닝로션을 추천해요", prods) == [1]


def test_with_name():
    from app import ai
    assert ai.with_name("여드름 때문에 힘드셨죠.", "태현") == "태현님, 여드름 때문에 힘드셨죠."
    assert ai.with_name("태현님, 안녕하세요.", "태현") == "태현님, 안녕하세요."
    assert ai.with_name("안녕하세요.", "") == "안녕하세요."


def test_quick_reply():
    from app import ai
    assert ai.quick_kind("안녕") == "hello" and ai.quick_kind("안녕하세요!") == "hello" and ai.quick_kind("hi") == "hello"
    assert ai.quick_kind("너 소개해줘") == "intro" and ai.quick_kind("뭐 할 수 있어?") == "intro"
    assert ai.quick_kind("고마워요") == "thanks" and ai.quick_kind("잘자") == "bye"
    for q in ("하이알루론산 좋아?", "바이오 성분 괜찮아?", "안녕하세요 레티놀 처음 써도 되나요 너무 궁금해요", "트러블 났어"):
        assert ai.quick_kind(q) is None, q
    assert ai.quick_reply("소개해줘", "태현").startswith("태현님, 저는 피부 비서 RUTI예요")


def test_quick_reply_endpoint_no_ai(client, monkeypatch):
    from app import ai
    from tests.conftest import signup
    monkeypatch.setattr(ai, "generate_answer", lambda *a, **k: (_ for _ in ()).throw(AssertionError("AI 호출하면 안 됨")))
    r = client.post("/conversation", json={"message": "안녕"}, headers=signup(client, "quick1")).json()
    assert r["status"] == "OK" and "반가워요" in r["answer"]


def test_prompt_has_my_products_named_products_and_season():
    from app import ai
    msgs = ai.build_messages("독도 토너 어때요?", ["건성 피부"], [], [], my_products=[{"where": "내 화장대", "name": "레티놀 세럼"}],
                             named_products=[{"brand": "라운드랩", "name": "독도 토너", "ingredients": ["정제수", "판테놀"]}])
    data = msgs[1]["content"]
    assert "<my_products>" in data and "레티놀 세럼" in data and "<named_products>" in data and "<today>" in data


def test_internal_words_trigger_one_rewrite(monkeypatch):
    from app import ai, llm
    replies = iter(['{"answer": "그 제품은 목록에 없어요.", "product_ids": [], "urgent": false, "new_memories": []}',
                    '{"answer": "성분표를 찍어 주시면 바로 봐 드릴게요.", "product_ids": [], "urgent": false, "new_memories": []}'])
    monkeypatch.setattr(llm, "chat", lambda *a, **k: llm.LLMResult(next(replies), "test", "m"))
    r = ai.generate_answer("독도 토너 어때?", [], [], [])
    assert "목록" not in r.answer and "성분표" in r.answer


def test_named_and_my_products_context(client):
    from app import retrieval
    from app.db import SessionLocal
    from app.models import ProductIngredientList, User, VanityItem
    from tests.test_api import signup
    signup(client, "ctx1")
    with SessionLocal() as db:
        db.add(ProductIngredientList(brand="라운드랩", name="독도 토너", name_key="라운드랩독도토너", ingredients='["정제수", "판테놀", "글리세린"]', list_hash="z"))
        uid = db.query(User).filter_by(username="ctx1").one().id
        db.add(VanityItem(user_id=uid, product_name="데일리 레티놀 세럼", ingredients='["정제수", "레티놀"]'))
        db.commit()
        named = retrieval.named_products_context(db, "라운드랩 독도 토너 저한테 맞아요?")
        assert named and named[0]["name"] == "독도 토너" and "판테놀" in named[0]["ingredients"]
        assert retrieval.named_products_context(db, "토너") == []
        mine = retrieval.my_products_context(db, uid)
        assert mine[0]["name"] == "데일리 레티놀 세럼" and "레티놀" in mine[0]["ingredients"]
