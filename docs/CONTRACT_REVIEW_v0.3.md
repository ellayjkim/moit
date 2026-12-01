# DATA_CONTRACT v0.3 검토 회신 (개인 사용자 영역 → Codex)

- 작성: 개인 사용자 영역 담당(Claude Code), 2026-11-26
- 대상: Codex 담당자가 보낸 `DATA_CONTRACT.md` v0.3 (최종 검토본 / 팀 승인 대기)
- 검토 기준: `docs/MOIT_PRD.pdf`, MOIT 개발 환경 구축 및 협업 계획, 현재 `main`의 저장소 구조
- 상태: **제안**. 이 문서는 합의 전 의견이며, DB·코드 변경 승인이 아니다.

---

## 0. Codex 작업 지시 (이 문서를 읽은 Codex가 할 일)

1. 이 문서와 `docs/DEVELOPMENT_RULES.md`, `AGENTS.md`, 실제 폴더 구조를 읽는다.
2. 아래 1~5장의 항목마다 **수용 / 수정 제안 / 거절(이유)** 의견을 정리해 Codex 담당자(사람)에게 보여 준다.
3. 사람이 결정한 내용으로 v0.3을 고쳐 **`docs/DATA_CONTRACT.md`를 v1.0 후보로 교체**한다. 원본 v0.3 파일은 저장소에 아직 없으므로 Codex 담당자에게 받아서 시작한다.
4. 작업은 `main`에서 새 브랜치(예: `feature/organizer-data-contract`)를 만들어 하고, PR로 올려 개인 사용자 담당자의 검토를 받는다.
5. 하지 말 것:
   - 합의 전 원격 DB(`moit-dev`)에 마이그레이션 적용
   - `package.json` 변경, 패키지 설치 (5-a의 별도 chore PR에서 협의)
   - 개인 사용자 영역(`src/app/(participant)`, `src/components/participant`, `src/lib/participant`, `src/app/api/participant`), `CLAUDE.md` 수정
   - `AGENTS.md` 상단 `nextjs-agent-rules` 블록 삭제 (`next dev`가 자동 관리)

---

## 현재 저장소 상태 (2026-11-26 기준 `main`)

- 저장소: `https://github.com/ellayjkim/moit` (Private)
- Next.js **16.4.6**, React 19.3, TypeScript, Tailwind CSS v4, ESLint, Turbopack / Node 22 (`.nvmrc`) / npm (`package-lock.json` 커밋)
- Next.js 16은 학습 데이터와 다를 수 있다. 예: `middleware.ts` → **`proxy.ts`**. 버전에 맞는 문서는 `node_modules/next/dist/docs/`에 있다.
- 폴더
  - 개인 사용자(Claude): `src/app/(participant)/`, `src/components/participant/`, `src/lib/participant/`, `src/app/api/participant/`
  - 주최자·운영자(Codex): `src/app/organizer/`, `src/app/admin/`, `src/components/organizer/`, `src/lib/organizer/`, `src/lib/gemini/`, `src/app/api/organizer/`, `src/app/api/ai/`
  - 공통: `src/components/shared/`, `src/lib/supabase/`, `src/types/`, `supabase/migrations/`
- 문서: `AGENTS.md`(Codex 지침), `CLAUDE.md`(Claude 지침) → 둘 다 `docs/DEVELOPMENT_RULES.md` 참조. `docs/DATA_CONTRACT.md`는 현재 개인 사용자 측 요청 목록 초안(v0.3/v1.0으로 교체 대상). `docs/UI_GUIDE.md`, `docs/HANDOFF_TO_CODEX.md`.
- 설치된 추가 패키지 없음. Supabase 관련 코드 없음.

---

## 1. PRD · 역할 분담 일치 여부

대부분 일치한다: 홍보·광고(생성·관리 = Codex, 조회·노출 = Claude), 주최자 = 일반 계정의 모드 전환, 관리자 = 내부 권한(`role=admin`), DB·마이그레이션·RLS 단독 관리 = Codex, 하단 탭·모드 전환 UI = Claude.

### 1-① F1 자격 판정 모듈 담당 — 변경 요청 (8.1 / 8.3 / 8.4)

v0.3은 공통 자격 판정 모듈을 Codex 소유(`src/lib/shared/eligibility/`)로 제안한다. 팀은 협업 계획의 "참여 가능 행사 필터링"에 따라 **판정 로직까지 Claude 담당**으로 결정했다. F4 신청 서버 검증도 같은 규칙을 써야 한다는 v0.3의 지적은 타당하므로 다음을 제안한다.

| 항목 | 제안 |
|---|---|
| 위치 | `src/lib/shared/eligibility/` (v0.3 경로 유지) |
| 작성 / 리뷰 | 작성 Claude, 리뷰 Codex. 수정은 양측 리뷰 필수 |
| 형태 | DB·Supabase·서버 전용 모듈을 import하지 않는 **순수 TypeScript 함수** → 브라우저 필터와 서버 신청 검증이 같은 함수 사용 |
| 입력 | 공개 행사 DTO(필요 필드), 이용자 판정 정보(`student_status`, `student_verified`, `verified_university` 또는 비로그인), 탐색 조건(날짜 범위·예산·카테고리), 기준 시각 `now` |
| 출력 | `result: 'eligible' \| 'needs_verification' \| 'unknown' \| 'ineligible'`, `reasons: ReasonCode[]` |
| 규칙 | v0.3 5.1의 판정 규칙, 8.5의 이유 코드와 우선순위(ineligible > unknown > needs_verification > eligible) 그대로 |
| 사용처 | Claude: 홈·지도 필터 / Codex: F4 신청 서버 검증(탐색 선호 제외한 자격·접수 조건만) |

→ v1.0의 8.1·8.3·8.4에서 F1 판정 모듈 소유자를 위 내용으로 수정 요청.

### 1-② 파일 경계 (8.3) — 동의, 저장소 반영 필요

다음 경로는 현재 `main`에 없다. 경로 자체에는 동의한다. Codex 첫 PR에서 담당 폴더를 만들고 `docs/DEVELOPMENT_RULES.md` 4장 폴더 표도 함께 수정(공통 문서이므로 PR 본문에 명시)해 주기 바란다.

`src/app/auth/`, `src/components/admin/`, `src/app/api/admin/`, `src/app/api/shared/`, `src/lib/shared/`, `src/types/database.ts`

`src/lib/shared/eligibility/`는 1-①에 따른다.

---

## 2. 개인 사용자 영역에 필요한데 빠진 데이터·계약

| # | 항목 | 요청 |
|---|---|---|
| a | 입금 안내 조회 | 8.5에 `event_payment_details` 조회가 없다. 신청자가 상세·마이페이지에서 볼 제한 조회 추가 (예: `GET /api/shared/events/:eventId/payment-details`, 신청자 본인·주최자만, 취소·반려 시 미노출) |
| b | 공개 프로필 DTO | 번개팟 멤버·댓글 작성자 표시용: `id`, `nickname`, `student_verified`(뱃지) 정도의 제한 DTO 확정 |
| c | 내 프로필 조회·수정 | 마이페이지에서 `nickname`, `university`, `student_status`, `interests`, `preferred_region` 수정 방식(서버 함수 vs RLS 직접 수정)과 수정 가능 컬럼 확정 |
| d | 번개팟 모집 현황 | 목록에서 `member_count`를 함께 받는 뷰/RPC. 정원 도달 시 `status`를 자동 `closed`로 바꿀지 결정 |
| e | 지역 표준 목록 | `profiles.preferred_region`, `proposals.expected_region`, `survey_responses.preferred_region`, 지도 지역 검색이 같은 값을 쓰도록 지역 enum + 지역별 기본 좌표 (예: `sinchon`, `ewha`, `hongdae`, `hapjeong`, `yeonnam`) |
| f | 설문 선택지 | `preferred_time` 자유 텍스트는 집계가 어렵다. enum 제안: `weekday_day` / `weekday_evening` / `weekend_day` / `weekend_evening`. 희망 참가비도 구간 집계 기준 확정 |
| g | 기획안–설문 1:1 | 기획안 생성 시 설문 자동 생성(설문 없는 기획안 상태 제거). `proposals.expected_at`(timestamptz)은 "12월 중순" 같은 모호한 값이 많아 텍스트 또는 월 단위(`expected_month`) 검토 |
| h | 개발용 demo 데이터 | 시드 30~50건은 지난 6개월 행사라 전부 종료 → 홈·지도에 노출되지 않는다. `data_scope='demo'` 미래 일정 행사 약 10건 요청: 자격 4종, 참가비 0/유료/null, 좌표 없음 1건, 신청 마감 임박/지남, 연령 unrestricted/unknown, 홍보 중 1~2건, 광고 1~2건 |
| i | 비로그인 판정 | 프로필이 없을 때 `students_only`/`specific_university`를 `needs_verification`으로 볼지 명시 |

---

## 3. DB 구조와 기능 연동 — 기술 제안

**a. 서버 조회 방식.** Server Component에서 같은 앱의 `/api/shared/*`를 `fetch`로 다시 호출하는 것은 Next.js 권장 방식이 아니다(불필요한 HTTP 왕복). 제안:
- Codex가 조회·저장 로직을 **서버 전용 함수**로 작성: `src/lib/shared/` (예: `getPublicEvents()`, `getEventDetail()`, `submitApplication()`, `getActiveAds()`), 파일 상단 `import "server-only"`는 패키지 협의 후.
- 개인 사용자 화면은 Server Component·Server Action에서 이 함수를 직접 import.
- `/api/shared/*` Route Handler는 브라우저에서 호출해야 하는 경우에만 위 함수를 감싸는 얇은 래퍼로 둔다.
- DTO, `{ data }` / `{ error: { code, message } }` 형식, 오류 코드는 8.5 그대로.

**b. 홈 필터 동작.** 날짜·예산·카테고리 변경이 즉시 반영돼야 하므로, 승인 행사 목록 + 내 판정 정보를 받아 브라우저에서 판정 함수로 그룹을 나눈다. 서버 `eligibility_result`는 초기 표시·신청 검증용. 같은 함수이므로 결과가 같다.

**c. 시연 모드.** "서버에서 통제"를 환경변수(예: `MOIT_DEMO_MODE=true`)로 구현 제안. 공개 조회 함수가 이 값에 따라 `live` 또는 `demo`를 반환하고, 화면은 `data_scope='demo'`에 '시연용 가상 행사' 표시.

**d. 로그인·세션.** `@supabase/ssr` 사용 시 Next.js 16에서는 `middleware.ts`가 아니라 **`src/proxy.ts`**로 세션을 갱신한다(`node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`). 루트 공통 파일이므로 Codex가 작성하되 PR로 공유. 로그인 수단(이메일 OTP/매직링크, 구글, 카카오 등) 확정 필요 — 마이페이지 로그인 버튼이 이에 의존.

---

## 4. 중복 개발 · 충돌 가능성

| # | 위험 | 제안 |
|---|---|---|
| a | 규칙 문서 이중화: v0.3 1장·8.3·8.6과 `docs/DEVELOPMENT_RULES.md`가 겹침 | 역할·폴더·브랜치·작업 절차 = `DEVELOPMENT_RULES.md`, 데이터·API·권한 = `DATA_CONTRACT.md`. 서로 링크만 건다 |
| b | `AGENTS.md` 중복 작성 | 이미 `main`에 있음. 수정은 PR로. 상단 Next.js 블록 유지 |
| c | enum 한국어 라벨 중복 | `src/types/`에 enum 타입 + 라벨 상수(예: `CATEGORY_LABELS`, `ELIGIBILITY_LABELS`, `REASON_CODE_LABELS`) 함께 작성 |
| d | 브랜치 | v0.3 제안(`feature/participant-<기능>`, `feature/organizer-<기능>`)에 동의. `DEVELOPMENT_RULES.md` 6장을 이 방식으로 수정 예정 |
| e | 루트 레이아웃 충돌 | 하단 탭은 `src/app/(participant)/layout.tsx`에 둔다. 주최자·관리자 화면은 각자 layout 사용 → 루트 `layout.tsx` 변경 최소화 |

---

## 5. 추가 협의할 기술 사항

| # | 항목 | 제안 |
|---|---|---|
| a | 패키지 | `@supabase/supabase-js`, `@supabase/ssr`(Codex), `vitest`(dev, 판정 모듈 경계 테스트 — v0.3 9장 5번)를 하나의 `chore` PR로 추가 |
| b | 환경변수 이름 | 현재 `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. `moit-dev`가 새 키 방식(publishable / secret)이면 이름을 맞춰 수정 |
| c | 네이버 API | Claude 담당자가 NAVER Cloud 앱 1개(Dynamic Map + Geocoding) 발급. Client ID는 공개용(`NEXT_PUBLIC_NAVER_MAP_CLIENT_ID`), Client Secret은 서버 Geocoding용(`NAVER_MAP_CLIENT_SECRET`), 비밀 값은 개인 메시지로 전달. 지도 지역 검색(F2)도 지역명→좌표가 필요 → Geocoding 서버 함수를 공용(`src/lib/shared/`)으로 두거나 2-e 지역 기본 좌표로 대체 중 결정 |
| d | 연령 정책 | 주점·호프 포스터 대부분 연령 표기 없음 → `age_policy='unknown'`이면 대부분 '확인 필요'로 빠짐. 제안: 목록에서는 `eligible` + '연령 확인 필요' 배지로 노출, 내부 신청만 차단(안전 원칙 유지) |
| e | 자격 불일치 행사 표시 (5.1 "팀 합의 필요") | '참여 가능한 행사만' OFF: 흐리게 + 이유 표시 / ON: 제외 |
| f | UI_GUIDE | 하단 탭, 행사 카드, 배지(홍보·광고·확인 필요·인증 필요) 디자인을 이번 주 안에 공동 확정 |

---

## 6. 확정 순서 제안

1. 이 회신을 반영해 v1.0 후보로 `docs/DATA_CONTRACT.md` 교체 PR (Codex) → 양측 승인
2. 패키지·환경변수 `chore` PR (공동)
3. migration + `src/types` + `src/lib/supabase` + 공용 서버 함수 PR → 리뷰 후 개발 DB에 1회 적용 (Codex)
4. 그동안 Claude: `UI_GUIDE` 초안, 판정 모듈 설계(타입 확정 후 구현), `DEVELOPMENT_RULES` 갱신 PR
