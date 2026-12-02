# F1 참여 가능 행사 판정 규칙 명세 (v0.5)

**문서 정보**

- 작성: 개인 사용자 영역 담당(Claude Code). v0.3은 2026-11-28, v0.4·v0.5는 2026-11-30, v0.5 보완은 2026-12-01.
- 상태: **양측 합의본(문서)**. 코드 작성은 공통 설정 PR 병합 후 시작한다. 이 문서의 표를 그대로 단위 테스트로 옮긴다.
- 담당: 판정 모듈은 Claude가 작성하고, 수정할 때는 양측이 리뷰한다.
- 사용처:
  - 개인 사용자 화면의 목록·지도·상세(Claude)
  - F4 참가 신청 서버의 재검증(Codex)

**v0.5 보완 2** (Codex PR #7 검토 12.02, DATA_CONTRACT v1.0 대학·캠퍼스)

- 대학 전체 조건은 검증 소속의 상위 대학(캠퍼스면 그 상위 대학)과, 캠퍼스 한정 조건은 검증된 캠퍼스 코드와 비교한다. 대학만 검증되고 캠퍼스를 모르면 `UNIVERSITY_UNCONFIRMED`(3-2, E42~E47).
- 상하위 관계는 `evaluateEligibility(event, viewer, now, { universityParentOf })`로 서버가 카탈로그에서 만들어 넘긴다(F1은 DB에 접근하지 않음).

**v0.5 보완** (Codex 병합 전 검토 12.01 반영)

- `advance` + 채널 `none`은 유효하지 않은 조합이다. `open`이 되지 않고 `unknown`으로 막는다(3-4 순서 2b, E27c).
- 특정 지역을 고른 상태에서 지역 코드가 없으면, 필터 OFF + `ineligible`이어도 '참여할 수 없는 행사' 묶음과 회색 핀에 넣지 않는다. 직접 조건 `unknown` 분기를 OFF 참여 불가 분기보다 앞에 둔다(5장 순서 4·5, L14b).

**v0.5 변경 내용** (Codex 교차 검토 회신 11.30 반영)

- 8장 '남은 확인' 3건을 확정했다: 공통 유틸 위치, 필드명, 연령 기준일.
- 목록·공개 DTO에는 생년월일 원문을 넣지 않는다. 서버가 행사별 판정 결과와 현장 확인 여부를 계산해 내려준다(1-2).
- 신청 시작 ≥ 마감이면 `APPLICATION_PERIOD_UNKNOWN`으로 처리한다(3-4).
- 신청 버튼은 서버 공개·신청 가능 여부를 먼저 확인한다(3-5).
- 특정 지역을 선택했을 때 지역 코드가 없는 행사는 일치 목록과 지도 핀에서 뺀다(5장).
- 활성 홍보의 `active_until`(우대 종료·재조회 시각)은 필수다(2장, 5-1).

**v0.4 변경 내용**

DATA_CONTRACT v1.0 초안, `docs/CONTRACT_REVIEW_v1.0.md`, `docs/CONTRACT_REVIEW_v1.0_REPLY.md`(PM 최종 회신)를 반영했다.

- 연령: 생년월일로 판정한다. 주류 기준과 주최자 최소 나이를 나눠서 본다. D3·D3-1을 대체한다.
- 종료 일정: `end_schedule_type`을 쓴다. D5를 대체한다.
- 접수 상태: 6종으로 나누고 정원 기준을 반영한다.
- 마감일만 있는 경우: 주최자가 접수 중이라고 확인해야 열린다. D4를 보완한다.
- 신청 버튼: 판정과 채널로 결정하며, 선호와는 분리한다.
- 홍보 우대: 누적 활성 시간 기준으로 바꾼다.
- 직접 선택한 지역과 코드 누락 처리, 저장 선호 구조를 정했다.

---

## 1. 구조

### 1-1. 모듈과 위치

| 위치 | 함수 | 작성 / 리뷰 |
|---|---|---|
| `src/lib/shared/eligibility/` | `evaluateEligibility`, `evaluateAgeRequirement`, `matchesPreferences`, `classifyForList`, `sortWithinGroup`, `getApplyAction` | Claude / Codex |
| `src/lib/shared/event-state/` (확정) | KST 날짜 변환, `getEventTimingState`, `getApplicationAvailability` | Claude / Codex. F1 모듈과 분리 |
| Codex 홍보 로직 | `getPromotionUsage`, 활성 구간 계산·검증 | Codex / Claude |

### 1-2. 원칙

- 모든 함수는 DB·네트워크를 쓰지 않는 **순수 함수**다. 현재 시각은 `now`로 주입한다.
- 공개 조건은 이 모듈이 아니라 Codex의 공개 조건 단일 함수·뷰가 걸러낸다. 공개 조건이란 승인, 공개, 정지, `data_scope`다. 이 모듈은 방어적으로 `status`만 한 번 더 본다.
- 서버에서 신청이 불가능한 상태는 서버 응답 `unavailable`로만 표현한다. 비공개, 정지, 취소, 종료 등이 여기에 해당한다. F1의 접수 상태 enum에는 넣지 않는다.
- 클라이언트 계산은 화면용이다. 권한의 근거는 F4 서버가 같은 함수로 다시 계산한 결과다.
- **판정은 서버에서 계산해 내려준다** (v0.5).
  - 목록·상세 API(Codex)가 세션의 이용자 정보로 `evaluateEligibility`를 실행한다.
  - 응답은 행사별 `result`, `reasons`, `application`, `age_check`만 담는다.
  - `hidden = true` 행사(주류 기준 미충족)는 응답에서 아예 뺀다.
  - **생년월일 원문은 목록·공개 DTO에 넣지 않는다.**
  - 클라이언트는 받은 판정 결과로 `matchesPreferences`, `classifyForList`, `sortWithinGroup`, `getApplyAction`만 실행한다.
  - 같은 모듈을 쓰므로 서버와 화면의 판정은 같다.
- 저장된 맞춤 조건과 화면에서 직접 고른 조건에는 같은 `matchesPreferences`를 **따로** 호출한다. 저장 조건은 필터 ON일 때만, 직접 조건은 항상 쓴다.

---

## 2. 입력과 출력 (TypeScript 형태 — 명세용)

```ts
type EligibilityResult = 'eligible' | 'needs_verification' | 'unknown' | 'ineligible';
// 화면 라벨: 참여 가능 / 인증 시 참여 가능 / 확인 필요 / 참여 불가

type ApplicationState =
  | 'open'             // 지금 신청 가능
  | 'not_open_yet'     // 신청 시작 전
  | 'deadline_passed'  // 마감 시각 도달
  | 'manually_closed'  // 주최자 조기 마감 (재개 가능)
  | 'full'             // 내부 신청 정원 도달 (자리 나면 자동 재개)
  | 'not_required'     // 현장 방문·주최자 문의
  | 'unknown';         // 방식·기간 미확인

interface EligibilityEvent {               // 공개 DTO에서 필요한 필드만
  status: 'active' | 'changed' | 'canceled' | 'ended';
  start_at: string | null;                 // ISO 8601
  end_at: string | null;
  end_schedule_type: 'scheduled' | 'undecided' | 'ongoing';
  eligibility: 'public' | 'students_only' | 'specific_university' | 'unknown';
  eligible_university: string | null;      // 표준 대학 코드
  age_policy: 'unrestricted' | 'restricted' | 'unknown';
  alcohol_age_rule_applies: boolean;
  organizer_min_age: number | null;        // 만 나이
  application_method: 'walk_in' | 'advance' | 'inquiry' | 'unknown';
  application_channel: 'internal' | 'external' | 'none' | 'unknown';
  application_start_at: string | null;
  application_deadline: string | null;     // 배타적 마감 시각
  application_deadline_is_date_only: boolean; // 날짜만 있는 마감 — 표시용 ("12.05까지")
  application_open_confirmed: boolean;     // 시작일 없이 '현재 접수 중' 주최자 확인 (필드명 v1.0 확정 시 맞춤)
  applications_manually_closed_at: string | null;
  capacity_limit: number | null;           // null = 제한 없음
  current_count: number | null;            // 내부 신청 submitted+accepted. 외부·현장은 null
  fee: number | null;
  category: string;
  region_code: string | null;
  promotion: {                             // 서버 계산값. 홍보 없음이면 null
    active: boolean;
    promoted_at: string;                   // 최초 홍보 신청 시각 (재개 시 갱신 안 함)
    active_until: string;                  // 필수: 예상 우대 종료 시각 또는 강제 재조회 시각 (v0.5)
  } | null;
}

interface Viewer {                         // 비로그인이면 null
  student_status: 'student' | 'non_student' | 'unknown';   // 자기 신고
  student_verified: boolean;                               // 서버 검증값
  verified_university: string | null;                      // 표준 대학 코드
  birth_date: string | null;               // 'YYYY-MM-DD'. 서버가 보호된 회원 정보에서 읽어 넣음. 응답·공개 DTO에 넣지 않음
}

interface EligibilityOutput {
  result: EligibilityResult;
  reasons: ReasonCode[];                   // 결과를 만든 이유 전부
  application: ApplicationState | null;    // 취소·종료 행사는 null
  age_check: 'none' | 'onsite_id_required';
  hidden: boolean;                         // true = 어떤 목록·지도에도 표시하지 않음 (주류 기준 미충족)
}

interface Preferences {                    // 비어 있는 조건은 검사하지 않음
  dateFrom?: string;                       // 'YYYY-MM-DD' KST — 직접 필터에서만 사용
  dateTo?: string;
  maxFee?: number;                         // 0 = 무료만
  categories?: string[];
  regions?: string[];                      // region_code
  query?: string;                          // 검색어 — 직접 필터에서만 사용
}

interface PreferenceOutput {
  match: 'match' | 'mismatch' | 'unknown';
  reasons: ReasonCode[];
}
```

**저장 선호** (회신 2-3)

- `profiles`에 `interests`(카테고리 배열), `preferred_regions`(지역 코드 배열), `preferred_max_fee`(int, nullable)를 둔다. **날짜는 저장하지 않는다.**
- 빈 배열이나 `null`은 조건을 설정하지 않은 것이다.
- `preferred_max_fee = 0`은 무료 행사만 보겠다는 뜻이다.

---

## 3. `evaluateEligibility` 판정 규칙

모든 규칙을 끝까지 검사해 이유를 모두 모은다. 결과는 그중 우선순위가 가장 높은 것으로 정한다. `reasons`는 3-1 → 3-4 순서로 담는다.

> **우선순위: `ineligible` > `unknown` > `needs_verification` > `eligible`**

### 3-1. 행사 상태·시간 (`getEventTimingState`)

| 조건 | 결과 | 이유 코드 |
|---|---|---|
| `status = canceled` | ineligible | `EVENT_CANCELED` |
| `status = ended` | ineligible | `EVENT_ENDED` |
| `start_at` 없음 | unknown | `TIME_UNKNOWN` |
| `scheduled` + `end_at` 없음 또는 `end_at <= start_at` (잘못된 데이터) | unknown | `TIME_UNKNOWN` |
| `scheduled` + `end_at <= now` | ineligible | `EVENT_ENDED` |
| `undecided` + `start_at <= now` | unknown | `END_TIME_UNCONFIRMED` |
| `undecided` + `start_at > now` | 통과 | — |
| `ongoing` | 통과 | — |
| `scheduled` + 그 외 (예정·진행 중) | 통과 | — |

- 시간 구간은 KST 반열림 `[start, end)`이다. 시작이 지났다는 것만으로 종료 처리하지 않는다.
- 종료·취소 행사는 `application = null`을 돌려준다.

### 3-2. 참여 대상 (대학생·학교)

자기 신고만으로는 인증으로 보지 않는다. 검증값과 자기 신고가 충돌하면 검증값이 우선이고, 화면에서 정정을 안내한다.

| eligibility | 이용자 상태 | 결과 | 이유 코드 |
|---|---|---|---|
| `public` | 누구나 | 통과 | — |
| `students_only` | 인증된 대학생 | 통과 | — |
| `students_only` | 미인증 + 자기 신고 `non_student` | ineligible | `STUDENT_REQUIRED` |
| `students_only` | 미인증 + `student`/`unknown`, 또는 비로그인 | needs_verification | `VERIFICATION_REQUIRED` |
| `specific_university` | `eligible_university` 없음 | unknown | `ELIGIBILITY_UNKNOWN` |
| `specific_university` | 인증 + 검증 대학 코드 없음 | unknown | `UNIVERSITY_UNCONFIRMED` |
| `specific_university` (대학 전체) | 인증 + 검증 소속의 대학(캠퍼스면 상위 대학) 일치 | 통과 | — |
| `specific_university` (캠퍼스 한정) | 인증 + 검증 캠퍼스 일치 | 통과 | — |
| `specific_university` (캠퍼스 한정) | 인증 + 대학만 검증(캠퍼스 미확인), 같은 대학 | unknown | `UNIVERSITY_UNCONFIRMED` |
| `specific_university` | 인증 + 그 외 불일치 (다른 대학, 같은 대학 다른 캠퍼스) | ineligible | `SCHOOL_MISMATCH` |
| `specific_university` | 미인증 + 자기 신고 `non_student` | ineligible | `STUDENT_REQUIRED` |
| `specific_university` | 미인증 + 그 외, 또는 비로그인 | needs_verification | `VERIFICATION_REQUIRED` |
| `unknown` | 누구나 | unknown | `ELIGIBILITY_UNKNOWN` |

- 대학 비교는 표준 대학 코드로 한다(D2). '기타' 코드끼리는 같은 학교로 보지 않는다. 비교할 때 '기타'는 코드 없음과 같이 처리한다.
- 대학생 인증(F11)이 없는 동안 `needs_verification`은 "인증 시 참여 가능(인증 기능 제공 예정)"으로 표시하고 내부 신청을 막는다.
- 시연용 인증은 운영자가 지정한 테스트 계정에서만 한다.

### 3-3. 연령 (`evaluateAgeRequirement`)

**기준일** = `max(start_at의 KST 날짜, now의 KST 날짜)`. 아직 시작하지 않은 행사는 시작일이고, 진행 중이거나 지속 운영 중인 행사는 오늘이다. 즉 첫 참여 가능일이다.

| 조건 | 결과 | 이유 코드 | hidden |
|---|---|---|---|
| `unrestricted` | 통과 | — | |
| `unknown` | unknown | `AGE_UNCONFIRMED` | |
| `restricted` + 주류 기준 없음 + 최소 나이 없음 | unknown | `AGE_UNCONFIRMED` | |
| `restricted` + 비로그인 또는 생년월일 없음 | unknown | `BIRTH_DATE_REQUIRED` | |
| `restricted` + `start_at` 없음 | unknown | `TIME_UNKNOWN` (3-1에서 이미 담김) | |
| `restricted` + 주류 기준 적용 + 미충족 | ineligible | `ALCOHOL_AGE_MISMATCH` | **true** |
| `restricted` + 주최자 최소 나이 미충족 | ineligible | `AGE_MISMATCH` | |
| `restricted` + 적용되는 기준 모두 충족 | 통과 | — | |

- **주류 기준:** `기준일의 연도 − 출생 연도 ≥ 19`. 19세가 되는 해의 1월 1일부터 충족한다.
- **주최자 최소 나이:** 기준일의 만 나이(생일 기준)가 `organizer_min_age` 이상이어야 한다.
- 두 기준이 모두 적용되면 **둘 다** 충족해야 한다. 미충족 기준이 둘이면 이유도 둘 다 담는다.
- `age_check`:
  - `restricted`이고 연령 판정이 통과하면 `onsite_id_required`다.
  - 그 외에는 `none`이다.
  - 다른 조건 때문에 최종 결과가 eligible이 아니어도 값은 그대로 둔다.
- **목록 예외(D6 예외, 회신 1-1):** `ALCOHOL_AGE_MISMATCH`이면 `hidden = true`다.
  - 필터 ON/OFF와 관계없이 홈·지도·목록 어디에도 나오지 않는다. 회색 핀, 접힌 묶음, 홍보 노출도 없다.
  - 주최자 최소 나이만 미충족(`AGE_MISMATCH`)인 경우는 일반 참여 불가와 같다(OFF에서 하단 접힌 묶음).
- 생년월일이 없거나 비로그인인 경우를 미충족으로 추측하지 않는다.
- 자기 입력 생년월일은 본인 확인이나 성인 인증이 아니다. 실제 확인은 현장 신분증으로 한다.

### 3-4. 신청 방식·기간·정원 (`getApplicationAvailability`)

먼저 방식과 기간이 유효한지 본다. 유효한 사전 신청에만 아래 우선순위를 적용한다.

> **`deadline_passed` → `manually_closed` → `not_open_yet` → `full` → `open`**

| 순서 | 조건 | application | 결과 | 이유 코드 |
|---|---|---|---|---|
| 1 | `walk_in`, `inquiry` | `not_required` | 통과 | — |
| 2 | 방식 `unknown` | `unknown` | unknown | `APPLICATION_METHOD_UNKNOWN` |
| 2b | `advance` + 채널 `none` (유효하지 않은 조합) | `unknown` | unknown | `APPLICATION_METHOD_UNKNOWN` (신청 차단, 이후 계산 안 함) |
| 3 | `advance` + 채널 `unknown` | (4 이하로 계속 계산) | unknown | `APPLICATION_METHOD_UNKNOWN` |
| 4 | `advance` + 마감 없음 (시작 유무 무관) | `unknown` | unknown | `APPLICATION_PERIOD_UNKNOWN` |
| 4b | `advance` + `application_start_at >= application_deadline` (잘못된 기간) | `unknown` | unknown | `APPLICATION_PERIOD_UNKNOWN` (신청 차단) |
| 5 | `advance` + `application_deadline <= now` | `deadline_passed` | ineligible | `APPLICATION_CLOSED` |
| 6 | `advance` + 시작 없음 + `application_open_confirmed = false` | `unknown` | unknown | `APPLICATION_PERIOD_UNKNOWN` |
| 7 | `applications_manually_closed_at` 있음 | `manually_closed` | 통과 | — |
| 8 | `application_start_at > now` | `not_open_yet` | 통과 | — |
| 9 | 채널 `internal` + `capacity_limit` 있음 + `current_count >= capacity_limit` | `full` | 통과 | — |
| 10 | 그 외 | `open` | 통과 | — |

**마감 시각**

- 마감은 마감 시각에 도달하면 적용된다(`deadline <= now`).
- 날짜만 있는 마감은 다음 날 00:00 KST로 저장한다. 표시 방법은 DATA_CONTRACT 확정 필드를 따른다.
- 명시된 24:00도 다음 날 00:00이다.

**결과에 영향을 주지 않는 상태**

- `manually_closed`, `full`, `not_open_yet`은 결과를 바꾸지 않는다. 다시 열리거나 곧 열리기 때문이다. 신청 버튼만 바뀐다(3-5).
- 정원 검사는 **내부 신청**에만 한다. 외부·현장의 모르는 인원은 0명이나 만석으로 바꾸지 않는다.

### 3-5. 신청 버튼 (`getApplyAction`)과 F4 서버

신청 버튼은 **판정 결과, 접수 상태, 채널**로만 정한다. 목록에서 어느 묶음에 들어갔는지나 탐색 선호와는 관계없다(회신 1-5).

**맨 먼저 확인하는 것 (v0.5)**

- 서버가 내려준 공개·신청 가능 여부(`availability`)를 확인한다.
- `unavailable`이면 다른 조건과 관계없이 버튼을 비활성화하고 "지금은 신청할 수 없어요"라고 표시한다.
  - 해당하는 경우: 비공개 전환, 정지, 재검수 중, 서버 오류 등
- 화면을 오래 열어 두어 상태가 바뀐 경우에는 서버 응답으로 갱신한다.

| 상황 | 버튼 |
|---|---|
| 결과 `ineligible` | 비활성 + 이유 문구 |
| 결과 `needs_verification` | 비로그인 → "로그인하기". 로그인 → "대학생 인증 후 신청 가능(제공 예정)" 비활성 |
| 결과 `unknown` | 비활성 "참여 조건 확인 필요". 외부 링크·SNS가 있으면 "공식 안내 보기" |
| eligible + `not_required` | `walk_in` "현장 방문 행사예요" 안내, `inquiry` "주최자에게 문의하기"(SNS 링크) |
| eligible + `not_open_yet` | 비활성 "MM.DD HH:mm 신청 시작" |
| eligible + `manually_closed` | 비활성 "신청이 마감되었어요" |
| eligible + `full` | 비활성 "정원 마감" |
| eligible + `open` + `external` | "공식 신청 링크로 이동"(`application_url`) |
| eligible + `open` + `internal` | "참가 신청하기". `age_check = onsite_id_required`이면 연령 안내 동의 후 "조건부 참가 신청하기" |

**F4 내부 신청 허용 조건 (Codex)**

- 판정 조건: `result = eligible` AND `application = open` AND `application_method = advance` AND `application_channel = internal`.
- 서버 전용 검사:
  - 공개 조건과 세션
  - 중복 신청, 본인 행사 신청 금지
  - 정원(행사 단위 잠금)
  - 연령 안내 동의(`age_notice_acknowledged_at`)
- 탐색 선호는 **보지 않는다.**
- 서버 결과가 화면과 다르면 화면을 서버 결과로 갱신한다.

---

## 4. `matchesPreferences` 규칙

설정하지 않은 조건은 검사하지 않는다. 결과는 다음 순서로 정한다.

- 하나라도 `mismatch`면 `mismatch`.
- 아니면 하나라도 `unknown`이면 `unknown`.
- `reasons`는 날짜 → 예산 → 카테고리 → 지역 → 검색어 순서로 담는다.

| 조건 | 규칙 | 결과 |
|---|---|---|
| 날짜 (공통) | 범위 = KST `[dateFrom 00:00, dateTo 다음 날 00:00)` | |
| 날짜 + `start_at` 없음 | 판단 불가 | unknown `TIME_UNKNOWN` |
| 날짜 + `scheduled` | 행사 `[start_at, end_at)`과 범위가 겹치면 match | match / `DATE_MISMATCH` |
| 날짜 + `undecided`·`ongoing` (회신 1-2) | 범위 끝 ≤ `start_at` → mismatch. `start_at`이 범위 안 → match. 범위 시작 > `start_at` → unknown | match / `DATE_MISMATCH` / unknown `END_TIME_UNCONFIRMED` |
| 예산 | `fee <= maxFee` (무료 0 포함) | match / `OVER_BUDGET` |
| 예산 + `fee` 없음 | 판단 불가 (모름은 무료가 아님) | unknown `FEE_UNKNOWN` |
| 카테고리 | 목록에 포함 | match / `CATEGORY_MISMATCH` |
| 지역 | `region_code`가 목록에 포함 | match / `REGION_MISMATCH` |
| 지역 + `region_code` 없음 | 판단 불가 | unknown `REGION_UNKNOWN` |
| 검색어 | 제목·주최·장소에 포함 (공백 무시, 대소문자 무시) | match / `QUERY_MISMATCH` |

- 지도는 뷰포트 좌표로 조회한다. 좌표가 없는 행사는 지도에 핀을 만들지 않는다.
- 지도에서도 지역 칩을 직접 고르면 위 지역 규칙을 같게 적용한다.

---

## 5. `classifyForList` — 목록·지도 묶음

입력:

- `EligibilityOutput`
- 직접 조건 결과 `direct: PreferenceOutput`
- 저장 조건 결과 `saved: PreferenceOutput`
- `filterOn`

위에서부터 처음 맞는 줄을 적용한다.

| 순서 | 필터 | 조건 | 묶음 | 지도 핀 |
|---|---|---|---|---|
| 1 | ON/OFF | `hidden` (주류 기준 미충족) | **숨김** | 없음 |
| 2 | ON/OFF | 직접 조건 `mismatch` | **숨김** | 없음 |
| 3 | ON | 판정 `ineligible` 또는 저장 조건 `mismatch` | **숨김** | 없음 |
| 4 | ON/OFF | 직접 조건 `unknown` (예: 지역 코드 없음) | **선택 조건 확인 필요** (접힘, 일치 목록에서 제외) | **없음** (v0.5) |
| 5 | OFF | 판정 `ineligible` | **참여할 수 없는 행사** (맨 아래 접힘, D6) | 회색 |
| 6 | ON | 판정 `unknown` 또는 저장 조건 `unknown` | **확인 필요** (접힘) | 흰 배경 + ? |
| 7 | ON | 판정 `needs_verification` | **인증 시 참여 가능** (접힘) | 흰 배경 + 방패 |
| 8 | ON | 판정 `eligible` | **참여 가능** (본 목록) | 퍼플 |
| 9 | OFF | 그 외 | **전체 목록** (판정 배지 표시) | 판정 핀 |

**묶음 안 표시**

- **확인 필요** 묶음에서는 이유 문구로 두 경우를 구분한다(회신 1-5).
  - 참여 조건 미확인: "참여 조건 확인 필요"
  - 내 조건 미확인: "내 조건과 맞는지 확인 필요(참가비 미정 등)"
- 신청 버튼은 묶음과 관계없이 3-5를 따른다.

**홈 지역 선택**

- '전체 지역'은 지역 조건을 설정하지 않은 상태다. 지역 코드가 없는 행사도 본 목록에 나온다.
- 특정 지역을 고르면 지역 코드가 없는 행사는 4번 묶음으로 간다(회신 2-4). 판정이 `ineligible`이어도 같다. 필터 OFF여도 '참여할 수 없는 행사' 묶음과 회색 핀에 넣지 않는다(v0.5 보완, L14b).

**지도 핀**

- 1~4번(숨김, 선택 조건 확인 필요)을 뺀 행사는 묶음이 접혀 있어도 판정 핀을 보인다. 5번은 회색 핀이다.
- 좌표가 없는 행사는 핀을 만들지 않는다.
- 선택된 핀은 라임 + 차콜 외곽선이다. 홍보는 핀에 우대가 없다.

### 5-1. 정렬과 홍보 우대 (`sortWithinGroup`)

1. **홍보 우대**는 다음 조건을 모두 만족할 때만 적용한다.
   - 묶음: 본 목록(8번), 또는 OFF 전체 목록(9번) 안의 eligible 행사.
   - 판정: `result = eligible`.
   - 접수 상태: `application ∈ {open, not_open_yet, not_required}`.
   - 홍보 상태: `promotion.active = true` AND `now < active_until`.
   - 위치: 홈 카테고리 목록과 지도 하단 목록에서만 적용한다.
2. 우대 행사는 `promoted_at` 최신순으로 먼저 놓는다. 일시정지 후 재개해도 `promoted_at`은 바뀌지 않는다.
3. 그다음은 일반 행사를 `start_at` 오름차순으로 놓는다. `start_at`이 없으면 맨 뒤다.
4. 동률은 `id`로 고정한다.

**우대하지 않는 경우**

- `unknown`·`needs_verification`·`ineligible` 판정, `full`·`manually_closed`·`deadline_passed` 상태.
- 만석과 수동 마감 중에는 서버도 홍보를 일시정지한다(회신 2-1). 화면은 방어적으로 한 번 더 제외한다.

**만료 갱신**

- 화면은 목록에 있는 `active_until` 중 가장 이른 시각에 목록을 다시 정렬하거나 다시 조회한다.
- 이렇게 해서 오래 열어 둔 화면에서도 만료된 홍보를 우대하지 않는다.

---

## 6. 이유 코드와 화면 문구

| 코드 | 화면 문구 |
|---|---|
| `EVENT_CANCELED` | 취소된 행사예요 |
| `EVENT_ENDED` | 종료된 행사예요 |
| `TIME_UNKNOWN` | 행사 일시가 확인되지 않았어요 |
| `END_TIME_UNCONFIRMED` | 종료 일정이 아직 정해지지 않았어요 |
| `STUDENT_REQUIRED` | 대학생만 참여할 수 있어요 |
| `VERIFICATION_REQUIRED` | 대학생 인증 후 참여할 수 있어요 |
| `SCHOOL_MISMATCH` | ○○대학교 학생만 참여할 수 있어요 |
| `UNIVERSITY_UNCONFIRMED` | 인증된 학교 정보가 확인되지 않았어요 |
| `ELIGIBILITY_UNKNOWN` | 참여 대상이 확인되지 않았어요 |
| `AGE_UNCONFIRMED` | 연령 기준이 확인되지 않았어요 |
| `BIRTH_DATE_REQUIRED` | 생년월일을 입력하면 참여 가능 여부를 알려 드려요 |
| `AGE_MISMATCH` | 주최자가 정한 연령 기준(만 N세 이상)에 맞지 않아요 |
| `ALCOHOL_AGE_MISMATCH` | (화면에 표시하지 않음 — 행사 자체를 숨김) |
| `APPLICATION_METHOD_UNKNOWN` | 참여 방법이 확인되지 않았어요 |
| `APPLICATION_PERIOD_UNKNOWN` | 신청 기간이 확인되지 않았어요 |
| `APPLICATION_CLOSED` | 신청이 마감되었어요 |
| `DATE_MISMATCH` | 선택한 날짜와 맞지 않아요 |
| `OVER_BUDGET` | 설정한 예산보다 참가비가 높아요 |
| `FEE_UNKNOWN` | 참가비가 확인되지 않았어요 |
| `CATEGORY_MISMATCH` | 선택한 카테고리가 아니에요 |
| `REGION_MISMATCH` | 선택한 지역이 아니에요 |
| `REGION_UNKNOWN` | 행사 지역이 확인되지 않았어요 |
| `QUERY_MISMATCH` | (화면에 표시하지 않음) |

접수 상태 라벨은 이유 코드와 섞지 않는다.

| 접수 상태 | 라벨 |
|---|---|
| `not_open_yet` | 신청 예정 (MM.DD 시작) |
| `open` | 신청 중 |
| `deadline_passed` | 신청 마감 |
| `manually_closed` | 신청 마감 |
| `full` | 정원 마감 |
| `not_required` | 현장 방문 / 주최자 문의 |

**코드 변경 내역**

- v0.3 대비 삭제: `AGE_RESTRICTED`.
- v0.3 대비 추가: `END_TIME_UNCONFIRMED`, `UNIVERSITY_UNCONFIRMED`, `BIRTH_DATE_REQUIRED`, `AGE_MISMATCH`, `ALCOHOL_AGE_MISMATCH`, `REGION_MISMATCH`, `QUERY_MISMATCH`.
- DATA_CONTRACT v1.0 이유 코드 목록에 위 이름으로 반영을 요청한다.

---

## 7. 테스트 케이스

### 공통 기준값

**기준 시각**

- `now` = 2026-12-01 12:00 (KST) = `2026-12-01T03:00:00Z`.

**기본 행사 B** (모두 KST)

| 항목 | 값 |
|---|---|
| 상태·일정 | `status=active`, `end_schedule_type=scheduled`, 행사 12.06 18:00 ~ 21:00 |
| 참여 대상·연령 | `eligibility=public`, `age_policy=unrestricted`, `alcohol_age_rule_applies=false`, `organizer_min_age=null` |
| 신청 방식 | `application_method=advance`, `application_channel=internal`, `application_open_confirmed=false` |
| 신청 기간 | 신청 11.20 00:00 ~ 12.06 00:00(배타), 수동 마감 없음 |
| 정원 | `capacity_limit=null`, `current_count=0` |
| 기타 | 참가비 5,000원, 카테고리 `performance`, 지역 `sinchon`, 홍보 없음 |

**이용자**

생년월일을 따로 적지 않은 이용자는 모두 2000-03-01생이다.

| 기호 | 상태 |
|---|---|
| `ANON` | 비로그인 (`null`) |
| `V연세` | 인증된 대학생, 검증 대학 `yonsei` |
| `V?` | 인증된 대학생, 검증 대학 코드 없음 |
| `S` | 자기 신고 대학생, 미인증 |
| `N` | 자기 신고 비대학생, 미인증 |
| `U` | 자기 신고 모름, 미인증 |
| `U-NB` | U와 같고 생년월일 없음 |
| `V연세·N` | 인증된 연세대 학생인데 자기 신고는 비대학생(충돌) |

### 7-1. `evaluateEligibility`

표에 적힌 항목만 기본 행사 B에서 바꾼다. `age_check`는 적지 않으면 `none`, `hidden`은 적지 않으면 false다.

**참여 대상**

| ID | 바꾼 항목 | 이용자 | result | reasons | application |
|---|---|---|---|---|---|
| E01 | — | U | eligible | — | open |
| E02 | 대학생만 | V연세 | eligible | — | open |
| E03 | 대학생만 | S | needs_verification | VERIFICATION_REQUIRED | open |
| E04 | 대학생만 | N | ineligible | STUDENT_REQUIRED | open |
| E05 | 대학생만 | ANON | needs_verification | VERIFICATION_REQUIRED | open |
| E06 | 대학생만 | V연세·N | eligible (프로필 정정 안내) | — | open |
| E07 | 특정 학교 = yonsei | V연세 | eligible | — | open |
| E08 | 특정 학교 = sogang | V연세 | ineligible | SCHOOL_MISMATCH | open |
| E09 | 특정 학교 = yonsei | S (자기 신고 연세) | needs_verification | VERIFICATION_REQUIRED | open |
| E10 | 특정 학교 = yonsei | N | ineligible | STUDENT_REQUIRED | open |
| E11 | 특정 학교, 학교 코드 없음 | V연세 | unknown | ELIGIBILITY_UNKNOWN | open |
| E12 | 참여 대상 unknown | V연세 | unknown | ELIGIBILITY_UNKNOWN | open |
| E41 | 특정 학교 = yonsei | V? | unknown | UNIVERSITY_UNCONFIRMED | open |
| E42 | 특정 학교 = yonsei (대학 전체) | V연세 미래캠 (`yonsei_mirae` → `yonsei`) | eligible | — | open |
| E43 | 특정 학교 = `yonsei_mirae` (캠퍼스 한정) | V연세 (대학만 검증) | unknown | UNIVERSITY_UNCONFIRMED | open |
| E44 | 특정 학교 = `yonsei_mirae` | V연세 미래캠 | eligible | — | open |
| E45 | 특정 학교 = `yonsei_mirae` | V연세 서울캠 (`yonsei_seoul`) | ineligible | SCHOOL_MISMATCH | open |
| E46 | 특정 학교 = `myongji_natural` | V연세 | ineligible | SCHOOL_MISMATCH | open |
| E47 | 특정 학교 = `myongji` (대학 전체) | V연세 미래캠 | ineligible | SCHOOL_MISMATCH | open |

캠퍼스 코드 이름(`yonsei_mirae` 등)은 테스트용 예시다. 실제 코드는 STANDARD_CODES·universities 카탈로그 확정본을 따른다.

**연령** (기준일 12.06)

| ID | 바꾼 항목 | 이용자 | result | reasons | 비고 |
|---|---|---|---|---|---|
| E13 | restricted, 주류 | U | eligible | — | age_check onsite_id_required |
| E13a | restricted, 주류 | U (2008-01-01생) | ineligible | ALCOHOL_AGE_MISMATCH | **hidden** (2026−2008=18) |
| E13b | restricted, 주류 | U (2007-12-31생) | eligible | — | onsite_id_required (2026−2007=19) |
| E13c | restricted, 최소 만 19 | U (2007-12-31생) | ineligible | AGE_MISMATCH | 만 18세, hidden 아님 |
| E13d | restricted, 최소 만 19 | U (2007-12-06생) | eligible | — | 생일 당일 만 19, onsite_id_required |
| E13e | restricted, 최소 만 19 | U (2007-12-07생) | ineligible | AGE_MISMATCH | 생일 전날 |
| E13f | restricted, 주류 | U-NB | unknown | BIRTH_DATE_REQUIRED | |
| E13g | restricted, 주류 | ANON | unknown | BIRTH_DATE_REQUIRED | |
| E13h | restricted, 주류 없음·최소 나이 없음 | U | unknown | AGE_UNCONFIRMED | |
| E13i | restricted, 주류 + 최소 만 20 | U (2006-12-10생) | ineligible | AGE_MISMATCH | 주류 충족(20), 만 19 → hidden 아님 |
| E13j | restricted, 주류 + 최소 만 20 | U (2008-01-01생) | ineligible | ALCOHOL_AGE_MISMATCH, AGE_MISMATCH | hidden |
| E13k | restricted, 최소 만 19, ongoing, 시작 11.01 | U (2007-12-01생) | eligible | — | 기준일 = 오늘 12.01, 만 19 |
| E14 | 연령 unknown | U | unknown | AGE_UNCONFIRMED | |

**시간·종료 일정**

| ID | 바꾼 항목 | 이용자 | result | reasons | application |
|---|---|---|---|---|---|
| E15 | 행사 11.30 18:00 ~ **12.01 12:00** (종료 = now) | U | ineligible | EVENT_ENDED | null |
| E16 | 현장 방문, 행사 12.01 10:00 ~ 12.01 13:00 (진행 중) | U | eligible | — | not_required |
| E17 | undecided, 시작 12.06 18:00 | U | eligible | — | open |
| E17b | scheduled, 종료 없음 (잘못된 데이터) | U | unknown | TIME_UNKNOWN | open |
| E18 | 현장 방문, undecided, 시작 12.01 11:00 | U | unknown | END_TIME_UNCONFIRMED | not_required |
| E18b | 현장 방문, ongoing, 시작 11.20 | U | eligible | — | not_required |
| E19 | 시작·종료 없음 | U | unknown | TIME_UNKNOWN | open |
| E28 | status canceled | U | ineligible | EVENT_CANCELED | null |

**신청 방식·기간·정원**

| ID | 바꾼 항목 | 이용자 | result | reasons | application |
|---|---|---|---|---|---|
| E20 | 신청 마감 **12.01 12:00** (= now) | U | ineligible | APPLICATION_CLOSED | deadline_passed |
| E21 | 신청 마감 12.01 12:01 | U | eligible | — | open |
| E22 | 신청 시작 12.02 00:00 | U | eligible | — | not_open_yet |
| E23 | 신청 시작·마감 모두 없음 | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E24 | 시작 없음, 마감 12.06, 접수 중 확인 true | U | eligible | — | open |
| E24a | 시작 없음, 마감 12.06, 접수 중 확인 false | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E24b | 시작 11.25, 마감 없음 | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E24c | 시작 12.06 00:00 = 마감 12.06 00:00 (잘못된 기간) | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E25 | 현장 방문, 신청 기간 없음 | U | eligible | — | not_required |
| E26 | 주최자 문의 | U | eligible | — | not_required |
| E27 | 참여 방식 unknown | U | unknown | APPLICATION_METHOD_UNKNOWN | unknown |
| E27b | 채널 unknown | U | unknown | APPLICATION_METHOD_UNKNOWN | open |
| E27c | 채널 none (사전 신청인데 신청 수단 없음) | U | unknown | APPLICATION_METHOD_UNKNOWN | unknown |
| E34 | 정원 30, 현재 29 | U | eligible | — | open |
| E35 | 정원 30, 현재 30 | U | eligible | — | full |
| E36 | 수동 마감 11.30 | U | eligible | — | manually_closed |
| E37 | 수동 마감 + 신청 시작 12.02 | U | eligible | — | manually_closed |
| E38 | 마감 지남 + 정원 30·현재 30 | U | ineligible | APPLICATION_CLOSED | deadline_passed |
| E39 | 외부 채널, 정원 30, 현재 null | U | eligible | — | open |
| E40 | 신청 시작 12.02 + 정원 30·현재 30 | U | eligible | — | not_open_yet |

**복합 조건**

| ID | 바꾼 항목 | 이용자 | result | reasons | application |
|---|---|---|---|---|---|
| E29 | 대학생만 + 신청 시작·마감 없음 | S | unknown | VERIFICATION_REQUIRED, APPLICATION_PERIOD_UNKNOWN | unknown |
| E30 | 특정 학교 = sogang + 시작 일시 없음 | V연세 | ineligible | TIME_UNKNOWN, SCHOOL_MISMATCH | open |
| E31 | 대학생만 + 신청 마감 지남 | S | ineligible | VERIFICATION_REQUIRED, APPLICATION_CLOSED | deadline_passed |
| E32 | 대학생만 + 연령 unknown | S | unknown | VERIFICATION_REQUIRED, AGE_UNCONFIRMED | open |
| E33 | 특정 학교 = sogang + restricted 주류 | V연세 | ineligible | SCHOOL_MISMATCH | open (age_check onsite_id_required) |

### 7-2. `matchesPreferences`

| ID | 행사 (KST) | 조건 | match | reasons |
|---|---|---|---|---|
| P01 | 12.06 18:00 ~ 21:00 | 날짜 12.06 ~ 12.06 | match | — |
| P02 | 12.06 18:00 ~ 21:00 | 날짜 12.07 ~ 12.10 | mismatch | DATE_MISMATCH |
| P03 | 12.05 23:00 ~ 12.06 01:00 | 날짜 12.05 ~ 12.05 | match | — |
| P04 | 12.05 22:00 ~ **12.06 00:00** | 날짜 12.06 ~ 12.06 | mismatch (끝 = 범위 시작) | DATE_MISMATCH |
| P05 | 12.06 23:59 ~ 12.07 02:00 | 날짜 12.06 ~ 12.06 | match | — |
| P06 | 12.01 ~ 12.07 (전시) | 날짜 12.03 ~ 12.03 | match | — |
| P07 | 시작 없음 | 날짜 12.06 ~ 12.06 | unknown | TIME_UNKNOWN |
| P08 | 참가비 5,000 | 예산 10,000 | match | — |
| P09 | 참가비 10,000 | 예산 10,000 | match | — |
| P10 | 참가비 20,000 | 예산 10,000 | mismatch | OVER_BUDGET |
| P11 | 참가비 0 | 예산 0 | match | — |
| P12 | 참가비 없음 | 예산 10,000 | unknown | FEE_UNKNOWN |
| P13 | 참가비 없음 | 예산 설정 안 함 | match | — |
| P14 | 카테고리 festival | performance, exhibition | mismatch | CATEGORY_MISMATCH |
| P15 | 카테고리 festival | 설정 안 함 | match | — |
| P16 | 시작 없음, 참가비 20,000 | 날짜 12.06 + 예산 10,000 | mismatch | TIME_UNKNOWN, OVER_BUDGET |
| P17 | ongoing, 시작 11.20 | 날짜 12.06 ~ 12.06 | unknown | END_TIME_UNCONFIRMED |
| P18 | ongoing, 시작 12.10 | 날짜 12.06 ~ 12.07 | mismatch (범위가 시작 전에 끝남) | DATE_MISMATCH |
| P19 | ongoing, 시작 12.06 19:00 | 날짜 12.06 ~ 12.06 | match (시작일 포함) | — |
| P20 | undecided, 시작 12.06 18:00 | 날짜 12.06 ~ 12.06 | match | — |
| P21 | 지역 hongdae | 지역 sinchon | mismatch | REGION_MISMATCH |
| P22 | 지역 없음 | 지역 sinchon | unknown | REGION_UNKNOWN |
| P23 | 참가비 없음 | 예산 0 (무료만) | unknown | FEE_UNKNOWN |
| P24 | 제목 "연세 공연동아리 정기공연" | 검색 "공연 동아리" | match (공백 무시) | — |

### 7-3. `classifyForList`

| ID | 필터 | 판정 / 상태 | 직접 조건 | 저장 조건 | 묶음 |
|---|---|---|---|---|---|
| L01 | ON | eligible | match | match | 참여 가능 |
| L02 | ON | eligible | match | mismatch | 숨김 |
| L03 | ON | eligible, 내부·open | match | unknown (FEE_UNKNOWN) | 확인 필요 ("내 조건과 맞는지 확인 필요"), **신청 버튼 활성** |
| L04 | ON | unknown | match | match | 확인 필요 ("참여 조건 확인 필요") |
| L05 | ON | needs_verification | match | match | 인증 시 참여 가능 |
| L06 | ON | needs_verification | match | unknown | 확인 필요 |
| L07 | ON | ineligible | match | match | 숨김 |
| L08 | OFF | ineligible | match | mismatch | 참여할 수 없는 행사 (접힘, 회색 핀) |
| L08b | OFF | eligible | match | mismatch | 전체 목록 |
| L09 | OFF | eligible, 홍보 active, `active_until` 12.03 | match | — | 전체 목록 맨 위 (우대) |
| L10 | OFF | unknown, 홍보 active | match | — | 일반 순서 |
| L11 | ON | eligible, 홍보 active, `active_until` = now | match | match | 참여 가능, 일반 순서 |
| L12 | ON / OFF | ineligible, hidden (주류) | match | — | **숨김** (둘 다), 핀 없음 |
| L13 | OFF | ineligible (AGE_MISMATCH) | match | — | 참여할 수 없는 행사 (접힘) |
| L14 | ON / OFF | eligible, 지역 코드 없음 | unknown (지역 sinchon 선택) | match | 선택 조건 확인 필요 (접힘), 지도 핀 없음 |
| L14b | OFF | ineligible (AGE_MISMATCH), 지역 코드 없음 | unknown (지역 sinchon 선택) | — | 선택 조건 확인 필요 (접힘), **참여할 수 없는 행사 묶음·회색 핀 아님** |
| L14c | ON | ineligible (AGE_MISMATCH), 지역 코드 없음 | unknown (지역 sinchon 선택) | match | 숨김 (순서 3이 먼저) |
| L15 | OFF | eligible | mismatch (카테고리 칩) | — | 숨김 |
| L16 | ON | eligible, `full`, 홍보 active | match | match | 참여 가능, 일반 순서 (우대 없음) |
| L17 | ON | eligible, `not_open_yet`, 홍보 active | match | match | 참여 가능 맨 위 (우대 + "신청 예정" 라벨) |
| L18 | ON | eligible, 홍보 active | match | match | 우대 2건은 `promoted_at` 최신순, 일반은 `start_at` 오름차순, 동률 `id` |

---

## 8. 결정 기록

| # | 항목 | 결정 |
|---|---|---|
| D1 | 비로그인 + 대학생 전용 | 확정: `needs_verification` + 로그인 안내 (E05) |
| D2 | 대학 비교 기준 | 확정: 표준 대학 코드. 목록 초안은 Claude, 저장 표현은 Codex (회신 2-7) |
| D3 | 연령 | 확정(v0.4): 생년월일 판정, 주류 기준과 주최자 최소 만 나이를 분리 (3-3) |
| D3-1 | 연령 제한 행사의 내부 신청 | 해소: 충족 시 eligible + 현장 신분증 확인 안내 동의 후 조건부 신청 |
| D4 | 신청 기간 해석 | 확정(v0.4): 기간이 있으면 그대로. 마감일만 있으면 주최자 '접수 중' 확인 시 open, 아니면 확인 필요 (E24, E24a) |
| D5 | 종료 시각 없음 | 확정(v0.4): `end_schedule_type` (3-1) |
| D6 | 필터 OFF 참여 불가 표시 | 확정: 맨 아래 접힌 묶음 + 회색 핀. **예외:** 주류 기준 미충족은 ON/OFF 모두 숨김 (L12) |
| D7 | 홍보 우대 범위 | 확정: eligible + 접수 가능·예정·현장 + 활성 홍보만 (5-1) |
| D8 | 선호 판단 불가 | 확정: ON에서 숨기지 않고 확인 필요로 묶는다. 신청 버튼은 막지 않음 (L03) |
| D9 | 직접 조건과 맞춤 필터 | 확정: 직접 조건(카테고리·지역·검색·날짜)은 항상, 저장 조건은 ON에서만 |
| D10 | 직접 지역 + 코드 없음 | 확정: 본 목록 제외, '선택 조건 확인 필요' 묶음 (L14). 필터 OFF + ineligible도 같은 묶음, 회색 핀 없음 (L14b, v0.5 보완) |

### v0.5 확정 (Codex 회신 11.30)

- 공통 유틸 위치는 `src/lib/shared/event-state/`다.
- 필드명은 `application_open_confirmed`, `application_deadline_is_date_only`, `preferred_regions`, `preferred_max_fee`를 쓴다. 이유 코드는 6장 목록을 그대로 DATA_CONTRACT v1.0 최종본에 반영한다.
- 연령 기준일은 `max(KST 행사 시작일, KST 판정일)`이다.
- 예정 종료 `end_at`과 실제 종료 `ended_at`은 분리한다(Codex).
  - F1 탐색은 `end_at` 기준을 유지한다.
  - 예정 종료가 지났지만 실제 종료가 확인되지 않은 경우의 번개팟 작성 제한은 Codex 채팅 정책을 따른다.
