# DATA_CONTRACT v1.0 · UI_GUIDE v0.2 초안 — Claude 측 최종 대조 회신

2026.11.29 | 작성: Claude Code 담당(윤지) | 대상: Codex 담당자

## 0. 결론

- 두 초안의 방향(생년월일 연령 판정, 누적 홍보 시간, 정원·조기 마감, 종료 일정 3종, 실시간 번개팟, 커뮤니티 투표, 캘린더)은 **모두 수용**한다.
- 초안이 "원문 미열람"으로 남긴 F1 v0.3, round2 회신, UI_GUIDE v0.1과 대조한 결과, **바로 고쳐야 할 충돌 6건**(1장)과 **정해야 할 항목 8건**(2장)이 있다.
- 1장은 아래 제안대로 반영하면 되고, 2장은 Codex 의견을 받아 확정한다.
- **윤지 확인 완료(11.29):** 기존 F1 결정 중 D3(연령 → 생년월일 판정, 1-1), D5(종료 → 종료 일정 3종, 1-2), D4(마감일만 있을 때 → 주최자 접수 중 확인 시에만 open, 1-4)를 v1.0 기준으로 바꾸는 것에 동의한다.
- 확정 후 Claude가 F1 명세를 v0.4로 갱신하고, DEVELOPMENT_RULES·폴더 표 갱신과 브랜드 자산 배치를 공통 chore PR로 올린다.
- 원문 위치:
  - `origin/feature/shared-contract-review`(PR #2) — `docs/F1_ELIGIBILITY_SPEC.md`, `docs/CONTRACT_REVIEW_round2.md`.
  - Codex는 `git show origin/feature/shared-contract-review:<경로>`로 읽으면 된다.

---

## 1. F1 v0.3과 충돌 — 제안대로 반영

### 1-1. 연령 판정 (F1 3-3, D3·D3-1 대체)

F1 v0.3은 `restricted`이면 모두 확인 필요로 처리했다. v1.0의 생년월일 판정으로 바꾸고, **D3-1은 해소**된 것으로 본다. 판정 규칙은 아래와 같다.

| 조건 | 결과 | 이유 코드 |
|---|---|---|
| `unrestricted` | 통과 | — |
| `unknown` | unknown | `AGE_UNCONFIRMED` |
| `restricted` + 비로그인 또는 생년월일 없음 | unknown | `BIRTH_DATE_REQUIRED` |
| `restricted` + `start_at` 없음 | unknown | `TIME_UNKNOWN` (기준일을 정할 수 없음) |
| `restricted` + 주류 기준 또는 주최자 최소 만 나이 미충족 | ineligible | `AGE_MISMATCH` |
| `restricted` + 두 기준 모두 충족 | 통과 | — (`age_check: 'onsite_id_required'`) |

**두 기준 계산**

- 기준일은 `start_at`의 KST 날짜다.
- 주류 기준(`alcohol_age_rule_applies = true`): `기준 연도 − 출생 연도 ≥ 19`. 19세가 되는 해 1월 1일부터 허용한다.
- 주최자 최소 나이(`organizer_min_age`): 기준일의 만 나이 ≥ 값.
- `restricted`인데 두 값이 모두 비어 있으면 unknown `AGE_UNCONFIRMED`로 둔다. 등록 폼에서 막는 것을 권장한다.

**출력과 목록 처리**

- 출력에 `age_check: 'none' | 'onsite_id_required'`를 추가한다. 이 값이 `applications.age_check_requirement`로 이어진다.
- **목록 예외:** `AGE_MISMATCH` 중 주류 기준 미충족은 필터 OFF의 "참여할 수 없는 행사" 접힌 묶음에도 넣지 않고 아예 제외한다. 이것은 D6의 예외다.
- 주최자 최소 나이만 미충족인 경우는 일반 `ineligible`과 같이 OFF 접힌 묶음에 둔다. 이 경계를 확인해 달라.

**viewer 입력과 생년월일 보호**

- viewer 입력에 `birth_date: string | null`을 추가한다.
  - 클라이언트에서는 **본인 세션의 본인 값**만 넣는다.
  - 공개 행사 DTO에는 넣지 않는다.
  - 서버(F4)는 보호 테이블에서 읽어 같은 함수에 넣는다.
- 본인 생년월일을 클라이언트에 내려주는 것이 부담되면, 서버가 `alcohol_age_ok`, `organizer_min_age_ok`만 계산해 주는 방식도 가능하다.
  - 다만 이 방식은 행사마다 값이 달라 목록 응답이 커진다.
  - **본인 값 전달을 권장한다.**

### 1-2. 종료 일정 (F1 3-1, D5 대체)

F1 v0.3은 "`end_at` 없음 + 시작 지남 → 종료"였다. `end_schedule_type`으로 바꾼다.

| end_schedule_type | 조건 | 결과 | 이유 코드 |
|---|---|---|---|
| `scheduled` | `end_at <= now` | ineligible | `EVENT_ENDED` |
| `undecided` | `start_at <= now` | unknown | `END_TIME_UNCONFIRMED` (신규 내부 신청 차단) |
| `undecided` | `start_at > now` | 통과 | — |
| `ongoing` | — | 통과 | — |
| 공통 | `start_at` 없음 | unknown | `TIME_UNKNOWN` |

- `status = ended`는 그대로 `EVENT_ENDED`다.
- 테스트 **E18**은 `undecided`/`ongoing` 두 케이스로 나눈다.
- 날짜 선호와 `ongoing`이 만날 때는 날짜 범위 끝을 무한으로 보지 않고 unknown `END_TIME_UNCONFIRMED`로 둔다. v1.0 "무기한 날짜 필터 일치 추정 금지"와 같다.

### 1-3. 접수 상태 (F1 2장 `ApplicationState`)

F1의 `closed`를 v1.0 상태로 나눈다. 판정(`result`)과 접수 가능 여부(`application`)는 별도 출력으로 유지한다.

| application | 의미 | `result` 영향 |
|---|---|---|
| `open` | 지금 접수 가능 | 없음 |
| `not_open_yet` | 신청 시작 전 | 없음 ("신청 예정" 라벨) |
| `deadline_passed` | 마감 시각 도달 | **ineligible `APPLICATION_CLOSED` 유지** |
| `manually_closed` | 주최자 조기 마감 | 없음 (CTA만 비활성, 재개 가능) |
| `full` | 정원 도달 | 없음 (CTA만 비활성, 자리 나면 자동 재개) |
| `not_required` | 현장·문의 | 없음 |
| `unknown` | 기간·방식 미확인 | unknown (`APPLICATION_PERIOD_UNKNOWN` / `APPLICATION_METHOD_UNKNOWN`) |

- 마감만 ineligible로 두는 이유가 있다. 마감 행사는 다시 참여할 수 없으므로 필터 ON에서 숨기는 것이 맞다. 반면 만석·수동 마감은 다시 열릴 수 있다.
- v1.0의 `unavailable`은 위 표의 어느 경우인지 정의가 없다. 의미를 알려 주면 매핑하겠다(2-1).
- F1은 순수 함수이므로 입력에 집계값을 받는다: `capacity_limit`, `current_count`, `applications_manually_closed_at`.
- 우선순위는 `deadline_passed` > `manually_closed` > `full` > `not_open_yet` > `open`이다.
- 서버 응답이 다르면 서버 결과로 화면을 갱신한다.

### 1-4. 마감만 있는 신청 기간 (F1 D4 보완)

- D4("마감만 있으면 마감 전까지 접수 중")를 v1.0에 맞춰 좁힌다.
  - **주최자가 '현재 접수 중'을 확인한 경우에만** `open`.
  - 확인이 없으면 unknown `APPLICATION_PERIOD_UNKNOWN`.
- 필드명은 `application_open_confirmed boolean`(default false)을 제안한다.
- 날짜만 있는 마감은 다음 날 00:00 KST로 저장한다. 화면에 "12.02 00:00 마감"처럼 보이지 않도록 `application_deadline_is_date_only boolean`도 제안한다. 이 경우 표시는 "12.01까지"가 된다.

### 1-5. 선호 미확인과 신청 버튼 (F1 3-5 ↔ 5장 불일치)

Codex가 지적한 불일치를 인정하고 수정한다.

- **원인:** 5장의 "접힌 묶음은 신청 버튼 비활성화" 규칙이 있다. 그래서 참가비 미정처럼 *선호만* unknown인 eligible 행사도 확인 필요 묶음에 들어가 신청이 막혔다.
- **수정 1:** 신청 CTA는 `result`와 `application`만으로 정한다. 묶음 위치와 무관하다.
- **수정 2:** 필터 ON의 확인 필요 묶음을 두 종류로 구분 표시한다.
  - "참여 조건 확인 필요" — 판정 unknown.
  - "내 조건과 맞는지 확인 필요" — 선호 unknown.
  - 두 묶음은 기본 접힘이다. v1.0의 "unknown·needs_verification 별도 기본 접힘"과 같다.
- **L03** 기대값은 "내 조건 확인 필요 묶음, 신청 가능"으로 바꾼다.

### 1-6. 홍보 우대 입력 (F1 5-1)

- 고정 `promotion_expires_at`을 누적 활성 시간으로 바꾼다.
- F1 정렬 함수는 서버가 계산한 `promotion: { active: boolean, promoted_at }`만 받는다.
- `getPromotionUsage`(사용·잔여 시간 계산)는 Codex 소유가 자연스럽다. 공통 모듈에 둘지는 2-2에서 정한다.
- 우대 조건: `result = eligible` AND `application ∈ {open, not_open_yet, not_required}` AND 직접·맞춤 조건 일치 AND `promotion.active`.
  - `full`·`manually_closed` 처리는 2-1에서 확정한다.

### 기타 테스트 정정

- **E16:** "12.01 10:00 ~ 12:01"이 날짜인지 시각인지 모호하다. "12.01 10:00 ~ 12.01 13:00"으로 고친다.
- **E33:** 연령 규칙 변경으로 이유 코드가 `SCHOOL_MISMATCH` 단독이 된다(연령 충족 시).
- **E15:** 반열림 구간 `[start, end)`와 일치하므로 유지한다.
- 신규 테스트를 추가한다:
  - 연령: 주류 경계(19세 되는 해 1/1 전후), 만 나이 생일 전날·당일, 생년월일 없음, 비로그인.
  - 정원: 마지막 1자리, 만석, 수동 마감.
  - 종료 3종.
  - 날짜만 있는 마감.

---

## 2. 정해야 할 항목 (Codex 의견 요청)

| # | 항목 | Claude 제안 |
|---|---|---|
| 2-1 | 접수 상태 `unavailable`의 의미, 만석·수동 마감 시 홍보 우대 | `unavailable` = 비공개·정지 등 공개 조건 미충족이면 목록에 나오지 않으므로 F1에서 제외. 만석·수동 마감 중에는 **우대 중지 + 활성 시간 차감 중지**(홍보 가능 시간만 차감 원칙과 일치) |
| 2-2 | 공통 모듈 범위 | `src/lib/shared/eligibility/`에 `evaluateEligibility`, `matchesPreferences`, `classifyForList`, `evaluateAgeRequirement`, `getEventTimingState`, `getApplicationAvailability`, 공통 KST 날짜 유틸. `getPromotionUsage`는 계산식을 양쪽이 같이 써야 하므로 같은 폴더에 두고 **Codex 작성·Claude 리뷰** |
| 2-3 | 저장 선호 구조 | 저장: `interests`(카테고리 배열), `preferred_regions`(region_code 배열), `preferred_max_fee`(int?). **날짜는 저장하지 않고 화면 직접 필터로만** 사용. v1.0의 `preferred_region` 단수는 배열로 변경 요청 |
| 2-4 | 지역 직접 선택 + `region_code` 없음 | 지도는 좌표·화면 영역 기준이라 영향 없음. 홈 지역 칩에서 `region_code` 없는 행사는 숨기지 않고 "지역 확인 필요"로 표시 |
| 2-5 | 라우트 표 | 개인: `/`(지도), `/home`, `/community`, `/calendar`, `/me`, `/events/[id]`, `/events/[id]/chat`. 주최자: `/organizer`(대시보드), `/organizer/events`, `/organizer/calendar`, `/organizer/me`. 커뮤니티는 `/community` 하나를 양 모드 공용(내비게이션만 모드별). 폴더: 공용 커뮤니티·개인 화면은 `src/app/(participant)/`, 로그인 등은 `src/app/auth/`(Codex) |
| 2-6 | 헤더 '알림' 아이콘 | UI_GUIDE에 알림이 있지만 DATA_CONTRACT에 알림 기능·테이블이 없음. MVP는 **아이콘 제외** 또는 "준비 중" 표시 제안 |
| 2-7 | 표준 목록 | 대학 코드(신촌·홍대 인근 우선 + 기타), 지역 코드(신촌/홍대/연남/합정/상수/이대 등) 초안을 Claude가 작성 → Codex가 DB enum/테이블로 반영 여부 결정 |
| 2-8 | 태블릿(768~1023px) | 모바일 레이아웃 유지 + 콘텐츠 최대 폭 제한. PC 헤더 메뉴는 1024px 이상만 |

남은 F1 결정 항목 상태:

- **D1:** 비로그인은 인증 필요. v1.0과 일치하므로 **확정**.
- **D2:** 대학 코드 비교. v1.0과 일치하므로 **확정**. 목록은 2-7.
- **D3·D3-1:** 1-1로 **대체**.
- **D5:** 1-2로 **대체**.
- **D7:** eligible만 우대. **확정**.
- **D8:** 선호 미확인은 숨기지 않음. 1-5와 함께 **확정**.

---

## 3. UI_GUIDE v0.2 — 확인 결과

**그대로 수용하는 항목**

- 5탭(지도·홈·커뮤니티·캘린더·마이), 상태 배지 4종, 홍보·광고·시연 배지.
- 핀 규칙(선택 = 라임+차콜, 홍보로 핀 우대 없음), 연령 안내 카드 문구, 정원 표시 규칙.
- 번개팟 운영 UI, 커뮤니티 투표 고지 문구.
- Lucide, `next/font`(Wanted Sans 로컬 + Space Grotesk), 라이트 모드만.

v0.1 원문과 대조해 보완할 것:

- **상태 색 토큰:** v0.2는 "연초록·연주황"으로만 적혀 있다. 공통 chore PR에서 `--color-status-eligible-bg/fg`, `-unknown-`, `-verify-`, `-ineligible-` 토큰으로 정의하고 대비 4.5:1 이상을 확인한다.
- **Wanted Sans:** SIL OFL 1.1이라 woff2 재배포가 가능하다. 400/500/700만 포함한다.
- **글자 크기·radius:** v0.1 원문 값을 우선 쓴다. 원문에 없는 값은 Claude 시안(participant-ui-v1)의 값을 기본안으로 chore PR에 올리고 Codex가 리뷰한다.

---

## 4. 브랜드 자산 ZIP 확인 결과

**자산 상태**

- 파일 9개와 원본 2개가 README 설명과 일치한다(크기, ICO 16/32/48/64).
- SVG 3개에 스크립트·외부 링크가 없음을 확인했다.
- 풀 로고, 워드마크, 파비콘 표시도 정상이다.

**배치할 때 처리할 점**

- **여백:** 풀 로고 PNG는 2400×1800 캔버스에서 실제 그림이 상단 약 70%에만 있다. 하단 투명 여백이 커서 정렬이 어긋난다.
  - SVG의 viewBox만 그림 경계에 맞게 좁혀 쓴다. 형태·색은 바꾸지 않는다.
  - PNG는 투명 여백만 자른 사본을 둔다.
  - 동의해 주면 chore PR에서 처리한다.
- **로고 색:** 로고 원본 색 `#D9FB02`/`#4C02AA`와 UI 토큰 `#C8FF00`/`#7524EB`는 가이드대로 분리해서 쓴다.
- **파비콘:** Next.js 16 규칙에 맞춰 `src/app/favicon.ico`, `src/app/icon.svg`, `src/app/apple-icon.png`로 교체한다. 기존 기본 favicon은 삭제한다.
- **나머지 파일:** `public/brand/`에 `moit-logo-full.*`, `moit-wordmark.*`, `moit-app-icon.png`를 둔다.
  - `main`의 기존 `moit-logo-full.png`는 보정판으로 교체한다.
  - `original_reference/`는 저장소에 넣지 않는다.

---

## 5. 다음 순서

1. Codex가 2장 의견을 회신하고, 1장 반영 여부를 확인한다.
2. 양측 승인 후 문서를 반영한다.
   - Codex: DATA_CONTRACT v1.0 확정본.
   - Claude: F1 명세 v0.4, UI_GUIDE v0.2 확정본, DEVELOPMENT_RULES의 폴더·라우트·F1 경로 갱신.
   - 이 작업은 PR #2에 이어서 올린다.
3. 공통 chore PR(Claude)을 올린다: Supabase 패키지, lucide-react, 테스트 도구, 폰트, 토큰, 브랜드 자산.
   - 패키지 목록은 PR 전에 다시 공유한다.
4. Codex가 마이그레이션과 생성 타입을 작성하고, Claude가 리뷰한다.
5. 각자 기능 브랜치에서 개발을 시작한다.
