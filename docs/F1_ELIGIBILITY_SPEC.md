# F1 참여 가능 행사 판정 규칙 명세 (초안 v0.3)

- 작성: 개인 사용자 영역 담당(Claude Code), 2026-11-28
- v0.3: 기획 결정 반영 — D3 연령 미확인·제한 = 확인 필요, D4 신청 기간 해석, D6 필터 OFF 시 참여 불가 행사는 맨 아래 접기, D9 직접 선택 조건과 맞춤 필터 관계 (8장)
- 근거: PRD F1, DATA_CONTRACT v0.3 5.1·8.5, 「교차 검증 및 추가 협의 사항」 2-①·②, `docs/CONTRACT_REVIEW_round2.md` 2-①·②, 3-⑤
- 상태: **제안**. 합의 전 명세이며 코드 작성 승인이 아니다. 합의되면 이 문서의 표를 그대로 단위 테스트로 옮긴다.
- 담당: 판정 모듈 작성 Claude, 수정 시 양측 리뷰. 위치(제안) `src/lib/shared/eligibility/`
- 사용처: 개인 사용자 화면 목록·지도·상세(Claude), F4 참가 신청 서버 재검증(Codex)

---

## 1. 구조 — 함수 3개, 역할 분리

| 함수 | 판단하는 것 | 쓰는 곳 |
|---|---|---|
| `evaluateEligibility(event, viewer, now)` | **실제 참여 자격**: 대학생·학교 조건, 연령, 행사 시간, 신청 기간 | 화면 + F4 서버 |
| `matchesPreferences(event, prefs)` | **개인 탐색 선호**: 날짜 범위, 예산, 카테고리, 지역 | 화면만. 신청 권한에 영향 없음 |
| `classifyForList(eligibility, preference, filterOn)` | 목록·지도에서 어느 묶음에 보여 줄지 | 화면만 |

- 세 함수 모두 DB·네트워크를 쓰지 않는 **순수 함수**다. 같은 입력이면 항상 같은 결과.
- 현재 시각은 함수 안에서 읽지 않고 `now`로 **주입**한다(테스트와 서버·브라우저 결과 일치를 위해).
- 공개 여부(승인·공개·취소·data_scope)는 이 모듈이 아니라 **공개 조건 단일 함수/뷰**(Codex, 2차 회신 3-①)가 걸러낸다. 이 모듈은 방어적으로 `status`만 한 번 더 확인한다.

---

## 2. 입력과 출력 (TypeScript 형태 — 명세용)

```ts
type EligibilityResult = 'eligible' | 'needs_verification' | 'unknown' | 'ineligible';
// 화면 라벨: 참여 가능 / 인증 시 참여 가능 / 확인 필요 / 참여 불가

type ApplicationState =
  | 'open'            // 지금 신청 가능 기간
  | 'not_open_yet'    // 신청 시작 전
  | 'closed'          // 마감
  | 'unknown'         // 기간 정보 부족
  | 'not_required';   // 현장 방문·주최자 문의 (사전 신청 없음)

interface EligibilityInput {        // events에서 필요한 필드만
  status: 'active' | 'changed' | 'canceled' | 'ended';
  eligibility: 'public' | 'students_only' | 'specific_university' | 'unknown';
  eligible_university: string | null;
  age_policy: 'unrestricted' | 'restricted' | 'unknown';
  application_method: 'walk_in' | 'advance' | 'inquiry' | 'unknown';
  application_start_at: string | null;   // ISO 8601
  application_deadline: string | null;
  start_at: string | null;
  end_at: string | null;
}

interface Viewer {                  // 비로그인이면 null
  student_status: 'student' | 'non_student' | 'unknown';   // 자기 신고
  student_verified: boolean;                               // 서버 검증값
  verified_university: string | null;                      // 서버 검증값
}

interface EligibilityOutput {
  result: EligibilityResult;
  reasons: ReasonCode[];        // 결과를 만든 이유 전부 (eligible이면 빈 배열)
  application: ApplicationState;
}

interface Preferences {           // 모두 선택 사항. 비어 있으면 그 조건은 검사하지 않음
  dateFrom?: string;              // 'YYYY-MM-DD' (한국 날짜)
  dateTo?: string;
  maxFee?: number;                // 원
  categories?: string[];
  regions?: string[];             // region_code 도입 시
}

interface PreferenceOutput {
  match: 'match' | 'mismatch' | 'unknown';
  reasons: ReasonCode[];
}
```

---

## 3. `evaluateEligibility` 판정 규칙

모든 규칙을 끝까지 검사해 이유를 **모두** 모은 뒤, 결과는 우선순위가 가장 높은 것으로 정한다. `reasons`는 3-1 → 3-4 검사 순서대로 담는다.

> **우선순위: `ineligible` > `unknown` > `needs_verification` > `eligible`**

### 3-1. 행사 상태·시간

| 조건 | 결과 | 이유 코드 |
|---|---|---|
| `status = canceled` | ineligible | `EVENT_CANCELED` |
| `status = ended` 또는 `end_at <= now` | ineligible | `EVENT_ENDED` |
| `start_at` 없음 | unknown | `TIME_UNKNOWN` |
| `end_at` 없음, `start_at > now` | unknown | `TIME_UNKNOWN` |
| `end_at` 없음, `start_at <= now` | ineligible | `EVENT_ENDED` (보수적으로 종료 처리 — 결정 D5) |
| 진행 중 (`start_at <= now < end_at`) | 통과 | — |

### 3-2. 참여 대상 (대학생·학교)

자기 신고(`student_status`)만으로는 인증으로 보지 않는다. 검증값과 자기 신고가 충돌하면 **검증값 우선**(화면에서 프로필 정정 안내).

| eligibility | 이용자 상태 | 결과 | 이유 코드 |
|---|---|---|---|
| `public` | 누구나 | 통과 | — |
| `students_only` | 인증된 대학생 | 통과 | — |
| `students_only` | 미인증 + 자기 신고 `non_student` | ineligible | `STUDENT_REQUIRED` |
| `students_only` | 미인증 + `student`/`unknown`, 또는 비로그인 | needs_verification | `VERIFICATION_REQUIRED` |
| `specific_university` | `eligible_university` 없음 | unknown | `ELIGIBILITY_UNKNOWN` |
| `specific_university` | 인증 + 소속 일치 | 통과 | — |
| `specific_university` | 인증 + 소속 불일치 | ineligible | `SCHOOL_MISMATCH` |
| `specific_university` | 미인증 + 자기 신고 `non_student` | ineligible | `STUDENT_REQUIRED` |
| `specific_university` | 미인증 + 그 외, 또는 비로그인 | needs_verification | `VERIFICATION_REQUIRED` |
| `unknown` | 누구나 | unknown | `ELIGIBILITY_UNKNOWN` |

- 대학명 비교는 표준 대학 코드로 한다(결정 D2). 자기 신고 대학이 같아도 인증 전에는 통과시키지 않는다.
- 대학생 인증(F11)이 아직 없으면 `needs_verification` 행사는 "인증 시 참여 가능(인증 기능 제공 예정)"으로 표시하고 내부 신청은 막는다.

### 3-3. 연령 (확정 D3: 확인 필요)

| age_policy | 결과 | 이유 코드 |
|---|---|---|
| `unrestricted` | 통과 | — |
| `restricted` (19세 이상 등) | unknown | `AGE_RESTRICTED` — 연령 확인 기능이 없으므로 확인 필요 |
| `unknown` | unknown | `AGE_UNCONFIRMED` |

- 교차 검증 2-②의 "연령 등 필수 조건이 확인되지 않은 행사는 확인 필요" 원칙과 같다.
- 결과: 연령 제한·미확인 행사는 `eligible`이 될 수 없으므로 **모잇 내부 신청도 할 수 없다**(3-5). 이 영향은 D3-1에서 정한다.

### 3-4. 신청 기간 (`application` 값도 함께 정함)

| application_method | 기간 상태 | application | 결과 | 이유 코드 |
|---|---|---|---|---|
| `walk_in`, `inquiry` | (검사 안 함) | `not_required` | 통과 | — |
| `unknown` | — | `unknown` | unknown | `APPLICATION_METHOD_UNKNOWN` |
| `advance` | 마감 없음 | `unknown` | unknown | `APPLICATION_PERIOD_UNKNOWN` |
| `advance` | `application_deadline <= now` | `closed` | ineligible | `APPLICATION_CLOSED` |
| `advance` | `application_start_at > now` | `not_open_yet` | 통과 (화면에 "신청 예정" 안내) | — |
| `advance` | 시작 없음 + 마감 전 | `open` | 통과 (확정 D4) | — |
| `advance` | `start <= now < deadline` | `open` | 통과 | — |

마감은 **마감 시각에 도달하면 마감**(`deadline <= now`)이다.

신청 기간 해석 (확정 D4): 포스터에 신청 기간(시작~마감)이 있으면 **그 기간을 그대로** 쓴다. 마감일만 있으면 `application_start_at`을 비워 두고 **마감 전까지 접수 중**으로 본다. 시작일만 있고 마감일이 없으면 `APPLICATION_PERIOD_UNKNOWN`(확인 필요).

### 3-5. F4 신청 서버에서 쓰는 방법 (Codex)

내부 신청 허용 조건 = `result === 'eligible'` AND `application === 'open'` AND `application_method = 'advance'` AND `application_channel = 'internal'`
+ 서버 전용 검사: 공개 조건, 중복 신청, 본인 행사 신청 금지, 세션 확인. 이용자의 탐색 선호(예산·날짜·카테고리)는 **보지 않는다**.

---

## 4. `matchesPreferences` 규칙

설정하지 않은 조건은 검사하지 않는다. 하나라도 `mismatch`면 `mismatch`, 아니면 하나라도 `unknown`이면 `unknown`. `reasons`는 날짜 → 예산 → 카테고리 → 지역 순서로 담는다.

| 조건 | 규칙 | 결과 |
|---|---|---|
| 날짜 범위 | 한국 시간 `[dateFrom 00:00, dateTo 다음 날 00:00)`와 행사 기간 `[start_at, end_at ?? start_at]`이 **겹치면** match. 겹침 = `start_at < 범위끝` AND `행사끝 > 범위시작` | match / `DATE_MISMATCH` |
| 날짜 범위 + `start_at` 없음 | 판단 불가 | unknown `TIME_UNKNOWN` |
| 예산 | `fee <= maxFee` (무료 0 포함) | match / `OVER_BUDGET` |
| 예산 + `fee` 없음 | 판단 불가 | unknown `FEE_UNKNOWN` |
| 카테고리 | 목록에 포함 | match / `CATEGORY_MISMATCH` |
| 지역 | `region_code` 포함 (도입 시) / 없음이면 unknown `REGION_UNKNOWN` | |

`end_at`이 없으면 시작 시각 한 점으로 겹침을 판단한다.

---

## 5. `classifyForList` — 목록·지도 묶음

| 개인 맞춤 필터 | 판정 + 선호 | 표시 위치 |
|---|---|---|
| ON | `ineligible` 또는 선호 `mismatch` | **숨김** |
| ON | 판정 `unknown` 또는 선호 `unknown` | **확인 필요** 묶음 |
| ON | 판정 `needs_verification` + 선호 match | **인증 시 참여 가능** 묶음 |
| ON | 판정 `eligible` + 선호 match | **참여 가능** 목록 |
| OFF | `eligible` / `unknown` / `needs_verification` (선호 무관) | 전체 목록에 판정 배지와 함께 표시 |
| OFF | `ineligible` | 목록 **맨 아래 접힌 묶음** "참여할 수 없는 행사 N개 보기" — 펼치면 이유와 함께 표시, 지도는 회색 핀 (확정 D6) |

- 접힌 묶음의 행사는 신청 버튼을 비활성화하고 이유를 보여 준다. 홍보 중이어도 우대하지 않는다(D7).
- 지도 하단 목록과 홈 목록 모두 같은 규칙. 묶음 안 정렬은 `start_at` 오름차순.

- 카테고리 칩·지역 선택·검색어처럼 **화면에서 직접 고른 조건은 필터 ON/OFF와 관계없이 항상 적용**한다. 개인 맞춤 필터는 프로필에 저장한 조건(자격 + 날짜·예산 등)만 켜고 끈다(확정 D9).

### 5-1. 정렬과 홍보 우대

1. 같은 묶음 안에서 **유효한 홍보**(`promoted_at <= now < promotion_expires_at`) 행사가 먼저, `promoted_at` 최신순
2. 그다음 일반 행사 `start_at` 오름차순
3. 동률은 `id`로 고정
- 홍보 우대는 판정이 **`eligible`일 때만** 적용(결정 D7). 그 외 판정이면 일반 순서. 비로그인은 `public` 행사만 우대.
- 만료 시각과 같으면(`promotion_expires_at = now`) 우대 없음.

---

## 6. 이유 코드와 화면 문구 (제안)

| 코드 | 화면 문구 |
|---|---|
| `EVENT_CANCELED` | 취소된 행사예요 |
| `EVENT_ENDED` | 종료된 행사예요 |
| `TIME_UNKNOWN` | 행사 일시가 확인되지 않았어요 |
| `STUDENT_REQUIRED` | 대학생만 참여할 수 있어요 |
| `VERIFICATION_REQUIRED` | 대학생 인증 후 참여할 수 있어요 |
| `SCHOOL_MISMATCH` | ○○대학교 학생만 참여할 수 있어요 |
| `ELIGIBILITY_UNKNOWN` | 참여 대상이 확인되지 않았어요 |
| `APPLICATION_METHOD_UNKNOWN` | 참여 방법이 확인되지 않았어요 |
| `APPLICATION_PERIOD_UNKNOWN` | 신청 기간이 확인되지 않았어요 |
| `APPLICATION_CLOSED` | 신청이 마감되었어요 |
| `DATE_MISMATCH` | 선택한 날짜와 맞지 않아요 |
| `OVER_BUDGET` | 설정한 예산보다 참가비가 높아요 |
| `FEE_UNKNOWN` | 참가비가 확인되지 않았어요 |
| `AGE_RESTRICTED` | 연령 제한이 있는 행사예요 (주최자 안내 확인) |
| `AGE_UNCONFIRMED` | 연령 제한 여부가 확인되지 않았어요 |
| `CATEGORY_MISMATCH` | 선택한 카테고리가 아니에요 |
| `REGION_UNKNOWN` | 행사 지역이 확인되지 않았어요 |

DATA_CONTRACT v0.3 대비 추가 코드: `EVENT_CANCELED`, `EVENT_ENDED`, `AGE_RESTRICTED`, `APPLICATION_METHOD_UNKNOWN`, `REGION_UNKNOWN`. v0.3의 `APPLICATION_NOT_OPEN`은 결과를 바꾸지 않으므로 이유 코드 대신 `application = 'not_open_yet'`으로 표현한다.

---

## 7. 테스트 케이스

### 공통 기준값

- **기준 시각 `now` = 2026-12-01 12:00 (KST)** = `2026-12-01T03:00:00Z`
- **기본 행사 B**: `status=active`, `eligibility=public`, `age_policy=unrestricted`, `application_method=advance`, 신청 11.20 00:00 ~ 12.05 23:59, 행사 12.06 18:00 ~ 21:00, 참가비 5,000원, 카테고리 `performance` (모두 KST)
- **이용자**

| 기호 | 상태 |
|---|---|
| `ANON` | 비로그인 (`null`) |
| `V연세` | 인증된 대학생, 검증 소속 연세대학교 |
| `S` | 자기 신고 대학생, 미인증 |
| `N` | 자기 신고 비대학생, 미인증 |
| `U` | 자기 신고 모름, 미인증 |
| `V연세·N` | 인증된 연세대 학생인데 자기 신고는 비대학생(충돌) |

### 7-1. `evaluateEligibility`

표에 적힌 항목만 기본 행사 B에서 바꾼다.

| ID | 바꾼 항목 | 이용자 | result | reasons | application |
|---|---|---|---|---|---|
| E01 | — | U | eligible | — | open |
| E02 | 대학생만 | V연세 | eligible | — | open |
| E03 | 대학생만 | S | needs_verification | VERIFICATION_REQUIRED | open |
| E04 | 대학생만 | N | ineligible | STUDENT_REQUIRED | open |
| E05 | 대학생만 | ANON | needs_verification | VERIFICATION_REQUIRED | open |
| E06 | 대학생만 | V연세·N | eligible (프로필 정정 안내) | — | open |
| E07 | 특정 학교 = 연세대학교 | V연세 | eligible | — | open |
| E08 | 특정 학교 = 서강대학교 | V연세 | ineligible | SCHOOL_MISMATCH | open |
| E09 | 특정 학교 = 연세대학교 | S (자기 신고 소속 연세) | needs_verification | VERIFICATION_REQUIRED | open |
| E10 | 특정 학교 = 연세대학교 | N | ineligible | STUDENT_REQUIRED | open |
| E11 | 특정 학교, 학교명 없음 | V연세 | unknown | ELIGIBILITY_UNKNOWN | open |
| E12 | 참여 대상 unknown | V연세 | unknown | ELIGIBILITY_UNKNOWN | open |
| E13 | 연령 restricted (19세 이상) | V연세 | unknown | AGE_RESTRICTED | open |
| E14 | 연령 unknown | U | unknown | AGE_UNCONFIRMED | open |
| E15 | 행사 11.30 18:00 ~ **12.01 12:00** (종료 = now) | U | ineligible | EVENT_ENDED | — |
| E16 | 현장 방문, 행사 12.01 10:00 ~ 12:01 (진행 중) | U | eligible | — | not_required |
| E17 | 종료 없음, 시작 12.06 18:00 | U | unknown | TIME_UNKNOWN | open |
| E18 | 현장 방문, 종료 없음, 시작 12.01 11:00 | U | ineligible | EVENT_ENDED | not_required |
| E19 | 시작·종료 없음 | U | unknown | TIME_UNKNOWN | open |
| E20 | 신청 마감 **12.01 12:00** (= now) | U | ineligible | APPLICATION_CLOSED | closed |
| E21 | 신청 마감 12.01 12:01 | U | eligible | — | open |
| E22 | 신청 시작 12.02 00:00 | U | eligible | — | not_open_yet |
| E23 | 신청 마감 없음 | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E24 | 신청 시작 없음, 마감 12.05 (마감일만 있는 포스터) | U | eligible | — | open |
| E24b | 신청 시작 11.25, 마감 없음 (시작일만 있는 포스터) | U | unknown | APPLICATION_PERIOD_UNKNOWN | unknown |
| E25 | 현장 방문, 신청 기간 없음 | U | eligible | — | not_required |
| E26 | 주최자 문의 | U | eligible | — | not_required |
| E27 | 참여 방식 unknown | U | unknown | APPLICATION_METHOD_UNKNOWN | unknown |
| E28 | status canceled | U | ineligible | EVENT_CANCELED | open |
| E29 | 대학생만 + 신청 마감 없음 | S | unknown | VERIFICATION_REQUIRED, APPLICATION_PERIOD_UNKNOWN | unknown |
| E30 | 특정 학교 = 서강대학교 + 시작 일시 없음 | V연세 | ineligible | TIME_UNKNOWN, SCHOOL_MISMATCH | open |
| E31 | 대학생만 + 신청 마감 지남 | S | ineligible | VERIFICATION_REQUIRED, APPLICATION_CLOSED | closed |
| E32 | 대학생만 + 연령 unknown | S | unknown | VERIFICATION_REQUIRED, AGE_UNCONFIRMED | open |
| E33 | 특정 학교 = 서강대학교 + 연령 restricted | V연세 | ineligible | SCHOOL_MISMATCH, AGE_RESTRICTED | open |

E15·E18처럼 종료된 행사의 `application`은 화면에서 쓰지 않으므로 값을 검사하지 않는다(—).

### 7-2. `matchesPreferences`

| ID | 행사 (KST) | 선호 조건 | match | reasons |
|---|---|---|---|---|
| P01 | 12.06 18:00 ~ 21:00 | 날짜 12.06 ~ 12.06 | match | — |
| P02 | 12.06 18:00 ~ 21:00 | 날짜 12.07 ~ 12.10 | mismatch | DATE_MISMATCH |
| P03 | 12.05 23:00 ~ 12.06 01:00 | 날짜 12.05 ~ 12.05 | match | — |
| P04 | 12.05 22:00 ~ **12.06 00:00** | 날짜 12.06 ~ 12.06 | mismatch (끝 = 범위 시작, 겹치지 않음) | DATE_MISMATCH |
| P05 | 12.06 23:59 ~ 12.07 02:00 | 날짜 12.06 ~ 12.06 | match | — |
| P06 | 12.01 ~ 12.07 (전시) | 날짜 12.03 ~ 12.03 | match (기간 안에 포함) | — |
| P07 | 시작 없음 | 날짜 12.06 ~ 12.06 | unknown | TIME_UNKNOWN |
| P08 | 참가비 5,000 | 예산 10,000 | match | — |
| P09 | 참가비 10,000 | 예산 10,000 | match | — |
| P10 | 참가비 20,000 | 예산 10,000 | mismatch | OVER_BUDGET |
| P11 | 참가비 0 | 예산 0 | match | — |
| P12 | 참가비 없음 | 예산 10,000 | unknown | FEE_UNKNOWN |
| P13 | 참가비 없음 | 예산 설정 안 함 | match | — |
| P14 | 카테고리 festival | performance, exhibition | mismatch | CATEGORY_MISMATCH |
| P15 | 카테고리 festival | 설정 안 함 | match | — |
| P16 | 시작 없음, 참가비 20,000 | 날짜 12.06 ~ 12.06 + 예산 10,000 | mismatch (불일치가 미확인보다 우선) | TIME_UNKNOWN, OVER_BUDGET |

### 7-3. `classifyForList`

| ID | 필터 | 판정 | 선호 | 표시 위치 |
|---|---|---|---|---|
| L01 | ON | eligible | match | 참여 가능 |
| L02 | ON | eligible | mismatch | 숨김 |
| L03 | ON | eligible | unknown | 확인 필요 |
| L04 | ON | unknown | match | 확인 필요 |
| L05 | ON | needs_verification | match | 인증 시 참여 가능 |
| L06 | ON | needs_verification | unknown | 확인 필요 |
| L07 | ON | ineligible | match | 숨김 |
| L08 | OFF | ineligible | mismatch | 맨 아래 "참여할 수 없는 행사" 접힌 묶음 (D6) |
| L08b | OFF | eligible | mismatch | 전체 목록 (필터 OFF라 선호 무시) |
| L09 | OFF | eligible, 유효 홍보 | — | 목록 맨 위 (홍보 우대) |
| L10 | OFF | unknown, 유효 홍보 | — | 일반 순서 (우대 없음, D7) |
| L11 | ON | eligible, 홍보 만료 시각 = now | match | 참여 가능, 일반 순서 |

---

## 8. 결정이 필요한 항목

| # | 항목 | 이 명세의 제안 |
|---|---|---|
| D1 | 비로그인 이용자의 대학생 전용 행사 | `needs_verification` (E05) |
| D2 | 대학명 비교 기준 | 표준 대학 코드 목록을 `src/types`에 두고 코드로 비교 |
| D3 | 연령 제한·미확인 행사 | **확정(기획):** 확인 필요 (E13·E14·E32·E33). 교차 검증 2-②와 동일 |
| D3-1 | 연령 제한·미확인 행사의 내부 신청 | 확인 필요 결과라 모잇 신청이 막힘. 제안: 주최자가 등록 폼에서 연령 제한 여부를 반드시 선택하게 하고(`unknown` 최소화), 19세 이상 행사는 외부 신청 링크·현장 방문 안내만 제공. Codex와 협의 필요 |
| D4 | 신청 기간 해석 | **확정(기획):** 기간이 있으면 그대로, 마감일만 있으면 마감 전까지 접수 중 (E24, E24b) |
| D5 | 종료 시각 없음 + 시작 시각 지남 | 종료로 보고 제외 (E18) |
| D6 | 필터 OFF에서 참여 불가 행사 표시 | **확정(기획):** 목록 맨 아래 접힌 묶음, 지도는 회색 핀 (L08). Codex 교차 검증 5-e 의견과 다르면 공유 필요 |
| D7 | 홍보 우대 범위 | `eligible`일 때만 (2차 회신 3-⑤) |
| D8 | 탐색 조건을 판단할 수 없는 값(참가비 미정 등) | 필터 ON에서 숨기지 않고 '확인 필요'로 묶음 (L03) |
| D9 | 직접 고른 조건(카테고리 칩·지역·검색)과 개인 맞춤 필터의 관계 | **확정(기획):** 직접 고른 조건은 항상 적용, 맞춤 필터는 프로필 조건만 켜고 끔 |
