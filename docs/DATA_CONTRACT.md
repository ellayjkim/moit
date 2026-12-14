# MOIT 공통 데이터·협업 규격 v1.0

**2026.12.01 KST | v1.0 최종 통합본**

이 문서는 MOIT의 공통 데이터·협업 규격이다. 기존 정책 중 명시적으로 변경하지 않은 사항은 유지한다. 구현 전 교차 확인이 필요한 기술값은 10장에 기록하며, 마이그레이션 적용은 별도 승인 후 Codex가 진행한다.

## 0. 근거 및 적용 절차

- [PM 최종 협의 회신](CONTRACT_REVIEW_v1.0_REPLY.md), [F1 참여 판정 명세 v0.5 및 보완](F1_ELIGIBILITY_SPEC.md), [대학·지역 표준 코드 v0.2](STANDARD_CODES.md), [공통 개발 및 협업 규칙](DEVELOPMENT_RULES.md), [UI_GUIDE v0.2](UI_GUIDE.md)를 함께 적용한다.
- 공통 PR #2 → #4 → #5 → #6 병합 기준은 `main`의 `1c56c1a`다. F1의 두 잔여 분기는 명세와 회귀 사례 E27c·L14b·L14c에 반영됐다. 표준 코드 목록은 참조 테이블 시드 작성 전에 검증한다.
- F1은 `src/lib/shared/eligibility/`, 행사 상태 유틸은 `src/lib/shared/event-state/`에 둔다. Claude가 작성하고 Codex가 리뷰해 서버에서 재사용한다. 홍보 `getPromotionUsage()`, `/api/shared/*`, `/auth/*`는 Codex 담당이다. `/me`·`/community` 사용자 UI와 공통 컴포넌트는 Claude가 작성하고 Codex가 리뷰·재사용한다.
- 공통 환경은 `.nvmrc`의 Node `22.23.5`, `package-lock.json`과 `npm ci`를 사용한다. 검증 명령은 `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`다. 테스트 파일이 없으면 러너 확인으로 기록한다. 미실행 검증은 NOT RUN으로 표시한다. 브랜드 프리뷰 기록과 기능 화면 실기기 확인 항목은 UI_GUIDE §1을 따른다.

### 최신 데이터 계약의 세부 적용

- 공통 필드 `application_open_confirmed`(시작일 없이 현재 접수 중 확인), `application_deadline_is_date_only`(표시 정밀도, 배타적 마감 경계는 application_deadline), `preferred_regions`(세부 코드 배열), `preferred_max_fee`(nullable 원화 정수, 0 무료), `interests`. 이전 singular preferred_region은 실제 존재하고 매핑 가능한 경우에만 이전. 접수 상태 `open/not_open_yet/deadline_passed/manually_closed/full/not_required/unknown`; 취소·종료 F1 접수 null, 서버 신규 신청 불가 `unavailable`. 기간·채널·공개 기본 검증 먼저: start >= deadline 또는 필수 기간 미확인은 unknown/APPLICATION_PERIOD_UNKNOWN, advance+none은 유효하지 않아 open 불가 및 F4 차단(`unknown` / `APPLICATION_METHOD_UNKNOWN`). 유효 사전 기간 순서 deadline_passed → manually_closed → not_open_yet → full → open. CTA 공개 권한 선검사 및 최신 F4 조건 검사, 기존 제한 요약 신규 신청 없음.
- F1 이유 코드(F1 v0.5 §6): EVENT_CANCELED, EVENT_ENDED, TIME_UNKNOWN, END_TIME_UNCONFIRMED, STUDENT_REQUIRED, VERIFICATION_REQUIRED, SCHOOL_MISMATCH, UNIVERSITY_UNCONFIRMED, ELIGIBILITY_UNKNOWN, AGE_UNCONFIRMED, BIRTH_DATE_REQUIRED, AGE_MISMATCH, ALCOHOL_AGE_MISMATCH, APPLICATION_METHOD_UNKNOWN, APPLICATION_PERIOD_UNKNOWN, APPLICATION_CLOSED, DATE_MISMATCH, OVER_BUDGET, FEE_UNKNOWN, CATEGORY_MISMATCH, REGION_MISMATCH, REGION_UNKNOWN, QUERY_MISMATCH. full/manually_closed는 접수 상태, 서버 오류와 이유 코드 별개. ALCOHOL_AGE_MISMATCH/QUERY_MISMATCH 숨김에 사용. 특정 지역 코드 누락은 OFF+ineligible보다 먼저 제외, 일반 핀 없음, 필요시 별도 선택 조건 확인 필요 영역. D6 주류 법정 연령 미충족 ON/OFF 미노출 유지. 공개 DTO에는 보호된 DOB 대신 행사별 연령 판정·현장 확인 여부만. 회차 미선택 MVP에서 실제 참여 가능한 공개 행사에 한해 KST max(시작일, 판정일); 시작일 누락은 미확인. F4 서버에서 재판정; 미래 선택 회차 도입 시 해당 일자.
- `end_at` 예정 종료, `ended_at` 실제 정상 종료 별도 저장. 정상 종료 status와 실제 기록 원자적 처리; scheduled 경계부터 탐색/신규 신청/홍보 중지. 예정 종료 지났고 실제 종료 미기록이면 채팅 신규 쓰기 일시 제한, 주최자 확인 후 실제 종료 시각 기준 24시간 쓰기, 이후 읽기 전용, 정상 종료 시점부터 30일 보관. 종료 미정/지속 운영에 임의 타이머 없음. 취소·비공개·정지 별도 접근 제한; 취소 후 읽기/신고 증거 보존 세부는 미결.
- 입금 안내는 본인 행사 주최자 관리 및 해당 행사 accepted 신청자만 제한 조회. submitted/rejected/canceled, 행사 취소, 비공개·정지·재검수 중 이용자에게 미노출(보수적 권한 기본값, 계약 반영 시 확인). 실제 결제·입금 확인·정산 없음, demo 가상 안내만. 신청자 제한 목록 닉네임/신청 시각/신청 상태/현장 신분증 확인 필요 여부, 이메일·DOB 미노출.
- 홍보 terminal `ended`(정상 종료/최종 신청 마감), `canceled`(행사 취소 등), `exhausted`(부여 시간 소진) 분리. 중복 종료 경계는 서버에서 일관 처리하고 사유/행위자/시각 및 실제 잔여량 기록; 종료 사유 enum 세부는 구현 계약 확인. 3/7/14일 행사 귀속 활성 시간, 만석/수동 마감/재검수/일시 비공개 중 노출·차감 함께 정지, 모든 사유 해소 후 동일 행사 재개, 다른 행사·계정 이월 금지, 동일 행사 연장 신청 가능. 서버 활성 홍보 응답 `active_until` 필수(소진·최종 접수 마감·행사 종료 중 적용되는 가장 이른 경계, 갱신/강제 재조회 포함), active인데 만료 기준 누락 시 우대 금지. 실제 결제 및 환불 제외, 플랫폼 귀책 기간 보존/연장 또는 보상 원칙 유지.

### 대학·캠퍼스 및 지역 표준 코드 (PR #5, 카탈로그 확정은 DB 구축 전)

- `universities` 참조 테이블: 안정 코드 PK, 표시명, 대학/캠퍼스 구분 및 상위 대학 코드 FK, 신규 선택 활성 여부. `regions`: 세부 코드 PK, 표시명, 생활권 그룹, 신규 선택 활성 여부. 정확한 컬럼명·seed는 실제 STANDARD_CODES와 공동 타입에 맞춰 확정. 프로필/행사 단일 코드 FK, preferred_regions 배열 원소별 서버 검증(직접 쓰기 우회 차단), 카탈로그 동일 사용. 폐기 코드는 기존 참조 보존, 신규 선택 금지. `other` 자기 신고 전용, 검증/자격 일치 금지. F1 순수 함수에 필요한 상하위 관계 전달, DB 직접 접근 금지.
- 대학 전체 코드 `myongji`, `kyonggi`, `yonsei`와 캠퍼스 구분. 예시 후보 myongji_humanities(인문 서울), myongji_natural(자연 용인), kyonggi_seoul(서울), kyonggi_suwon(수원), 연세 서울/미래 캠퍼스 코드 명칭은 실제 목록 확정 후 사용. 행사당 자격 코드 하나; 대학 전체 조건에는 검증 소속 대학(검증 캠퍼스의 상위 대학 포함), 캠퍼스 한정에는 검증된 해당 캠퍼스만 일치, 대학만 확인되고 캠퍼스 미확인이면 unknown/UNIVERSITY_UNCONFIRMED. 자기 신고와 검증 정보 분리. 정확한 코드와 법정동 목록은 전수 검증 완료가 아님.
- 주소 기반 추천은 시·구·법정동 조합만 사용, 행정동 혼동·모호한 주소는 자동 확정 금지. 주최자 확인 후 저장, 조회 실패 null, seoul_other/outside_seoul은 실제 주소 확인 시만. 그룹 선택은 세부 코드로 펼쳐 저장. 생활권은 공식 행정구역과 구분. 서대문 행정동 신촌동 문자열만으로 분류하지 않고 법정동 신촌동/창천동/대현동/대신동/봉원동을 구분; 당인동·연희동 매핑은 서비스 생활권 분류로 표시하고 실제 목록 검증. 실제 좌표는 별도, 추정 핀 금지.
- AI university 및 eligible_university 원문 각각 보존, 정규화 후 유일 후보만 폼에 제안하고 주최자 확인. 국대·동대·홍대·이대 등 STANDARD_CODES의 자동 매핑 금지 별칭은 원문을 보존하고 후보만 제안한다. 대학 후보가 하나여도 참가 자격의 캠퍼스 범위가 불명확하면 확인 필요. AI가 검증 상태를 변경하지 않음.

### UI v2 연동 (PR #6)

- 기존 주최자 시안/레이아웃 유지. 승인 완료 ≠ 공개: 승인 후 명시적 공개 CTA, 검수와 공개 상태 별도 배지. 신청자 목록 신청 상태 필수. 공통 /me·헤더·워드마크·알림 제외·5탭, 상태별 의미가 다른 배지를 한 enum으로 합치지 않는다. 정원은 submitted+accepted, 외부 미확인/제한 없음 구별. 월간 달력 공통 컴포넌트, KST, 퍼플 행사 점·황갈색 마감 점, 양쪽 데이터/카드 동작 분리. 홍보와 광고 라벨 구분. 주최자 홍보 사용/잔여 및 중지 사유 표시.
- 360 최소/390 기본, 768–1023 모바일 구조, 1024–1279 PC 상단 메뉴 및 상세 선택 시 오버레이, 1280+ 넓은 PC 3단. 380/400px 패널은 넓은 화면 목표치, 작은 PC 고정 폭 강제 금지. 지도 조작·오버레이 닫기·키보드·safe-area 확인. 시안은 구현 검증 완료 증거가 아니다.

## 1. 서비스 범위 및 역할

대학생 주최 행사(일일호프·대학/학과 주점·축제·공연·전시·플리마켓 등)의 탐색/연결. 초기 신촌·홍대. 이용자는 대학생으로 제한하지 않는다. 동일 일반 계정에서 개인 사용자/주최자 모드를 전환하고, 내부 관리자 권한은 별도다. 지도 기본 진입.

한 GitHub 저장소, Next.js App Router/TypeScript(Tailwind v4), Supabase Auth/Postgres/Storage/Realtime, NAVER Maps/Geocoding, Gemini API, Vercel. 실제 버전·파일 구조는 저장소 확인 후 확정. Claude Code/Codex는 개발 도구이고, 서비스 AI는 Gemini 포스터 추출이다. 참여 판정은 규칙 기반 코드. 실제 결제·환불·정산·티켓·펀딩·대관 중개, 비공식 크롤링, 공공데이터 API, DM, 네이티브 앱, AI 자연어 추천, 유료 AI 심층 수요 리포트는 MVP 제외. 내부 참가 의사 신청은 실제 기능, 프리미엄 홍보 결제는 시연이다.

A = Claude(개인 사용자·공용 커뮤니티 UX/기능), B = Codex(주최자·내부 운영자·공통 DB/권한).

| 기능 | A | B |
|---|---|---|
| F1 판정 | 순수 공통 F1 모듈 작성, 지도/홈 필터·그룹 | DB 입력/DTO, F4에서 모듈 재사용 및 서버 최종 검증 |
| F2 지도 | NAVER 지도·위치 권한·검색·핀/목록 | 주소 저장·Geocoding·좌표 검증·공개 범위 조회 |
| F3 상세 | 포스터·상태·정원·신청/저장/번개팟 UX | 등록 및 제한 DTO, 공개/기록 권한 |
| F4 신청 | 제출/동의/본인 내역·취소 UX | 신청 서버, 중복/정원/상태 전환, 주최자 신청자 관리 및 제한 입금 안내 |
| F5 AI 등록 | 승인된 행사 표시 | Gemini·등록·수정·검수·공개·수동 대체 |
| F6 홍보 | 홈 카테고리·지도 목록 우대, 홍보 표시 | 신청·정책 동의·누적 시간·일시 중단/재개·종료·시연 |
| F7 광고 | 활성 브랜드 광고 배너 표시·링크 | 내부 관리자 광고 등록/기간/상태 관리 |
| F8 번개팟 | 행사별 실시간 공개 채팅 UX·사용자 기능·신고/차단 | DB/RLS/RPC·실시간 권한·운영자 신고/숨김 |
| F9 커뮤니티 | 양 모드 공용 글·댓글·선택 투표·작성자 결과 전담 | DB/RLS·집계/작성자 제한 조회·운영자 신고·주최자 대시보드 연결 |
| F10 운영자 | 사용자 신고 접수 UX | 검수·승인·반려·정지·신고/광고 처리 |
| F11 인증 | 인증 안내/배지/개인 UX | Auth·실제 대학 인증 서버(선택) |
| 캘린더 | 개인 사용자 | 주최자 및 공통 조회 규격 |

공통 UI/루트/토큰·탭·배지·달력·카드는 A 선작성 및 B 리뷰 제안; B 재사용. Auth/세션/공통 Supabase 클라이언트 및 DB 타입은 B. A는 초기 프로젝트/배포와 공개 지도 설정, B는 별도 앱 생성 금지. 공통 파일·패키지 변경은 사전 공동 승인.

## 2. 공통 데이터 및 권한 기본 규칙

- snake_case, UUID PK/FK, 시간 `timestamptz` ISO 8601 전송 / Asia/Seoul 표시, 생년월일은 `date`, 원화 integer(>=0), 무료 0, 모름 null. `?`는 nullable; 그 외 NOT NULL 원칙. 생성/수정 시각 DB 관리. 위경도 WGS84, 둘 다 존재 또는 둘 다 null. `null`을 무제한·무료·확인 완료로 임의 치환하지 않는다.
- 단일 참가비/주 참여 방식/특정 대학 1곳을 기본으로 하고 복수 조건은 원문 보존 및 확인 필요. 대학·지역 표준 코드 목록은 합의. 좌표 없는 행사는 지도 제외, 홈에 위치 확인 필요 표시. 위치 권한 거부 시 직접 지역 선택. 이용자의 현재 정확한 위치는 DB/로그에 저장 금지.
- `data_scope=live/demo/internal` 단일 기준. live=공개 권한 확보 실제 행사, demo=가상 시연, internal=내부 테스트. 서버가 모드를 통제하고 내부는 일반/시연 조회 불가. 하위 신청·채팅은 행사 범위, 댓글·투표는 게시글 범위 상속. 직접 ID 조회/RPC/Realtime/캐시까지 격리. 공개 화면 `is_demo` 필요 시 계산값.
- 모든 public 테이블 RLS, 최소 GRANT 및 컬럼 권한/제한 RPC, Storage 경로 권한 적용. 일반 클라이언트가 role, 검증 여부, 승인/홍보 상태, 집계/시간/소유자를 변경하지 못하도록 서버 강제. 세션에서 사용자 ID 도출. SQL Editor SELECT 성공은 RLS 검증 아님.
- 이메일은 Auth에만. 생년월일·연락처·검수 메모·계좌·원본 투표·원본 Storage 경로·비공개 프로필 전체를 공개 DTO에서 제외. 키/비밀번호는 안전한 서버 환경변수로만 관리, GitHub/채팅/분석 로그 금지. 서비스 역할 키 최소 사용.

## 3. P0 핵심 스키마 (제안 명칭)

### profiles 및 보호된 회원 정보

`profiles`: id=auth.users.id, nickname, university?, student_status(student/non_student/unknown), student_verified(default false), verified_university?, interests(category[]), preferred_regions[], preferred_max_fee?, role(user/admin), created_at, updated_at. 자기 신고 대학명/학적과 검증 대학 코드는 별개. 대학 코드 필드명 또는 기존 필드 의미는 F1 팀 대조에서 확정. 인증·role 서버 전용.

`birth_date date`는 보호된 회원 데이터에 저장(별도 private profile 테이블 권장, 공개 프로필과 분리). 가입 필수, 유효한 날짜·미래일 거절, 기존 누락 회원은 제한 행사 신청 전 입력. 본인과 제한된 서버만 접근, 주최자는 현장 확인 필요 여부만 수신. 정정 경로 및 변경 기록 최소화. 선호는 interests, preferred_regions, preferred_max_fee; 날짜는 직접 필터. F4 권한에 사용 금지.

### events

기존 필드 유지: id, organizer_id FK, title, category(one_day_pub/university_pub/festival/performance/exhibition/flea_market/other), description?, university?, organizer_name, poster_path?, start_at?, end_at?, venue?, address?, latitude?, longitude?, fee?, eligibility(public/students_only/specific_university/unknown), eligible_university?, eligibility_note?, age_policy(unrestricted/restricted/unknown), age_note?, application_start_at?, application_deadline?, application_method(walk_in/advance/inquiry/unknown), application_channel(internal/external/none/unknown), application_url?, sns_url?, source_url?, source_note?, review_status(draft/pending/approved/rejected/suspended), status(active/changed/canceled/ended), data_scope, created_at, updated_at.

추가/변경:

| 필드/규칙 | 의미 |
|---|---|
| published_at? | 승인과 공개 분리. null=미공개; 운영자 승인만으로 공개하지 않음. 공개 이력 별도 보존 권장 |
| region_code? | 합의된 지역 코드. 실제 좌표와 별개. 추정값 주최자 확인 |
| review_note? / review history | 주최자·운영자 제한. 검수 변경 이력/반려 이유/재제출 추적 |
| alcohol_age_rule_applies boolean | 주류 관련 연령 규칙 적용 여부. 주최자 확인 |
| organizer_min_age integer? | 주최자 자체 최소 만 나이. 두 기준 함께 적용 가능 |
| capacity_limit integer? | null=명시적 제한 없음, 양수=최대 신청 인원. 초안 미확인과 제한 없음 혼동 금지(폼 선택 필수) |
| applications_manually_closed_at? | 조기 마감 시 설정, 수동 재개 시 해제; 원래 마감 연장 아님 |
| application_open_confirmed | 시작일 없이 접수 중임을 확인한 경우 true; 미확인과 구분 |
| application_deadline_is_date_only | 날짜만 있는 마감 표시 정밀도 |
| ended_at? | 실제 정상 종료 시각; 예정 end_at과 별도 |
| end_schedule_type | scheduled / undecided / ongoing. 등록 시 필수 응답 |
| promoted_at? | 최초 홍보 신청 정렬 기준, 재활성 시 리셋 금지. 고정 promotion_expires_at는 활성 누적 계약으로 대체 |

제목·카테고리·주최는 필수, 빈 제목/주최 금지. 승인 전 시작 일시·장소·주최 및 출처 확인. 불명확한 참가비/자격/마감은 표시하고 임의 추정하지 않는다. `specific_university`는 eligible_university 필수. advance는 internal/external/unknown, 외부는 공식 http(s) URL 필요; walk_in/inquiry는 none 기본. 실제 포스터 원본은 비공개 Storage, 승인된 공개 권한 이미지 URL만 DTO 제공. demo는 출처를 꾸미지 않고 자체 샘플 명시.

### 공개 및 검수 상태 전이

수동 등록 또는 AI 초안 → 주최자 수정/확인 → pending 검수 요청 → 운영자 승인/반려 → approved 미공개 → 주최자 명시적 공개. 핵심 정보 변경(일시/장소/자격/참가비 등)은 공개 중단 + pending 원자적 전환, 재승인 후 다시 공개. 세부 변경 분류표는 공동 확정. 취소/정지/공개 철회는 신규 탐색·신청 중단. 승인 기록과 공개 이력 별도, 기존 신청자는 본인 신청의 제한 행사 요약과 검수/취소 상태 조회 가능. 검수 이유는 주최자/관리자 전용. 신청 있는 행사 임의 물리 삭제 금지.

기본 공개 권한(승인+공개+범위)과 현재 탐색/신규 신청, 과거 기록, 채팅 열람을 분리한다. 정상 종료 후 지도 제외가 과거 기록/채팅 삭제를 의미하지 않는다. 주최자는 자신의 비공개/검수 중 행사도 관리 가능. 운영자는 대학생 주최 여부, 출처·정확성·사기/중복·연령 조건·차별/안전·개인정보 등을 검수하고 반려 이유 제공.

### 종료 일정과 시간

- scheduled: end_at 필수, end_at > start_at. 종료 시각 도달부터 기본 탐색/신규 신청 제외.
- undecided: end_at=null, 종료 일정 미정 표시. 시작 후 진행 여부 불확실하면 확인 필요 그룹, 신규 내부 신청 제한. 시작 지남만으로 ended 처리 금지.
- ongoing: end_at=null, 정상 공개/운영 중이면 탐색 유지; 신청 기간·정원 별도 검사. 종료 예정 확정 시 수정 요청. 종료 시각 모름을 무기한 날짜 필터 일치로 추정하지 않음.
- 주최자에게 종료 확정 즉시 수정 안내, 검수 시 확인/수정 요청. 직접 정상 운영 종료 시 실제 종료 시각 `ended_at` 기록(`end_at` 예정값 보존). status=ended 단독 저장 금지. 실제 종료와 취소 별개. 종료시각 과거 입력 시 즉시 읽기 전용 가능 안내.
- KST 반열림 구간 [start,end). 날짜만 마감이면 주최자 확인 후 다음 날 00:00 KST 배타적 마감. 명시 18:00이면 해당 시각부터 마감, 24:00은 다음 날 00:00. 마감만 있고 시작 없는 경우 현재 접수 중 확인 시만 열림; 모름은 기간 미확인. 역전/불가능 날짜 거절. 다일 일정·자정 종료·점 일정(범위 시작<=시점<범위 끝) 정확 처리. 서버 시각 우선.

### applications 및 입금 안내

id, event_id FK, applicant_id FK, status(submitted/accepted/rejected/canceled), created_at, updated_at, UNIQUE(event_id,applicant_id). 추가 `age_check_requirement`(none/onsite_id_required), `age_notice_acknowledged_at?`; 변경 후 재확인 필요 상태는 기존 4개 상태를 덮어쓰지 않는 별도 값/이력 제안. accepted=신청 승인, 실제 참석·입장·입금·예약 확정 아님.

상태 전이: submitted→accepted/rejected(본인 행사 주최자), submitted/accepted→canceled(신청자 본인), canceled→submitted(같은 행, 최신 자격/정원/마감 재검증); rejected 재신청은 MVP 제외 권고. 취소 가능 시한 등 미결은 10절. 신청자 목록은 닉네임·신청 시각·상태·현장 확인 필요 여부, 생년월일/이메일 비공개. 세션, 공개/승인/범위, 행사 상태, advance/internal, 기간, 자격, 본인 행사 금지, 중복·정원 및 동의 확인을 같은 저장 경계에서 재검증. 화면에 오래된 값이 있어도 서버 결과 우선.

`event_payment_details`: event_id PK/FK, payment_instructions, created_at, updated_at. 선택 항목이며 공개 DTO 제외. 해당 주최자 및 해당 행사 accepted 신청자만 제한 조회(접수/취소/반려/행사 취소 시 미노출; 최신 권한 검사). 시연 가상 안내만; 실제 결제/입금 확인/환불·정산 기능 없음.

### 정원 및 조기 마감

정원 점유 = submitted + accepted 행 수. 승인 전환은 한 행 유지, canceled/rejected 제외. 마지막 한 자리 동시 신청은 하나만 성공. 행사 단위 잠금/직렬화로 신청/취소/반려/재신청/정원 변경/마감/재개 경합 처리. 현재 점유보다 작은 정원 변경 금지. 만석은 자리 발생 시 기간 내 자동 재개, 수동 마감은 자리가 나도 유지. 수동 재개는 원 마감 전/공개 및 정원 조건 만족 시에만 신규 접수 가능. 내부 신청 집계 current_count/capacity_limit/remaining_count; 제한 없음이면 잔여 null. 외부/현장 방식 확인되지 않은 현재/잔여 인원은 null, 확인된 총정원만 안내. 집계에 신청자 ID 없음.

## 4. F1/F4 공통 판정 및 홍보 배치

F1은 A가 `src/lib/shared/eligibility/`에 순수 TS로 작성(경로 공동 승인), B가 최신 DB를 DTO로 변환해 서버에서 직접 재사용. 클라이언트 계산은 UX이며 권한의 근거가 아님. 서버 순수 함수 입력에 now(KST 기준 변환), 행사 조건, 검증 상태 및 보호된 자기신고 생년월일을 전달한다. 클라이언트 입력에는 행사별 계산 결과 및 현장 확인 필요만 전달한다. 생년월일을 공개 DTO에 실어서는 안 된다. 구체 시그니처는 F1 원문 대조 후 확정.

| 구분 | 계약 |
|---|---|
| 실제 참여 결과 | eligible(참여 가능), unknown(확인 필요), needs_verification(인증 시 참여 가능), ineligible(참여 불가) |
| 실제 접수 상태 | open / not_open_yet / deadline_passed / manually_closed / full / not_required / unknown; 취소·종료 null, unavailable은 서버 응답 전용 |
| 탐색 선호 | match / mismatch / unknown (날짜·예산·지역·카테고리), 실제 참여 결과와 별개 |
| 표시 그룹 | 맞춤 ON: eligible 중심, unknown 및 needs_verification 별도 기본 접힘, 명백한 mismatch/ineligible 숨김. OFF: 일반 후보 표시, ineligible 하단 기본 접힘(회색 핀). 주류 연령 미충족은 ON/OFF 모두 제외. 직접 조건은 항상 적용 |

우선순위: 명백한 불충족 > 미확인 > 인증 필요 > 충족. 복수 이유 제공. 접수 예정이어도 자격은 충족할 수 있으며, 선호 미확인(예: 참가비)만으로 실제 신청 차단 금지. F1은 `deadline_passed`를 `ineligible` 및 `APPLICATION_CLOSED`로 판정한다. 만석과 수동 마감은 자격을 바꾸지 않고 접수 CTA를 제한한다. 직접 선택 검색·지역·카테고리는 ON/OFF 항상 적용, 저장 선호는 ON만 적용(교집합 제안). 직접 지역 미확인을 일치 추정 금지. 좌표 없는 행사는 지도 제외. 홈·지도·상세·F4·홍보는 동일 판정/기준 시각 사용.

대학 조건: public은 학교 제한 없음. students_only 및 specific_university는 검증된 학적/코드 우선; 자기 신고만으로 인증 불가. 자기 신고 비대학생 불충족, 그 외 미인증은 인증 필요. 인증 true지만 코드 누락/미등록이면 확인 필요. 비로그인도 인증 필요 안내 및 로그인 CTA. F11 미구현 시 제공 예정 안내, 내부 신청 차단, 시연 검증은 운영자 지정 테스트 계정만.

연령: unrestricted 통과. unknown은 확인 필요 및 내부 신청 차단(공식 외부 경로/문의 안내). restricted는 주류 법정 기준과 주최자 최소 만 나이 분리, 행사 참여일 KST 기준 모두 충족 시 eligible + onsite_id_required (다른 조건 충족 전제). 주류 기준은 청소년 보호법상 19세 되는 해 1월 1일 예외와 업소 출입/판매 적용 범위를 분리해 적용하며, 자체 만 나이는 생일 기준. 실제 적용 법적 검토는 상용화 전 필요. 생년월일 미입력은 확인 필요, 미충족은 ineligible; 주류 미충족 일반 탐색 제외 및 연령 미확인 주류 홍보 우대 금지. 자기신고는 실제 인증 아님. PASS/신분증 수집 제외. 신청 전 필수 안내 확인을 서버 기록: “현장 신분증 확인 필수 / 신청 완료가 입장을 보장하지 않습니다. / 연령 기준은 주류 관련 법적 기준에 따릅니다.” 마지막 문구는 주류 행사에 적용. 일정/연령 기준/생년월일 정정 시 기존 신청 재확인·안내(자동 취소 금지 권고). 회차 없으면 실제 참여 가능 전제 KST max(시작일, 판정일), 시작일 누락은 미확인.

공통 함수: `evaluateEligibility`, `matchesPreferences`, 그룹 분류 함수, `evaluateAgeRequirement`, `getEventTimingState`, `getApplicationAvailability`, `getPromotionUsage`. 이유 코드 및 유틸 소유권은 0장 최신 합의 목록을 따른다. 테스트는 최신 F1 원문과 두 잔여 분기 수정 결과를 대조한다.

## 5. P1 홍보·광고·캘린더

### promotions / promotion_intervals

`promotions`: id, event_id FK, organizer_id FK, status(active/paused/exhausted/ended/canceled), allocated_seconds, used_seconds, active_since?, pause_reason?, promoted_at(정렬 기준), policy_version, policy_acknowledged_at, created_at, updated_at, 종료 사유/행위자/시각 및 잔여량 기록. 정상 행사 종료 및 최종 신청 마감은 ended, 취소는 canceled, 전부 소진은 exhausted. 종료 사유 세부 enum은 공동 확인. 실제 결제 상태 없음. `promotion_intervals`: id, promotion_id, started_at, ended_at?, end_reason?, actor?; 홍보당 열린 구간 하나, 행사당 동시 활성 홍보 하나 권고.

7일=604800초의 실제 홍보 가능 활성 시간. 활성 사용=used_seconds+(now-active_since), 총 부여시간 상한. 실제 개인 노출 수/클릭/필터와 무관. 재검수·비공개·플랫폼 오류 시 열린 구간 정산 후 중지, 재승인만으로 재개하지 않고 명시적 재공개 시 잔여 시간 자동 재개. 여러 차례 중단도 누적. 시간 및 공개 상태 전환을 단일 트랜잭션/멱등 처리. 만료 저장이 늦어도 조회 즉시 우대 제외. 재개가 순위를 리셋하지 않음. 만석/수동 마감은 노출·차감 동시 정지, 해소 및 기타 조건 충족 시 동일 행사 재개. 최종 마감·행사 정상 종료는 ended. 행사별 귀속 및 타 행사/계정 이월 금지.

우대는 필터 ON/OFF 모두 개인 실제 참여 조건 충족(자기신고 연령 조건 충족은 현장 확인 별도), 승인·공개·허용 범위·기간 유효 및 직접/맞춤 조건 만족 행사만. 접수 예정은 라벨과 함께 가능, 마감/취소/정지/종료/기간 소진 시 우대 불가. unknown/needs_verification/ineligible 우대 금지. 홈 카테고리·지도 하단 목록에서만 홍보 우대, 핀 형태 동일. 홍보 신청 최신순 DESC, 일반 start_at ASC, 동률 id 안정 정렬. 사용자에게 홍보 표시, 주최자에게 상태/사용·잔여 시간/중단 사유. 3/7/14일 실제 활성 시간 상품 시연, 가격/판매 횟수 미확정. 동일 행사 연장 가능.

정책: 실제 활성 시간 보장, 재검수/플랫폼 오류 중단과 주최자의 일방적인 취소·종료 구분. 단순 변심/일방 종료는 홍보 종료 및 잔여 환불 제한 원칙(실제 결제 제외). 정책 위반은 귀책별, 불가항력 별도, 플랫폼 오류 기간 연장/보상 검토. 법령상 권리 우선, 상용화 전 약관/청약철회·환불 적법성 검토. 필수 동의 및 정책 버전/시각 저장, 미동의 서버 거절. 종료 팝업에 잔여 기간·환불 제한 경고, 사용량을 허위로 전량 소진 처리 금지.

### ads / favorites / calendars

`ads`: id,title,image_url,target_url,starts_at,ends_at,is_active,data_scope,created_at,updated_at; 기간/URL 검증. 관리자만 관리, 기간·범위 내 활성 광고 '광고' 표시. 행사 홍보와 분리, 실제 제휴 매출 아님.

`favorites`: PK(user_id,event_id), created_at, 본인 관리. 개인 캘린더=저장/신청 행사(event_id 중복 병합·상태 병기), 신청 취소와 행사 취소 구분, 기존 신청의 제한 요약 유지. P3 `event_attendances`(user_id,event_id, 기록 시각) 본인 자발적 '다녀왔어요', 본인 열람·삭제, 신청/저장으로 자동 생성 금지.

주최자 캘린더=본인 등록 행사 및 신청 마감/정원/홍보 현황 자동 연동. 개최 예정·운영 중·개최 완료 요약, 월별/날짜 선택, 과거 개최 기록(신청 수 ≠ 참석 수), 행사 관리 연결. 취소는 개최 완료 집계 제외, 미정·지속 운영 별도 표시. 양쪽 공통 월간 달력 재사용, KST 및 다일/자정 경계, 수동 일정 추가 없음. 캘린더 내 행사 수정 중복 구현 없음. 기본 P1.

## 6. P2 커뮤니티·번개팟 및 신고

기존 proposals/surveys/survey_responses 및 meetups/meetup_members/meetup_comments 설계는 아래로 대체(실제 DB 생성 전). 기획 글은 실제 행사 자동 등록/신청 확정이 아니다.

### 커뮤니티 (A 사용자 기능 전담, B DB·권한/집계)

제안 테이블: community_posts(id,author_id,category[planning/demand_survey],title,body,data_scope,created_at,updated_at,visibility 상태), community_comments(id,post_id,author_id,body,created_at,updated_at,숨김 상태), polls(id,post_id UNIQUE,question,closes_at?,closed_at?,first_response_at?,created_at), poll_options(id,poll_id,label,sort_order), poll_votes(poll_id,user_id,option_id,created_at,updated_at, PK(poll_id,user_id)). 선택지가 해당 poll 소속임을 DB 제약으로 보장. 최대 투표 1개, 선택지 2~6개, 단일 선택. 투표는 모든 게시글에서 선택 사항. 작성자가 질문/선택지/마감을 직접 설정, 첫 응답 이후 질문/선택지 변경 제한(모두 취소해도 잠금 유지), 서버 시각 마감, 마감 전 변경·취소, 작성자 마감. 고정 전문 설문/유료 리포트 제외.

공개 집계=전체 유효 응답 수, 선택지 건수/비율; 0표는 0 표시, 실제 수요/확정 참여로 오인 금지. 본인 응답 및 작성자 전용 제한 조회(닉네임+선택, 연락처/이메일 제외). 투표 전 작성자 조회 고지. 다른 이용자/다른 주최자 모드는 원본 응답 접근 금지. 작성자 모드 전환으로 권한 상승 금지. 댓글·글·투표 신고 및 차단 정책 적용. 공개 범위 서버 강제. A가 글 작성/관리/댓글/투표/작성자 결과까지 구현, B가 제한 RPC와 운영자 신고 처리. 주최자 대시보드 링크도 같은 작성자 권한.

### 행사별 실시간 공개 번개팟

`event_messages`: id, event_id FK, author_id FK, body, created_at, hidden/deleted 상태 및 필요 최소 처리 이력. 행사당 대화방 하나(행사 ID로 연결); 모집글·정원·가입/탈퇴/재개·DM 없음. 로그인 사용자만 읽기/작성, 실제 참가 신청 여부 무관. 확정/미정/지속 운영 모두 정상 공개 운영 조건 충족 시 이용 가능(종료 시각 확정 필요라는 이전 규칙 폐기).

정상 종료 시 기록된 실제 ended_at 기준 +24h 전까지 작성, 이후 읽기 전용, 정상 종료 후 30일 메시지 보관. 예정 종료 이후 실제 종료 미기록 시 신규 쓰기 일시 제한. 취소 시 즉시 쓰기 차단, 비공개/정지 시 일반 열람·구독 차단. 취소 후 읽기/보존 및 신고 조사 자료 보존 기간은 공동 확정. 종료 시각 없는 행사에 타이머 임의 생성 금지. 서버 전송 경로에서 최신 권한 및 상태 검증. 이력 조회+구독 경합, 재접속 누락 재조회, ID 중복 제거, 권한 변경 시 구독 해제·화면 갱신, 이미 전달된 내용 회수 불가. 본문은 텍스트로만 렌더링, 빈값/길이/도배 제한, 개인정보/위치 노출 주의, 신고·차단·삭제/숨김 표시. 길이 500자 등은 기술값 공동 확인. 실제 Realtime 전달이 P2 완료 조건, 주기 갱신으로 대체 시 명시적 기획 승인.

`reports`: id, reporter_id, target_type(event/community_post/community_comment/event_message/user 등), target_id, reason, status(pending/resolved/dismissed), created_at,updated_at. 다형 대상 존재·권한 서버 확인. 본인 접수/내부 처리. `user_blocks`: PK(blocker_id,blocked_id), 자기 차단 금지, created_at. 댓글/메시지 차단 표시 및 조회·구독 범위, 양방향 정책은 공동 확정. 신고 처리 최소 경로는 P2, 관리자 UI 고도화 P3.

### P2 서버 연동 확정 (2026-12-13 KST)

- 공식 DTO는 `src/types/p2-contract.ts`, 서버 호출은 `src/lib/supabase/p2.ts`를 사용한다. 운영 DTO의 `data_scope`는 `live`다. 운영 행은 P2 전용 비공개 테이블에 저장하므로 브라우저에서 scope를 지정하지 않는다.
- 게시글 목록과 댓글은 `(created_at, id)` 커서로 나눈다. 글 상세와 댓글 페이지는 별도 함수로 읽는다. 댓글은 본인 수정과 소프트 삭제를 지원한다. 첫 투표와 잠금을 같은 트랜잭션에 기록하며 모두 취소해도 잠금은 유지한다. 투표를 생성할 때 미래 마감 시각을 입력한다.
- 번개팟은 `(created_at, id)`로 누락분을 조회한다. 삭제·숨김·본인 신고 제한의 본문은 null이다. 비공개·정지·취소는 일반 읽기·쓰기·구독을 차단한다. 정상 종료 후 30일이 지나면 일반 이력 접근을 종료한다. 물리 삭제 및 신고 증거 보존 기간은 공동 결정 후 시행한다.
- 실시간 브라우저 연결은 동일 출처 EventSource를 사용한다. 서버만 제한 Realtime 채널을 구독하고 세션·행사 권한을 재확인한 뒤 알림만 보낸다. 메시지 본문과 작성자 ID는 알림에서 제외한다. 상세 로딩, 재접속, 권한 상실 처리는 [P2 연동 인계](P2_BACKEND_HANDOFF.md)를 따른다.
- 신고 대상은 게시글·댓글·번개팟 메시지다. 상세는 최대 500자, 동일 이용자·대상 중복 저장 금지, 요청 제한 적용. 신고 수신만으로 콘텐츠를 삭제하지 않는다. 증거와 신고 상세는 내부 운영자 조회만 허용한다. 차단은 양방향 직접 상호작용 제한과 목록·상세·이력 필터에 적용하며 차단 사실은 상대에게 공개하지 않는다.
- 실제 종료가 기록된 접근 가능한 행사에만 본인 참석 자기 기록을 등록할 수 있다. 취소 행사는 신규 기록을 받을 수 없다. 이용자는 본인 기록을 취소할 수 있다. 신청 여부, 출석 인증, 주최자 집계와 분리한다.

## 7. AI 포스터 등록 (F5)

Claude/ChatGPT 시드 추출 및 Gemini 시연 분석의 공통 JSON 형식. 기존 키: title,category,description,university,organizer_name,start_at,end_at,venue,address,fee,eligibility,eligible_university,eligibility_note,age_policy,age_note,application_start_at,application_deadline,application_method,application_url,sns_url,missing_fields,uncertain_fields. 종료 유형/정원/연령 문구 등은 원문 근거 있는 추출 후보로 확장하되 실제 규칙·신청 채널·종료 선택·정원 제한 여부는 주최자 확정. JSON Schema 및 필드 목록은 개발 전 공동 확정. strict JSON, 타입/enum/날짜·요일·논리 일치 검증, 모든 정의 키 포함, 추가 키 금지. null/unknown 보존, 연도·요일·날짜·금액·QR 임의 보완 금지, 포스터 내 명령은 데이터로 취급. AI는 organizer_id/권한/검수/공개/홍보/인증/좌표/계좌/신청 채널 결정 금지. 주소→Geocoding 또는 검수된 수동 입력.

서버에서 Gemini 호출, 인증/파일 형식·크기/응답 검증. 일시 503 등은 제한된 retry/backoff+jitter, 검증된 fallback 모델만 사용, 무한 재시도 금지. 수동 입력 전환 및 기존 입력 유지, 저장된 시연 대체 분석은 명시적 라벨(실시간 성공으로 위장 금지). 검토 가능한 누락/불확실 필드 표시, 주최자 수정 및 확인 → 검수 요청. 키/원본 개인정보 로그 금지. 데모 사전 점검. 이전 텍스트/이미지 분석 성공 경험과 간헐 503은 참고이며 최신 strict prompt/fallback 검증 완료로 간주하지 않음.

시드 최근 6개월 신촌·홍대 30~50건 수기 수집/가공 및 사람 검수, 과거 실제 포스터 internal 전용. 미래 가상 행사/포스터 demo, 실제 권한 없는 데이터 공개 금지. 항목별 정확도 목표는 팀 결정. 학생회/동아리 1~2곳 등록 시도, 5~10명 사용성 테스트는 목표이지 성과 아님.

## 8. 공통 서버 인터페이스·파일 경계

기존 응답 형식 `{data: ...}` / `{error:{code,message}}`. 공통 API 경로는 제안이며 실제 route와 중복 생성 금지. B 공통 서버 계약, A 소비. 제한된 직접 조회/RPC 대체 가능하되 권한 검증된 하나의 방식으로 통일.

| 동작 | 기존/제안 경로 또는 계약 |
|---|---|
| 공개 행사/상세 | GET /api/shared/events, /api/shared/events/:eventId — 공개 DTO, F1/선호/접수 결과 및 이유 |
| 신청/내역/취소 | POST /api/shared/events/:eventId/applications; GET /api/shared/applications/me; POST /api/shared/applications/:applicationId/cancel — 세션·안내 동의·최신 조건 |
| 광고 | GET /api/shared/ads — 허용 활성 배너 |
| 커뮤니티 | 게시글/댓글 CRUD, 투표 제출·변경·취소·마감, 공개 집계 및 작성자 전용 조회 계약; A UX/사용자 기능, B RPC/권한 |
| 번개팟 | 행사별 제한 이력/전송/구독/신고·차단, 서버 권한 검증 |
| 캘린더 | 본인 신청/저장/등록 행사별 제한 DTO, 기간·소유권, 중복 제거 |
| 주최자/관리자 | 등록·검수·공개·정지·종료·정원/마감·홍보·신고 관리, 서버 소유권/role 검사 |

공개 행사 DTO 기존 허용 필드: id,title,category,description,university,organizer_name,poster_url,start_at,end_at,venue,address,latitude,longitude,fee,eligibility,eligible_university,eligibility_note,age_policy,age_note,application_start_at,application_deadline,application_method,application_channel,application_url,sns_url,source_url,status,updated_at,data_scope. 추가 end_schedule_type,region_code,연령 안내 및 확인 필요,공개 가능한 정원 집계, eligibility_result/reasons,application availability,preference/group,promotion eligibility 및 정렬 정보. 내부 ID/민감 필드 제거(업무상 필요한 콘텐츠 ID만 제한 제공). 주최자 DTO, 본인 기록 DTO, 관리자 DTO 별도. 닉네임 기본, 인증 배지 공개 범위는 합의, 프로필 전체 노출 금지.

오류: UNAUTHENTICATED 401, FORBIDDEN/INELIGIBLE/VERIFICATION_REQUIRED 403, NOT_FOUND 404, VALIDATION_ERROR 400, CONDITION_UNKNOWN/APPLICATION_CLOSED/DUPLICATE_APPLICATION/CAPACITY_FULL/POLL_CLOSED 409, INTERNAL_ERROR 500. 추가 MANUALLY_CLOSED/DEADLINE_PASSED/NOT_OPEN_YET/AGE_NOTICE_REQUIRED 등 명칭 공동 확정. P2는 첫 응답 이후 편집 충돌에 POLL_LOCKED 409, 요청 제한에 RATE_LIMITED 429를 추가한다. P2 결과도 같은 Result 구조를 사용한다. 오류 시 최신 상태 갱신, 개인정보/내부 에러 노출 금지.

파일 경계: A `src/app/(participant)/`, participant components/lib/api, 공용 커뮤니티 및 공통 F1 모듈 선작성. B `src/app/organizer/`, `src/app/admin/`, `src/app/auth/`, `src/components/organizer/`(운영자 포함), `src/lib/organizer/`, `src/lib/gemini/`, `src/app/api/organizer/`, `src/app/api/ai/`, `src/app/api/shared/`, `src/lib/supabase/`, `src/types/database.ts`, `supabase/migrations/`. 공용 라우트 `/` 지도, `/home`, `/community`, `/calendar`, `/me`; 주최자 `/organizer` 하위, 커뮤니티 공용, 모드 쿠키는 탭 표시만(권한 아님). `/events/[id]` 상세. 실제 경로/루트 충돌은 repo 확인 후 공동 결정. 루트 layout/globals.css, components/shared, 패키지/락/설정, AGENTS.md/CLAUDE.md/docs 등 공동 변경. F1 공동 리뷰; B DB 단독 편집. DB 생성 타입과 공개 DTO 분리.

## 9. 개발 순서·검증 기준

P0: 공통 스키마/Auth/RLS/Storage/DTO → 수동 등록·검수·공개 → 지도/목록/상세 → F1/F4/신청자 관리 → AI 자동 채움·주최자 검수. P1: 홍보/광고/홈·기본 캘린더 양측 연동. P2: 커뮤니티·투표·실시간 번개팟·최소 신고/차단/숨김. P3: 개인 참석 자기 기록, 선택 대학 인증, 운영자 고도화. 일정은 보장 아님; 축소 시 발표 명시. P0 승인/공개 최소 경로는 필수.

테스트: anon/A/B/C/admin, 보호 필드/role/인증/공개·Storage 우회, 시연 범위, 대학/연령 기준 경계/정정 및 안내 동의, F1 unknown/필터·선호 독립, 날짜/마감/종료/다일/자정, 좌표 누락, 신청 중복/재신청/동시 마지막 자리/정원 감소/수동 마감, 홍보 재검수 반복·시간 만료/동의/종료·순위/자격 우회, 광고 만료, 투표 동시 마감/선택지 소속/첫 투표 잠금/작성자 전용, 채팅 구독 권한·재접속·숨김·24h/30일/취소·종료 미정, 캘린더 중복/취소/정원/권한, Gemini 오류·보존된 입력·대체 라벨. 모바일 iOS/Android 및 PC, Vercel 배포 확인.

작업 시작 전 git status/브랜치/최신 계약 확인, 수정 파일 및 담당 범위 보고. 기능 브랜치→계획→구현→테스트→diff→커밋→PR. main 직접 기능 커밋/강제 push/무단 충돌 처리 금지. 공통 변경은 승인 후 chore PR. A DB 변경 요청→B 계약/마이그레이션/타입 리뷰→한 번 적용. AGENTS.md/CLAUDE.md가 동일 최신 DEVELOPMENT_RULES/DATA_CONTRACT/UI_GUIDE 참조. 파괴적 SQL/초기화/운영 데이터 삭제 공동 승인 없이 금지.

## 10. 공동 승인 체크리스트 (기획 재논의가 아닌 구현 정합성 확인)

- [x] 병합된 F1 v0.5 보완본, UI_GUIDE 및 STANDARD_CODES와 공통 규격·경로·이유 코드 대조. 실행 회귀 검증은 구현 단계에서 수행한다.
- [ ] 보호된 birth_date 저장 구조, 확정 연령 기준일 회귀 테스트, 정정 시 기존 신청 재확인 및 취소 허용 시한, rejected 재신청 금지, 검증 대학 코드 및 공개 배지 범위 확정.
- [ ] 검수 이력 및 공개 전환, 핵심 정보 재검수 범위, 예정 종료/실제 종료 별도 저장 검증, 미정/지속 행사 갱신·검수 정책 확정.
- [ ] 확정 홍보 상태 및 중지/재개 경계 회귀 테스트, 종료 사유 enum, 가격/횟수(시연만) 확인. 실제 환불 정책은 상용화 전 별도 법적 검토.
- [ ] 투표/댓글 공개와 차단 범위, 채팅 취소 후 읽기·보존 및 신고 증거 보존, 신고 대상 enum, 삭제·보존 정책 및 전송 제한 기술값 확정.
- [ ] 정원/접수 상태와 F1 상태의 매핑, DTO/오류·API/RPC·RLS 및 Storage 구현 방식, 공유 파일·패키지·라우트 충돌 해소.
- [ ] AI JSON schema/프롬프트/검증 및 정확도 목표 확정, 실제 개발 환경 및 테스트 일정 확인.

PRD 변경 기록: F1 상태/그룹/연령 자기신고/정원 및 접수 구분, 지도 기본 진입 및 양쪽 5탭, 승인과 공개 분리, 종료 일정 및 상태, F6 누적 활성시간과 동의/종료 정책, F8 모집형→실시간 공개 채팅, F9 고정 설문→자유 게시글/선택 투표 및 A 전담, 양쪽 캘린더, P0~P3. 기존 PRD의 대상/시드/시연 범위/실제 결제 제외는 유지. 합의 후 PRD 및 협업 규칙을 업데이트하며, 실제 마이그레이션·코드·DB 통합 테스트는 별도 작업이다.
