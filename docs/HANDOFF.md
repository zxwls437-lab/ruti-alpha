# RUTI 인수인계 노트 (2026-11-04 기준)

새 대화(또는 새 개발자)가 이어서 작업할 때 **이 문서부터** 읽으세요. 자세한 기능 설명은 `README.md`, 변경 이력은 `git log`.

## 1. RUTI란
"이 화장품, 내 피부에 괜찮을까?"에 **식약처 공공데이터 + 나와 비슷한 피부 사용자들의 경험**으로 답하는 스킨케어 앱.
- 첫 고객: 성분을 꼭 확인해야 하는 사람 (민감성 피부, 임신·수유, 노안으로 성분표가 안 보이는 중장년, 화장품 매장 직원)
- 지켜야 할 가치: **중립과 신뢰** (광고비가 추천에 영향 없음), 의료 진단 아님, 의약품식 표현 금지, 무단 크롤링 금지

## 2. 지금까지 만든 것 (서버: FastAPI, 테스트 94개)
| 영역 | 상태 | 파일 |
|---|---|---|
| 회원가입·로그인·동의(이력)·탈퇴·내 데이터 내려받기 | 완료 | `app/account.py`, `app/security.py` |
| AI 상담 (성분 사전·후기 통계 반영, 위험 신호 단어+AI 이중 확인) | 완료 | `app/ai.py`, `app/main.py` |
| AI 호출 관문 (예비 AI 전환, 응답 캐시, 프롬프트 압축, 비용 기록·예산) | 완료 | `app/llm.py` |
| 식약처 공공데이터 (성분 27,620 · 사용제한 6,922) | 완료 | `app/mfds.py`, `scripts/mfds.py` |
| 전성분 분석 (사진/글자, 판정 🟢🟡🔴, 앞면 사진, 여러 제품 고르기) | 완료 | `app/scan.py` |
| 그림 설명 애니메이션 (판정 이유 7종: 향료·알코올·각질 제거·레티놀·같이 쓰기·사용 기준·세라마이드, 문구는 각자 피부 정보로 채움, AI 비용 0) | 완료 | `app/scan.py` build_explainers, `app/static/explain.js` |
| 사용 후기 (인증·협찬·의약품 표현·비슷한 피부 통계·신고) | 완료 | `app/reviews.py` |
| 내 화장대 (제품 간 성분 조합 점검) | 완료 | `app/vanity.py` |
| 커뮤니티 (질문·이야기·유튜브 링크·댓글·신고) | 완료 | `app/community.py` |
| 요금제 (무료/Plus, 하루 한도, 관리자 Plus 지급) | 완료 · 결제 연동 전 | `app/plans.py` |
| 웹 화면 `/chat` `/scan` `/community` `/mypage` `/admin` `/` | 완료 | `app/static/` |
| 앱 화면 디자인 시안 (14개 화면) | 완료 | https://claude.ai/artifact/9UEpdDted5873B5Xi7UtjJ |
| 배포 설정 (Docker, Render) | 준비됨 · 배포 전 | `Dockerfile`, `render.yaml` |

## 3. 중요한 결정 (20명 가상 토론 결론 포함)
- **판정은 서버 규칙, AI는 설명만**: 성분 위험도·내 피부 충돌·조합 경고는 고정 규칙. AI는 사진 글자 옮겨 적기와 쉬운 말 설명만.
- **규제 수준 구분**: 국내 사용금지(빨강) / 국내 농도 기준(정보, 경고 아님) / 해외만 규제(정보). 글리세린 등 과잉 경고 방지.
- **후기는 사진 인증 + 협찬·의약품 표현 제외 + 표본 5개 미만이면 비율 숨김**. AI는 "사용자 N명의 경험"으로만 인용.
- **수익 모델**: ① RUTI Plus 구독(주력, 첫 달 무료) ② 구매 제휴("구매하기" 눌렀을 때만 판매처, 수수료 표시) ③ 매장 상담 솔루션(B2B). 브랜드 유료 노출·데이터 판매는 **하지 않음**.
- **결제**: 앱 안 구독은 App Store / Google Play 결제 필수 (카드 직접 받지 않음). 화장품 구매는 판매처에서 결제.
- **FreeLLMAPI**: 설계 아이디어만 참고. 실서비스 트래픽에는 쓰지 않음(그 프로젝트 스스로 개인 실험용이라고 명시). 개발 중 로컬 테스트용으로만 연결 가능.
- **로그인 필수**, 가입 후 다시 로그인 → 피부 정보 → 홈. 필수 동의 4개(만 14세, 이용약관, 개인정보, 민감정보) + 마케팅 선택.

## 4. 사용자(대표) 환경
- Windows PC, PowerShell. 코드 위치 `C:\Users\thkim\ruti\ruti-alpha-main`, DB는 그 폴더의 `ruti.db`(SQLite)
- 업데이트: GitHub ZIP 내려받기 → `Expand-Archive -Force` (README "빠른 시작" 참고). `.env`와 `ruti.db`는 유지됨
- `.env`에 OpenAI 키, 공공데이터 인증키(Decoding) 설정됨. **공공데이터 인증키는 대화에 노출된 적이 있어 재발급 권장**
- 식약처 API 5개 승인 완료, 그중 원료성분·사용제한 2개 연결 완료. **기능성화장품 보고·심사, 화장품 관련 정보 3개는 오퍼레이션 이름 확인 필요** (data.go.kr 각 API의 "상세기능" 표 캡처를 받으면 `app/mfds.py`의 `DEFAULT_URLS`에 반영)

## 5. 다음 할 일 (우선순위)
1. 실제 화장품 20개+로 사진 분석 정확도 확인 (목표 95%), 결과에 따라 OCR 프롬프트·매칭 조정
2. 실제 OpenAI 키로 `python -m scripts.run_eval` (질문 33개) 품질 점검
3. 식약처 기능성 제품 API 3개 연결
4. 이용약관·개인정보 처리방침·민감정보 동의서 실제 문서 (전문가 검토 권장)
5. 클라우드 배포(Render + PostgreSQL) → 30명 실사용 테스트 (판단 기준: 한 달 재방문 30%+, 사진 인식 95%+)
6. Expo 앱 개발 (시안 기준), App Store·Google Play 구독 결제·영수증 검증 연동
7. 구매 제휴 프로그램 가입 후 "구매하기" 연결, 비밀번호 찾기(이메일·휴대폰 인증)
8. (후순위, 2026-12-08 대표 요청) **내일 날씨 맞춤 보습 추천**: 기상청 단기예보(data.go.kr, 기존 DATA_GO_KR_SERVICE_KEY로 활용신청만 하면 됨) → 홈 '내일 날씨 카드' + 날씨·피부별 보습 단계 규칙(AI 없이) + 내 화장대 제품 골라주기. 위치는 동네 직접 선택(GPS는 위치정보법 확인 후). 대표가 활용신청 → "했어"라고 알려주면 시작

## 6. 작업 방식 메모
- 커밋·푸시는 `main` 브랜치에 바로. 커밋 메시지는 한국어로 무엇을·왜.
- 기능을 바꾸면 테스트(`pytest -q`)를 먼저 통과시키고, 화면은 브라우저로 직접 확인 후 올림.
- 대표는 비개발자: 설명은 쉬운 한국어로, 명령어는 한 줄씩 복사할 수 있게.

## 7. 구글 플레이 규정 확인 결과 (2026-11-08, support.google.com 원문 확인)
- 개발자 등록비 **US$25 1회**, 신분증·법적 이름 카드로 본인 확인. 개인 계정은 **안드로이드 기기 인증** 필요
- **2023-11-13 이후 만든 개인 계정**: 정식 출시 전 **테스터 12명 이상이 14일 연속** 참여한 비공개 테스트 필수 (조직 계정은 해당 없음, D-U-N-S 등 필요)
- 앱 안 디지털 구독(RUTI Plus)은 **Google Play 결제 필수**. 한국 사용자에게는 대체 결제 병행 가능(수수료 **4%p 감면**). 구독 수수료 **15%**(한국 등 기존 시장 기준)
- 실물 상품(화장품) 구매는 Play 결제를 **쓰면 안 됨** → 판매처 연결 방식이 맞음
- 계정 탈퇴: **앱 안 경로 + 웹 링크** 둘 다 필요 (RUTI는 /mypage 탈퇴 있음, 배포 후 웹 주소 등록)
- 사용자 글(UGC): 이용약관 동의, **신고 + 사용자 차단** 필수 → 2026-11-08 차단 기능 추가 완료
- 건강 앱 선언서는 **모든 앱이 제출**. 의료기기가 아니면 설명에 *"not a medical device and does not diagnose, treat, cure, or prevent any medical condition"* 취지의 문구 + 앱에서 전문가 상담 안내. 개인정보 처리방침은 **공개 웹 주소(PDF 불가)** 필요
- 데이터 보안 섹션: 피부 정보(건강 관련), 사진(AI 업체로 전송), 후기·글 등 수집·공유 항목을 정확히 신고해야 함


## 8. 2026-11-08 추가 작업
- 판정 이유 그림 설명 애니메이션 7종 (`app/static/explain.js`, 서버는 `scan.build_explainers`)
- 개인정보 처리방침·이용약관·계정 삭제 안내 공개 페이지 (`/privacy` `/terms` `/account-deletion`, `app/legal/`) — 초안, 운영자 정보는 환경 변수
- 배포 준비: 관리자 화면 '식약처 성분 데이터'(서버 직접 받기 / 파일 올리기), `scripts.mfds export|import`, `docs/DEPLOY.md`
- 관리자 화면 '제품 전성분 일괄 등록' (쇼핑몰 자동 수집은 하지 않기로 결정 — 약관·DB 저작권 위험)
- 안드로이드·iOS 앱 `mobile/` (Expo SDK 58): 네이티브 하단 탭 + 탭마다 RUTI 화면(WebView), 카메라 권한, 뒤로가기,
  오프라인 화면, 바깥 링크는 외부 앱, 로그인 상태 탭 간 공유, 결제용 연결 통로. 웹은 앱 안이면 웹 하단 탭을 숨김(`RUTI.inApp`)
- 남은 것: Render 실제 배포 → `mobile/eas.json` 서버 주소 교체 → EAS 빌드 → 구글 플레이 비공개 테스트, 구독 결제(Play Billing), 실사진 정확도 테스트

## 9. 배포 현황 (2026-11-08)
- Render 웹: `ruti` (srv-dbo77hei0phs73e3tfk0) → https://ruti.onrender.com · 무료 · 싱가포르 · main 푸시 시 자동 배포
- Render DB: `ruti-db` (dpg-dbo76lu7bikc738558og-a) · 무료 · **2026-12-08 만료** → 시범 운영 전 유료 전환 필요
- 관리자 아이디 `rutiadmin` (비밀번호는 대표에게 전달, 첫 로그인 후 변경 권장)
- 남은 설정 (Render 화면 → ruti → Environment): `OPENAI_API_KEY`, `DATA_GO_KR_SERVICE_KEY`, `RUTI_OPERATOR_NAME`, `RUTI_CONTACT_EMAIL`, `RUTI_PRIVACY_OFFICER`
- 성분 사전은 비어 있음 → 관리자 화면 '식약처에서 바로 받기' 또는 PC에서 export 파일 올리기


## 10. 2026-11-08 오후 추가 작업
- AI 상담: 이미 들은 정보 재질문 금지, 질문은 꼭 필요할 때 1개, 이름으로 부르기, 대화 속 피부 정보 자동 저장(민감정보 동의 시)
- 피부 정보: 버튼으로 고르기(피부 타입 — 민감성만 중복 가능, 잘 안 맞는 성분 6종, 고민 14종, 임신·수유), 타입·성분별 그림 설명,
  피부 타입 자가 테스트 8문항(의학적 진단 아님 표시). 성분 묶음 인식: 향료·알코올·각질 제거·레티놀·파라벤·에센셜 오일 (`scan.SENSITIVITY_GROUPS`, `group_of`)
- 하단 탭: 홈·분석·루틴·커뮤니티·상담 / 내 정보는 오른쪽 위 프로필 버튼. `/`=홈, 개발 현황은 `/dev`
- 루틴(`app/routine.py`, `/routine` 화면, API `/routine/today`): 단계·아침저녁 자동 추정 + 수정, 오늘 체크, 피부 컨디션 기록(민감정보),
  조합 경고, 규칙 기반 추천 루틴(`recommend`)
- 관리자: 회원 목록 A→Z, 접속자 수(`users.last_seen_at`, 1분 단위)
- 처리방침 갱신(피부 컨디션·루틴·마지막 이용 시각·OpenAI로 이름 전송), 구글 플레이 데이터 보안 답안 `docs/PLAY_DATA_SAFETY.md`
- 배포: Render 자동 배포가 안 걸려 있어 Render API로 수동 배포함 (`POST /v1/services/srv-dbo77hei0phs73e3tfk0/deploys`)
- 보류(토론 결과): 루틴 알림(실기기 설치 후), 루틴 추천 → 제품 찾기(제품 200개 이후), 해외 서버(한국 출시 안정 후)


## 11. 2026-11-25 ~ 26 작업 (제품 DB · 고객 관점 개선)
- 운영: Render DB **유료(0.1c-256mb, 월 $6) 전환 완료** — 만료 없음. 관리자 비밀번호 대표가 변경, 서버의 `RUTI_BOOTSTRAP_ADMIN_*` 환경 변수 삭제
  (남아 있으면 재시작 때 옛 비밀번호로 되돌아감). `RUTI_PRIVACY_OFFICER`=김태현, 공공데이터 키 재발급 반영
- 제품 DB: 식약처 기능성 화장품 215,682개 (`mfds.sync_products`). PostgreSQL trigram 색인(`db.add_search_indexes`)으로 이름 검색 1초 이내(3글자 이상)
  · 제품 찾기는 단어별 AND 검색(식약처 제품명이 붙여쓰기라서) · 식약처 제품은 '신고 회사'로 표시(브랜드가 아니라 제조·책임판매업자)
- 사용법 애니메이션 10종 `app/static/usage.js` (`RUTI.usage.open`, `kindOf`) — 분석·제품 찾기·루틴에 연결
- 추천 루틴 단계별 제품 예시 `GET /routine/examples?kind=sun|sun_mild|brighten|wrinkle|retinol|eye` (종류별 후보 6시간 캐시, 사람·날짜별 섞기, 광고 아님 표시)
- 고객 관점 개선: 첫 화면 소개, 비밀번호 찾기 안내 + 관리자 임시 비밀번호(`POST /admin/users/{username}/reset-password`),
  가입 모드 정리·비밀번호 보기, AI 답 2~4문장, 분석 결과에서 같은 피부 정보에 걸린 성분은 한 줄·그림 버튼 하나로 묶기(`others`),
  화장대에 **이름만으로 담기**(`POST /vanity {name_only:true}`, 공유된 전성분이 있으면 자동 사용), 추천 성분이 실제로 있을 때만 '내 제품' 표시
- 앱: Expo 프로젝트 `@taehyun23/ruti` 연결(EAS), **루틴 알림**(`mobile/src/reminders.ts`, expo-notifications, 웹 루틴 화면 '🔔 루틴 알림' → postMessage)
- 테스트 계정 `rutiqa`(QA용, 실제 사용자 아님)
- 추가: 두 글자 검색은 시작 글자 색인(`ix_products_name_prefix`), 식약처 제품명 띄어쓰기 표시(`app/names.py`, `products.display_name`),
  다크 모드 배지 색, **오류 기록**(`app/errors.py`, `/client-error`, 관리자 '오류 기록'), 분석 결과 **공유하기**(`RUTI.share`, 앱은 네이티브 공유창),
  앱 첫 로딩 4초 넘으면 '깨우는 중' 안내
- 안드로이드 테스트 APK 1호(알림·공유 전): https://expo.dev/artifacts/eas/QwLVc_8hitmQptGlXCU75gOPCKBy1OV4Gy-MUFoJOcY.apk
  2호(루틴 알림 포함, 앱 공유창·로딩 안내는 아직): https://expo.dev/artifacts/eas/F6t4O_3x28mCvr42Y6lJwV1YDhdHNwUXe3d1hMV7HpA.apk
  다음 빌드에 앱 공유창·'깨우는 중' 안내가 들어감 (`cd mobile && EXPO_TOKEN=proxy-injected eas build -p android --profile preview`)
- 대표 결정 대기: 웹 서버 유료 전환(월 $7, 잠자기 없앰) — 외부 공개하는 날
- 다음 후보: 구글 로그인(대표가 Google Cloud OAuth 클라이언트 만들어야 함), 구독 결제, 실사진 정확도 테스트, 3호 APK 빌드
- 2026-11-27: 홈 'RUTI 시작하기' 3단계, 사진 인식 실패 안내, **웹 알림**(`app/webpush.py` VAPID+aes128gcm, `app/push.py`, sw.js push,
  루틴 화면 설정 — 아이폰은 홈 화면에 추가해야 동작). 키는 Render 환경 변수 `RUTI_VAPID_PRIVATE/PUBLIC/SUBJECT`.
  `.github/workflows/tick.yml`이 10분마다 `/push/tick` 호출(알림 발송 + 서버 깨우기). FCM·Apple 서버에서 서명 통과 확인.
  주의: 새 파이썬 라이브러리를 쓰면 requirements.txt에 꼭 추가 (cryptography 빠져서 배포 1회 실패했었음)
- 안드로이드 테스트 APK **3호** (루틴 알림 + 앱 공유창 + '깨우는 중' 안내): https://expo.dev/artifacts/eas/jz_BdQQ_kb6z85-dLVtZM6gucg8qK15Qpx3UomKD-ZY.apk
- 2026-11-27 상담 AI: 상담만 `OPENAI_CHAT_MODEL=gpt-4.1`(Render 환경 변수, 대표 승인) — 성분 분석·사진은 `OPENAI_MODEL=gpt-4.1-mini` 그대로.
  응답 캐시 키에 모델 포함. 인사·소개·감사·작별은 AI 없이 즉시(`ai.quick_reply`). 답은 이름으로 시작(`with_name`), 170자 넘거나
  제품 2개 이상이면 한 번 다시 쓰기. 약·시술은 못 하는 이유를 솔직히. 특정 대상(매터니티·베이비·남성)용 제품 거르기. 피부 아바타·레벨업(`/routine/avatar`).
- 2026-11-27 (대표 지시) 모든 AI를 gpt-4.1로: `OPENAI_MODEL=gpt-4.1`, 가격 `OPENAI_PRICE_INPUT_PER_M=2.0`·`OUTPUT=8.0`(비용 기록용).
  하루 AI 예산 `RUTI_DAILY_BUDGET_USD=3`은 그대로 — 사용자가 늘면 올려야 함.
- 2026-11-28: 화면 단순화(홈 하늘 카드·루틴 추천 접기), 컴퓨터 화면(위쪽 메뉴·배경·랜딩·두 칸), 상담 RUTI 얼굴·즉시 인사,
  보안: 운영에서 /docs 숨김(`RUTI_ENABLE_DOCS=1`로 켬), HSTS, `errors.watch` 보안 감시(관리자 '오류·보안 기록' 🛡).
  로그 분석 결과(11/25~27, 1,075건) 공격 흔적 없음.
- 2026-11-30: 아바타 꾸미기 v2 — DiceBear(오픈소스, app/static/avatars.js에 core+Adventurer+Lorelei만 묶음, 출처는 꾸미기 창 아래 표기) + RUTI 기본 그림. 저장: users.avatar_look(JSON), PUT /routine/avatar/look (값은 영문 소문자·숫자만 허용). 여드름 등 피부 표시는 스타일별 얼굴 기준점(art.js FACE)에 겹쳐 그림. 서버 응답 gzip 압축 추가. 다시 묶기: npm i @dicebear/core@9.4.2 @dicebear/adventurer@9.4.2 @dicebear/lorelei@9.4.2 후 esbuild로 iife 번들 (window.RUTIDiceBear).
- 2026-11-30: 셀카로 아바타 — A(닮은 아바타: app/static/selfie.js, 사진은 폰 안 canvas에서만 색 읽기, 서버 전송 없음) / B(AI 만화: app/avatar_ai.py, POST /routine/avatar/cartoon, OpenAI images/edits gpt-image-1, 동의 face_ai 기록, 원본 미저장·결과만 users.avatar_image, 30일 무료 1회·Plus 5회 RUTI_FREE_AVATAR_PER_30D/RUTI_PLUS_AVATAR_PER_30D, 모델·품질 OPENAI_IMAGE_MODEL/OPENAI_IMAGE_QUALITY). 개인정보 처리방침·Play 데이터 안전 문서 반영.
  - 이 계정은 gpt-image-1이 막혀 있어(조직 인증 전) Render에 OPENAI_IMAGE_MODEL=gpt-image-1-mini, 가격 2.0/2.5/8.0 설정. 조직 인증 후 gpt-image-1로 바꾸려면 env와 가격(5/10/40)을 같이 바꾼다.
- 2026-11-30: 상담 추천에 제품 종류 인식(retrieval.PRODUCT_TYPES) — '폼클렌징 추천' 시 그 종류만 후보. 일반 화장품 검색: app/shop.py 네이버 쇼핑 검색 API(실시간, DB 저장 안 함, 화장품/미용만). Render env NAVER_CLIENT_ID/NAVER_CLIENT_SECRET 넣으면 켜짐. 공개 DB 조사: 일반화장품은 식약처 등록 의무가 없어 공개 목록 없음, Open Beauty Facts 한국 제품 55개뿐, 화해·글로우픽·올리브영 수집은 약관 위반이라 안 함.
  - ⚠️ 2026-12-07 확인: 네이버 쇼핑 검색 API는 2026-07-31 종료(대체 API 없음). app/shop.py는 키가 없으면 아무것도 안 함 → 사실상 미사용. 쿠팡 파트너스 검색 API는 판매 15만원 후 최종 승인 + 시간당 약 10회라 실서비스 부적합. 일반 화장품은 사용자 사진 등록(공유 전성분)으로 늘린다.
- 2026-12-08: 화면 4.0 마무리(분석·커뮤니티·상담·내 정보). **사진 분석 정확도 측정**: 결과 화면 '이 결과가 맞나요?'(맞아요/틀린 곳 — 이유는 정해진 4가지 코드만)
  → scan_results.feedback / feedback_reasons, POST /scan/{id}/feedback, 관리자 GET /admin/scan-accuracy(사진·글자별 정확도, 틀린 이유, 최근 틀린 사례의 읽은 성분). 목표 95%.
- 2026-12-08: **관리자 '상담 품질 시험'**(app/quality.py, POST/GET /admin/quality/chat-eval): 질문 33개를 실제 상담과 같은 순서(후보 제품·성분·제품명 맥락)로
  운영 AI에 묻고 scripts/run_eval.check 규칙으로 자동 검사. 결과는 서버 메모리에만(재시작 시 사라짐). 1회 AI 요금 약 500원.
- 2026-12-08 마감 메모 (내일 할 일): ① 관리자 대시보드(사진 정확도 게이지·상담 시험 통과율 카드·오늘 AI 비용/예산 게이지·7일 접속 스파크라인·가입→피부정보→첫 분석→재방문 퍼널) 제안함, 대표 "해" 대기.
  대표 할 일: 관리자 비밀번호 재설정(Render env RUTI_BOOTSTRAP_ADMIN_* 잠깐 넣었다 지우기, 아이디 rutiadmin) → 상담 품질 시험 실행 → 화장품 20개 촬영·정확도 평가. 날씨 기능은 할 일 8번(후순위).
- 2026-12-09: 관리자 **'한눈에 보기'**(app/overview.py, GET /admin/overview: 사진 정확도·상담 시험·오늘 AI 비용/예산·200명 예상 비용·7일 활동·30일 가입자 흐름),
  문서 **docs/PRODUCT.md**(RUTI 한 장 정리 — 핵심 약속·하지 않을 것은 대표 확인 대기), **docs/DESIGN.md**(디자인 4.0 기준표).

## 2026-12-10 (대표 부재 중 혼자 점검)
- 전체 앱 점검(40개 화면): JS 오류·가로 넘침 없음. 고친 것: 컴퓨터 홈 7일 줄이 5+2로 깨짐, 작은 폰 분석 제목 줄바꿈, 컴퓨터 분석 화면 쏠림, 개인정보 목차 글자 흐림, 계정 삭제 안내 위치 오류("아래 탭" → 오른쪽 위 아이콘), 도움말 버튼 이름 불일치.
- 사용법 그림에서 손 제거(화살표·움직이는 점·양 표시).
- 소개 홈페이지 `/about` 추가 (PRODUCT.md 기준, 가짜 후기·숫자 없음). 로그인 화면과 내 정보 → 약관·정책에서 연결.
- 대표 할 일: Render 관리자 초기화 변수 삭제 / 상담 품질 시험 결과(통과율·⚠️ 질문) 알려주기 / 제품 20개 촬영.

## 2026-12-11 공식 홈페이지 전성분 47개
- `data/official_lists.json`: 인기 제품 47개를 브랜드 공식 홈페이지(해외 판매 사이트)에서 하나씩 확인해 옮긴 전성분 (출처 주소 포함).
  대표 승인 후 진행. 공식몰 전체 자동 수집은 하지 않음 (막혔고, 약속과도 다름). 화해·글로우픽·올리브영·쇼핑몰 사진은 쓰지 않음
- 서버 시작 때 `app/official.py`가 넣는다 (한글·영어 이름 두 줄, 같은 목록은 다시 안 넣음). 테스트에서는 `RUTI_LOAD_OFFICIAL_LISTS=0`
- `product_ingredient_lists.source_url` 열 추가. 화면: 제품 찾기 시트에 '브랜드 공식 홈페이지의 전성분 (해외 판매용 기준) · 출처 보기',
  앞면 사진으로 찾았을 때도 같은 안내. 사용자가 뒷면을 찍어 같은 목록이 오면 확인 수가 올라감
- 추가하려면 json에 항목을 넣고 배포 (brand_ko/name_ko/brand_en/name_en/source_url/ingredients)
- 2026-12-11 **이름으로 전성분 찾아오기** (`app/lookup.py`): 사진에서 성분 글자를 못 읽었거나 RUTI에 없는 제품이면, 제품 이름으로
  OpenAI 웹 검색(Responses API `web_search`) → 찾은 주소를 서버가 직접 열어 성분의 85% 이상이 실제로 적혀 있을 때만 저장(지어낸 목록 차단).
  화해·글로우픽·올리브영·쿠팡·성분 분석 사이트·블로그는 출처로 안 받음. 내부망 주소 차단(https만, 리다이렉트도 검사).
  1인 하루 15회(`RUTI_LOOKUP_PER_DAY`), 못 찾은 제품은 하루 동안 다시 안 찾음, 비용은 '상담 비용'에 purpose=lookup으로 기록(검색 1회 약 $0.025 추정, `RUTI_LOOKUP_SEARCH_USD`).
  끄기: `RUTI_LOOKUP_ENABLED=0`. 화면: 제품 시트 '🔎 RUTI가 전성분 찾아오기', 사진 분석은 자동. `POST /products/lookup`
  실제 시험(12/11): 라운드랩 독도 토너·코스알엑스 프로폴리스 토너 성공 / 스킨푸드·닥터지·에스트라·토리든(국내 이름)은 못 찾음
- 2026-12-11 **국내 공식몰까지 찾기** (lookup 2차): AI(웹 검색, `RUTI_LOOKUP_MODEL` 기본 gpt-5.4-mini)는 '공식 상품 페이지 주소'만 찾고,
  성분은 서버가 그 페이지에서 직접 읽는다 ① 글자로 적힌 '전성분/Ingredients' 목록 ② 없으면 상세 사진(맨 아래 상품정보 표)을 잘라 AI가 읽음(Pillow).
  둘 다 식약처 성분 사전과 70% 이상 맞아야 저장. 확인된 브랜드는 공식 도메인 안에서만 검색(`lookup.BRAND_DOMAINS`, 새 브랜드는 여기 추가).
  실제 시험: 라운드랩(국내몰 사진 표)·토리든(국내몰)·에스트라(국내몰 글자) 성공. 스킨푸드(주소 틀림)·닥터지 국내몰(접속 안 됨)은 실패.
  가격은 추정치(`RUTI_LOOKUP_PRICE_*`). 사진 읽기 끄기: `RUTI_LOOKUP_IMAGES=0`
- ⚠️ OpenAI 안내: gpt-4.1-mini(지금 분석·사진 기본 모델) 2027-01-14 종료 예정 → 그 전에 `OPENAI_MODEL` 교체·시험 필요
- 2026-12-11 **AI 모델 교체** (gpt-4.1·gpt-4.1-mini가 2027-01-14 종료 예정): 운영 Render 환경 변수 변경 완료
  `OPENAI_CHAT_MODEL=gpt-5.4`(상담, 단가 $2.5/$15 추정) · `OPENAI_MODEL=gpt-5.4-mini`(분석·사진·설명, $0.75/$4.5)
  시험: 상담 33문항 자동검사 gpt-4.1 31/33 → gpt-5.4 33/33(재실행 32/33, 급한 증상 판단 반복 12/12) · 사진 성분표 정답 16개 기준 4.1-mini와 비슷(흐린 사진은 '일부만 읽힘'으로 더 조심)
  gpt-5.4-nano는 사진 읽기가 나빠서 탈락. 시험한 제품 DB는 비어 있었음(제품 추천 품질은 운영에서 관리자 '상담 품질 시험'으로 확인 필요)
- ⚠️ 다음: 아바타 그림 모델 `gpt-image-2`도 2027-02-10 종료 예정 → 그 전에 교체 시험

## 보안 점검 (2026-12-14)
- 확인하고 문제 없던 곳: 비밀번호 저장(PBKDF2 60만 회), 로그인 토큰(해시 저장), 남의 글·후기·화장대 수정/삭제 막힘, 관리자 기능 권한, 화면 글자 넣기(이스케이프), 업로드 크기 제한.
- 고친 것
  1. 가입 횟수 제한 우회: uvicorn `--forwarded-allow-ips=*`라 X-Forwarded-For 맨 앞(누구나 지어 보낼 수 있음)을 IP로 썼다 → `security.client_ip`가 Cloudflare의 CF-Connecting-IP를 먼저 쓴다.
  2. 알림 구독 주소: https면 아무 주소나 받아 서버가 그 주소로 요청을 보냈다 → `webpush.allowed_endpoint`로 브라우저 알림 서버(FCM·Mozilla·Apple·Windows)만.
  3. 전성분 찾아오기의 내부망 차단: 100.64.x(공유 주소)가 빠져 있었고, DNS 답을 바꾸는 수법을 못 막았다 → `is_global` 기준 + 실제 연결된 서버 주소 재확인(`_peer_ok`).
- 남은 것(급하지 않음): Content-Security-Policy 헤더 없음 (화면에 인라인 스크립트가 많아 넣으려면 정리가 먼저).

## 디자인 5.0 "깊이" (2026-12-14) — 앱 전체 3D
- common.css 맨 끝 + common.js `depth3d`: 배경 빛 두 덩이(스크롤 시차), 카드 두 겹 그림자, 누르면 손가락 쪽으로 기울기, 처음 보일 때 세워지며 등장(처음 1.5초 뒤 다시 그려진 화면 안 카드는 애니메이션 안 함 → 체크할 때 날아들지 않음).
- 분석: '성분표 찍기' 아이콘 = CSS 3D 상자(앞면 병, 뒷면 성분 줄)가 7초에 한 바퀴. 판정 카드는 `.flipin`으로 펼쳐짐.
- 홈: 날짜 띠가 오늘 중심으로 살짝 휨(3.5°/칸), 오늘은 앞으로 18px. 상담: 첫 화면 RUTI 얼굴이 떠 있음. 소개 페이지: 제품이 돌아 뒷면을 보여주는 장면.
- 전부 transform/opacity만. '움직임 줄이기' 켜면 정지. 라이브러리 없음.
- 루틴 '내 화장대'(제품 2개 이상): 3D 진열대(`renderShelf`). 넘기면 가운데 제품이 앞으로, 옆 제품 누르면 가운데로, 가운데 누르면 설정. '목록으로 보기'로 예전 목록. 키보드 ←→ 지원.
- 페이지 이동: `@view-transition{navigation:auto}` (크롬·사파리 최신). 아래 탭·머리줄은 고정, 본문만 가라앉고 떠오름. 지원 안 하는 브라우저는 예전처럼 바로 바뀜.

## 디자인 6.0 "블랙 & 화이트" (2026-12-14)
- common.css 맨 끝 6.0 블록이 모든 색을 덮어씀: `html:root`(계절 규칙보다 우선). 신호색은 `--danger`(피하세요) 하나만. 제품·계절 그림은 흑백 필터, 아바타만 원래 색.
- 로그인: `bindAuth`가 `.hero3d`(검은 무대 + CSS 3D 상자 + 둘레를 도는 성분 이름) 생성, 로그인 칸이 보이는 동안 `body.auth-mode`(탭바·머리줄 버튼 숨김, 검은 화면).
- 다크 모드의 큰 강조 카드(분석 '성분표 찍기', 상담 첫 질문, 내 정보 이용권)는 흰 카드 대신 짙은 흑연색.
- 브라우저 상단색·앱 매니페스트도 흑백. 소개 페이지 색 변수도 흑백.
- RUTI 캐릭터 2.0 (`RUTI.art.mascot`/`face`/`thinking`): 기하학 물방울(원+45° 꼭지) + 스캔 바이저 + 두 눈(5.5초마다 깜빡). 색은 `--rd-*` 변수 (밝은 화면 검은 유리, 어두운 화면·검은 카드 안 흰 유리). 머리줄 로고와 로그인 상자 로고는 같은 모양을 mask로. 앱 아이콘 4종도 새로 그림(검은 바탕 + 흰 유리 물방울).
- 제품 그림은 다시 컬러 (흑백 필터는 계절 그림에만).

## 디자인 7.0 — 클린 랩 브랜드 (ruti-v87)
- 사용자가 3가지 브랜드 시안 중 **A 클린 랩**을 골랐다. 규칙 전체: `docs/BRAND.md`.
- common.css: 6.0 흑백 층을 7.0 층으로 교체 (종이 #F7F6F3 · 잉크 #0D0D0D · 코발트 --accent #2B4BFF). 광택·궤도·3D 상자 제거.
- common.js: `RUTI.wordmark()` 워드마크(소문자 ruti, i 점 = 코발트 물방울). 로그인 첫 화면은 '성분표 표본'(코발트 선이 읽어 내려감, "예시" 표기).
- art.js: 캐릭터 대신 표식(선 물방울 + 코발트 읽는 선). `mascot/face/thinking` 이름은 그대로.
- 아이콘·manifest·theme-color 새 색. about.html 토큰·로고도 맞춤.

## 몰입형 3D (ruti-v88) — 클린 랩 되돌림
- 사용자가 A(클린 랩)도 싫다며 "아까 링크처럼 3D 화면"을 원함 → 6.0 흑백 층으로 되돌리고, **실제 3D(three.js r170)** 추가.
- `ruti3d.js` mount(el): 유리 물방울(투과·무지갯빛), 세럼병·크림통·튜브(파스텔), 분자 알갱이, 둘레를 도는 성분 이름. `data-3d` 요소를 `RUTI.mount3d()`가 찾아 붙임.
- 로그인: `.h3-stage[data-3d=hero]`. 소개: `.x3` 260vh 스크롤 장면.
- 엔진 파일은 `/static/vendor/{name}` 허용 목록으로만 제공, 1년 캐시(파일 이름에 버전).
- 아이콘: 검은 바탕 + 무지갯빛 유리 물방울.

## 홈 3D 화장대 (ruti-v89)
- 홈 '오늘 할 일'이 3D 원형 진열대로 바뀜: `ruti3d.js` `shelf(el, items, {onChange, onPick})`. 제품 종류별 3D 용기(세럼·토너·미스트·로션·크림·마스크·아이·튜브) + 이름 라벨, 그림과 같은 색(`RUTI.art.look`).
- 밀어서 돌리기(스냅), 옆 제품 누르면 그쪽으로, 가운데 제품 누르면 체크. 아래 '발랐어요'·'자세히', 좌우 화살표·방향키. 아침/저녁 전환.
- '목록으로 보기'로 예전 목록(선택은 localStorage). WebGL 없으면 자동으로 목록.

## 루틴 3D (ruti-v90)
- 공통 부품 `RUTI.stage3d(o)` (common.js) + CSS `.v3-*` (common.css)로 홈·루틴이 같은 3D 진열대를 씀.
- 루틴: '아침/저녁 N단계'가 3D(밀어서 고르기 · 발랐어요 · 설정), '내 화장대'도 3D(가운데 누르면 설정). 각각 '목록으로 보기'(단계는 localStorage `ruti_routine_view`).
- 진열대를 다시 그릴 때 이전 WebGL은 `destroy()`로 정리.

## 분석 3D + 홈 정리 (ruti-v91)
- 분석: '성분표 찍기' 카드가 3D 무대(`data-3d="scan"`): 성분표가 감긴 병이 돌고 빛 고리가 위아래로 훑음. 누르면 그대로 카메라.
- 색 보류: `RUTI.MONO = true` + `html.mono` → 제품 그림 흑백, 3D 용기 흑백 팔레트(`RUTI.art.look`), 3D 조명 중립. 되돌리려면 common.js의 MONO/mono 두 줄.
- 홈 정리: 계절 가이드 큰 그림 카드 → 한 줄 카드. 넓은 화면에서 진열대 카메라 더 가깝게.

## 홈: 진열대 + 아바타 한 장 (ruti-v92)
- 3D 진열대를 쓸 때 `#sky`(아바타·레벨·피부 기록)를 진열대 아래로 옮겨 검은 카드 하나(`.v3-combo`, `.sky.in-combo`)로. 목록 보기로 바꾸면 원래 자리(주석 자리표시)로 돌아감.
- `RUTI.stage3d`의 info/acts가 (i, k)를 받음 → 단계 번호가 '0단계'로 나오던 버그 수정.
- season.js 계절 카드는 합쳐진 카드 안이 아니라 #todo 뒤에 붙음.

## RUTI 1.0 네이티브 앱 (2026-12-15 시작) — 서버 유지, 화면 새로
- 대표 결정: "실제 쓰는 앱처럼, 처음부터 솔직히" → 서버는 그대로, `mobile/`을 WebView 감싸기에서 **진짜 React Native 화면**으로 교체.
- 1.0 범위: 찍기 → 판정 → 화장대·루틴 체크. 커뮤니티·상담·아바타·계절·3D는 1.0에서 뺌(서버엔 남아 있음).
- 구조 (expo-router): `src/app/index.tsx`(상태별 첫 화면) · `welcome` `signup` `login` · `onboarding`(피부 정보 4문항) ·
  `(tabs)/today`(아침/저녁 체크·최근 분석) `(tabs)/scan`(카메라·앨범·분석 중 안내) `(tabs)/me`(피부 정보·약관·로그아웃·계정 삭제) ·
  `result/[id]`(판정·주의 성분·맞나요?·화장대 담기) · `type`(전성분 붙여넣기) · `skin`(피부 정보 고치기, 모달).
- 공통: `src/lib/theme.ts`(색·글자·간격 규칙), `src/components/ui.tsx`(T·Button·Field·Chip·Card·Row), `src/lib/api.ts`(토큰은 SecureStore).
- 피부 정보 문장은 웹 `RUTI.skin.GROUPS`와 같아야 함 (`src/lib/skin.ts`).
- 확인: `npx tsc --noEmit`, 웹 미리보기 `EXPO_PUBLIC_RUTI_URL=… npx expo export -p web` + 프록시. 실제 아이폰은 애플 개발자 등록 후 TestFlight.
