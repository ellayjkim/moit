# MOIT 참가자 운영 API 연동 계약

기준은 G1 `fc94aaf`, DATA_CONTRACT v1.0, 수정된 F1 `3f74e001`이다. 아래 '호출 가능'은 G1 로컬 기준이다. 공유 환경에는 아직 적용되지 않았다. Claude는 화면과 시연 어댑터를, Codex는 운영 API·Auth·권한·DB를 담당한다.

## HTTP와 공통 타입

별도 표시가 없는 경로는 모두 `/api/shared` 아래다. JSON을 사용한다. 결과는 전부 `Promise<Result<T>>`다. 아래 서버 함수 표의 화살표 오른쪽은 그 안의 `T`다.

```ts
type Id = string // 운영 UUID
type IsoTime = string // ISO 8601
type LocalDate = string // YYYY-MM-DD, KST 달력일
type Result<T> = { data: T } | { error: { code: ErrorCode; message: string } }
type Page<T> = { items: T[]; next_cursor: string | null }
type Category = "one_day_pub" | "university_pub" | "festival" | "performance"
  | "exhibition" | "flea_market" | "other"
type EventStatus = "active" | "changed" | "canceled" | "ended"
type ApplicationStatus = "submitted" | "accepted" | "rejected" | "canceled"
type AgeCheck = "none" | "onsite_id_required"
type Session = { user_id: Id; profile_complete: boolean }
type Preferences = {
  interests: Category[]; preferred_regions: string[]; preferred_max_fee: number | null
}
type MyProfile = Preferences & {
  id: Id; nickname: string; university: string | null
  student_status: "student" | "non_student" | "unknown"; student_verified: boolean
  verified_university: string | null
  verified_affiliation: { university_code: string; campus_code: string | null } | null
}
type ProfilePatch = Partial<Preferences & Pick<MyProfile, "nickname" | "university" | "student_status">>
type Summary = { id: Id; title: string; start_at: IsoTime | null; status: EventStatus }
type Favorite = { event_id: Id; created_at: IsoTime; event: Summary }
type Application = {
  id: Id; event_id: Id; status: ApplicationStatus
  created_at: IsoTime; updated_at: IsoTime; age_check_requirement: AgeCheck
}
type ApplicationRecord = Application & {
  event: Summary & { visibility: "published" | "under_review" | "unavailable" }
}
type ChatAccess = {
  state: "open" | "read_only"; write_until: IsoTime | null
  reason: "scheduled_end_unconfirmed" | "ended" | "canceled" | null
}
type EventQuery = {
  date_from?: LocalDate; date_to?: LocalDate; category?: Category; regions?: string[]
  q?: string; cursor?: Id; bounds?: { west: number; south: number; east: number; north: number }
}
type Catalog = {
  universities: { code: string; name: string; parent_code: string | null }[]
  regions: { code: string; name: string; group_code: string }[]
}
```

현재 HTTP 오류는 400 `VALIDATION_ERROR`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN/INELIGIBLE/VERIFICATION_REQUIRED`, 404 `NOT_FOUND`, 409 `CONDITION_UNKNOWN/APPLICATION_CLOSED/DUPLICATE_APPLICATION/CAPACITY_FULL/MANUALLY_CLOSED/DEADLINE_PASSED/NOT_OPEN_YET/AGE_NOTICE_REQUIRED/CHAT_READ_ONLY`, 500 `INTERNAL_ERROR`다. 성공은 현재 200이다. 클라이언트는 오류 메시지 대신 코드를 분기 조건으로 쓴다. 서버에서 세션으로 호출자를 정하고 변경 요청의 Origin을 확인한다. 시연 쿠키는 운영 요청의 신원과 권한에 영향을 주지 않는다.

## 호출 가능 · G1 로컬

| HTTP | 요청 → 응답과 서버 함수 | 인증·권한 |
|---|---|---|
| GET /session | 없음 → `getSession(): Session \| null` | 비로그인은 성공 null |
| GET /profile/me | 없음 → `getMyProfile(): MyProfile \| null` | 본인 |
| PATCH /profile/me | `ProfilePatch` → `updateMyProfile(patch): MyProfile` | 본인. #26은 `Partial<Preferences>`만 전송 |
| POST /profile/me/complete | `{ nickname: string; birth_date: LocalDate }` → `completeProfile(nickname, birthDate): MyProfile` | 최초 가입자 본인 |
| GET /profile/me/birth-date | 없음 → `getMyBirthDate(): { birth_date: LocalDate \| null }` | 본인. 공개 DTO에 포함하지 않음 |
| PATCH /profile/me/birth-date | `{ birth_date: LocalDate }` → `correctMyBirthDate(date): { updated_at: IsoTime }` | 본인, 유효한 과거/현재 날짜, 정정 기록 |
| GET /catalog | 없음 → `getCatalog(): Catalog` | 공개 |
| GET /events/candidates | `EventQuery` → `listEventCandidates(query): Page<EventCandidate>` | 공개 live 후보. 운영 최종 UI 교체 전 아래 F1 변경 필요 |
| GET /events/:id/candidate | 없음 → `getEventCandidate(id): EventCandidate` | 승인·공개 범위. 없거나 공개 불가하면 404 |
| GET /favorites | 없음 → `listFavorites(): Favorite[]` | 본인 |
| PUT /favorites/:id | `{ saved: boolean }` → `setFavorite(id, saved): { event_id: Id; saved: boolean }` | 본인 |
| GET /applications/me | 없음 → `listMyApplications(): ApplicationRecord[]` | 본인. 페이지 wrapper 없음 |
| POST /applications/:applicationId/cancel | 본문 없음 → `manageApplication(id, "cancel"): Application` | 본인 신청 취소. 행사 취소와 별개 |
| GET /events/:id/payment-details | 없음 → `getPaymentDetails(id): { payment_instructions: string }` | 승인된 본인 신청 |
| GET /events/:id/chat-access | 없음 → `getChatAccess(id): ChatAccess` | 행사 접근 검증 후 상태만 반환. 메시지·Realtime은 미구현 |

`EventCandidate`는 `Summary`와 다음 필드로 구성한다.

```ts
type EventCandidate = Summary & {
  category: Category; description: string | null; university: string | null
  organizer_name: string; poster_url: string | null
  end_at: IsoTime | null; end_schedule_type: "scheduled" | "undecided" | "ongoing"
  venue: string | null; address: string | null
  latitude: number | null; longitude: number | null; region_code: string | null
  fee: number | null
  eligibility: "public" | "students_only" | "specific_university" | "unknown"
  eligible_university: string | null; eligibility_note: string | null
  age_policy: "unrestricted" | "restricted" | "unknown"; age_note: string | null
  alcohol_age_rule_applies: boolean; organizer_min_age: number | null
  application_start_at: IsoTime | null; application_deadline: IsoTime | null
  application_deadline_is_date_only: boolean
  application_method: "walk_in" | "advance" | "inquiry" | "unknown"
  application_channel: "internal" | "external" | "none" | "unknown"
  application_url: string | null; sns_url: string | null; source_url: string | null
  capacity_limit: number | null; current_count: number | null; remaining_count: number | null
  updated_at: IsoTime; data_scope: "live" | "demo"
  promotion: { active: true; promoted_at: IsoTime; active_until: IsoTime } | null
}
```

조회 문자열은 반복 `region`과 `bounds=west,south,east,north`를 쓴다. 날짜는 KST, 마감 시각은 배타 경계다. 관심 행사와 신청 내역을 `event_id`로 합쳐 개인 캘린더를 구성한다. 전용 캘린더 API는 없다. 신청자 DTO는 신청 ID·닉네임·시각·신청 상태·현장 확인 필요 여부만 제공하며 호출자는 행사 소유자다. 운영자 승인·반려는 관리자, 명시적 공개·접수 마감은 소유자가 수행한다.

## 확정 정책 · 후속 구현 계약

```ts
type SubmitApplication = { event_id: Id; age_notice_acknowledged: boolean }
type ReportBody = {
  target_type: "community_post" | "community_comment" | "event_message"
  target_id: Id
  reason: "spam" | "abuse" | "privacy" | "sexual" | "scam" | "other"
  detail?: string
}
type ReportReceipt = { id: Id; status: "pending"; created_at: IsoTime }
type Block = { blocked_user_id: Id; nickname: string; created_at: IsoTime }
type Attendance = { event_id: Id; created_at: IsoTime }
```

| 제안 HTTP | 요청 → 응답과 서버 함수 | 인증·권한·오류 |
|---|---|---|
| POST /applications | `SubmitApplication` → `submitApplication(eventId, { age_notice_acknowledged }): Application` | 로그인·프로필 완료. F1과 최신 DB 검증 후 submitted. 아래 활성화 조건 적용 |
| POST /reports | `ReportBody` → `submitReport(body): ReportReceipt` | 로그인·대상 접근 필요. 추가 내용 최대 500자. 본인 콘텐츠 또는 잘못된 입력은 400, 접근 불가 대상은 404. 동일 신고자·대상 중복 차단과 서버 요청 한도 적용. 접수만으로 자동 삭제하지 않으며 신고 내용은 운영자만 열람. 중복 및 요청 제한 전용 코드는 구현 전 합의 |
| GET /blocks | 없음 → `listMyBlocks(): Block[]` | 본인 목록 |
| PUT /blocks/:userId | `{ blocked: boolean }` → `setBlock(userId, blocked): { blocked_user_id: Id; blocked: boolean }` | 본인 관계, 자기 차단은 400. 차단한 사람에게 상대 글·댓글·채팅을 표시하지 않고 양측 직접 상호작용을 제한. 오류·알림에 차단 사실이나 상대 개인정보를 노출하지 않음. 목록·상세·채팅 이력·Realtime에 동일 적용 |
| GET /attendances | 없음 → `listMyAttendances(): Attendance[]` | 본인 |
| PUT /attendances/:eventId | `{ attended: boolean }` → `setAttendance(eventId, attended): Attendance \| null` | 본인. 등록은 접근 가능한 실제 종료 처리 행사에 한정. 취소 행사 신규 등록 불가. 미종료 409, 접근 불가 404. 본인 기록 해제는 행사 공개 상태와 별개. 종료 처리 시각을 DB에서 확인 |

`event_attendances`는 `(user_id, event_id)` 고유 키와 서버 기록 시각 `created_at`을 갖는다. 모잇 신청·저장 기록은 등록의 전제 조건이 아니다. 출석 인증·신청·정원에는 영향을 주지 않는다. #28의 시작 이후 및 저장·신청 행사 중심 화면은 운영 계약과 다르므로 전환 때 적용 범위를 수정한다. #27의 닉네임 차단과 #29의 시연 행사 ID 기반 취소도 운영 연동 때 교체한다.

커뮤니티 글·댓글·선택 투표, 공개 집계, 작성자 전용 개별 결과, 채팅 이력·메시지·Realtime, 관리자 신고 처리는 운영 구현 전이다. 커뮤니티는 글·댓글 작성자 권한과 투표 마감을 서버 검사하고 본인 응답 변경·취소를 지원한다. 채팅은 `GET/POST /events/:id/messages`를 후속 경로로 두고 조회·구독·전송 각각에서 접근을 확인한다. 예정 종료 후 실제 종료 미기록 및 취소·비공개 규칙은 서버에서 검사한다. 운영 세부 DTO와 오류 코드는 후속 합의 대상으로 구분한다.

## F1·F4 전환 · 검증 대기

- 운영 F1은 `src/lib/shared/eligibility/`와 `src/lib/shared/event-state/`를 재사용한다. DB 카탈로그의 상위 관계와 검증 캠퍼스가 있으면 캠퍼스 코드, 없으면 검증 대학 코드를 전달한다. 생년월일은 서버 내부 입력으로만 쓴다.
- 후보 DTO를 최종 공개 응답으로 그대로 사용하지 않는다. 승인·공개·live를 먼저 확인하고, 주류 연령 미충족은 목록·지도·상세·홍보에서 제외한다. 현재 공개 후보 HTTP 및 직접 호출 가능한 DB 후보 RPC도 같은 경계로 옮긴 뒤 공개 최종 DTO를 제공한다. 숨겨진 상세는 404, 목록은 서버 필터 후에도 다음 커서 진행을 보장한다.
- 최종 DTO는 `eligibility_result`, `eligibility_reasons`, `application`, `availability`, `age_check`를 갖는다. F1 결과는 `eligible / needs_verification / unknown / ineligible`, 접수 상태는 `open / not_open_yet / deadline_passed / manually_closed / full / not_required / unknown` 또는 취소·종료 시 null이다. F1 이유와 HTTP 오류는 별개다.
- 신청 판단에는 `application_open_confirmed`와 `applications_manually_closed_at` 등 DB 최신값을 사용한다. 선호는 자격에 영향을 주지 않는다. `advance + none`은 저장 불가다. 내부 신청만 F4로 처리한다. 현장 확인 대상의 동의를 검사하며 실제 연령 인증으로 표시하지 않는다.
- 수정된 F1 공식 병합, 역할·RPC 우회 차단, 동시 신청·마지막 한 자리·마감·문서 대조를 모두 통과한 뒤에만 제출을 활성화한다. 현재 SET cookie나 직접 PostgREST 호출로 일반 사용자에게 신청 저장 권한을 부여하지 않는다. 서비스 역할은 서버에만 두고 이벤트·프로필·생년월일 버전과 DB 잠금으로 판정 이후 변경을 재검사한다.

## 코드 매핑

| 시연 또는 내부 표현 | 운영 전송값 |
|---|---|
| day_hof / pub | one_day_pub / university_pub |
| categories / regions / maxFee | interests / preferred_regions / preferred_max_fee |
| 시연 신고 post / comment / chat_message | community_post / community_comment / event_message |
| 시연 차단 닉네임 | blocked_user_id |
| applied_at / 행사 ID 취소 | created_at / 신청 ID 취소 |
| 매핑 없는 지역·미확인 참가비 | null. 0은 무료. 지역은 /catalog 세부 코드 |

## 공통 문서 반영 범위

#22와 #23은 같은 문서 변경이다. 새 변경은 그 내용을 기준으로 이어 붙인다. `DATA_CONTRACT.md`에는 위 안전 정책과 운영 API 링크, `AGENTS.md`와 `DEVELOPMENT_RULES.md`에는 /me/preferences, /me/blocked, /report의 Claude UI 및 Codex 운영 API 경계를 추가한다.

세 서버 스위치 `MOIT_DEMO_MODE`, `MOIT_INTERNAL_DATA`, `MOIT_PRESENTATION_MODE`는 기본 비활성이다. Production에서는 모두 강제 비활성이다. 내부 자료는 보호된 Preview에서 실제 세션과 별도 내부 권한을 매번 확인한 뒤에만 제공한다. 실제 원본은 비공개 Storage에 두고 공개 정적 파일·Production 빌드·OG·원본 URL·공유 캐시에 포함하지 않는다. 발표 모드는 표시만 바꾸고 시연 쿠키는 운영 DB와 권한에 영향을 주지 않는다. 직접 이미지·상세·공유·OG·캐시·과거 Preview를 비로그인·일반·내부 권한별로 검증한다.

## #34 연동 메모

- 통합 브랜치의 최종 조회 초안은 GET /api/shared/events 및 GET /api/shared/events/:id다. 후보 호환 경로는 기존 보수적 응답을 유지한다. 최종 DTO의 ended_at과 F1 결과를 사용하고, 접수 내부 입력은 공개 응답에서 제외한다.
- DOB는 개인 정보 전용 화면의 본인 조회에만 유지한다. 지도·홈·상세 판정을 위해 브라우저에서 DOB를 가져오지 않고 최종 DTO의 판정을 사용한다. 운영 노출은 서버가 결정한다.
- 페이지에서 제외된 행사만 들어 있었더라도 next_cursor가 있으면 다음 페이지를 조회한다. 유효한 세션으로 평가하지만 ID·역할은 브라우저 입력으로 받지 않는다.
- 신청 취소 경로는 유지한다. 신규 신청 제출은 서버 함수 준비 단계이며 POST 경로는 합의·검증 후 활성화한다.

## 운영 배너 및 #34 연동 보완

- `GET /api/shared/ads` → `Result<{ id: Id; title: string; image_url: string; target_url: string; ends_at: IsoTime }[]>`. 로그인 불필요. 활성화된 live 광고를 `starts_at <= now < ends_at`에만 반환한다. 이미지 URL은 단기 서명 URL이라 저장하지 않고 다시 조회한다. 오류는 `INTERNAL_ERROR`다. 광고는 행사 홍보와 별도 배지·배치로 처리한다.
- 실제 생년월일이 없는 주류 행사 이용자는 F1 확인 필요(`BIRTH_DATE_REQUIRED`), 홍보 우대 없음, 내부 신청 불가다. 확인된 법정 연령 미달 이용자는 최종 목록·상세에서 제외한다. 기존 후보 호환 경로는 모든 주류 행사를 계속 제외한다.

## 공동 통합 순서

1. 검토된 #7 → #8 → #9 → #10 → #11을 실제 base 기준으로 한 층씩 반영한다. 반영 직전 보호 규칙, 필수 체크, 승인, 최신 diff를 확인한다.
2. #12의 Production 차단과 #24의 Preview 요청별 로그인·내부 권한 및 Production 산출물 원본 제외를 확인한 뒤 #12 이후의 스택을 실제 base 순으로 연결한다. #25와 해당 스택의 일괄 PR은 #24 해결 이전에 통합하지 않는다. 공유 문서 #23은 별도 확인한다.
3. 승인된 F1과 통합 G1을 합친 뒤 격리 스택에서 기존 8개 G1 마이그레이션을 순서대로 적용한다. 다음으로 `20261205000100_g1_f1_boundary.sql` → `20261205000200_g1_promotions.sql` → `20261205000300_g1_ads.sql` → `20261205000400_g1_admin_promotions.sql`을 적용한다. 이미 적용된 마이그레이션은 다시 실행하지 않는다.
4. 지도·홈·상세 데이터를 `GET /api/shared/events` 및 `GET /api/shared/events/:id`로 교체한다. 비공개, 취소, 주류 연령 미달을 UI에서도 같은 결과로 확인한다. 홈 배너는 `GET /api/shared/ads`의 `AdSummary[]`를 사용한다. 서명 URL은 단기 응답이며 영구 캐시하거나 DB에 저장하지 않는다. 홍보 마커는 일반 행사와 동일하게 유지한다.
5. 인증 프로필·참가자/주최자 권한, 신청 마지막 한 자리 경쟁과 공개 철회 경합을 공동으로 재확인한다. 운영 F4 제출은 승인 후 별도 연결한다. `run-g1-f1-isolated.sh`는 제출 경로를 격리된 테스트 복사본에만 주입한다.
