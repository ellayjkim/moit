# G1 구현·검증 초안

기준은 문서 PR #22의 DATA_CONTRACT v1.0과 상세 개발 명세서 v1.1 §4다. 이 작업은 로컬 리뷰용이다. SQL은 공유 Supabase에 적용하지 않았다. 원격에 이미 존재하는 테이블과 migration 이력은 별도 승인된 절차에서 확인한다.

## 데이터 의존 관계와 표준 코드

1. `universities`·`regions` → `profiles`. `profiles.id`는 `auth.users.id`다.
2. `profiles` → 비공개 생년월일·정정 이력 및 `events`. 이벤트는 표준 대학·지역 코드를 참조한다.
3. `events` → 검수·공개 이력, `applications`, `event_payment_details`, `favorites`. 계정 삭제나 행사 삭제가 신청 이력을 연쇄 삭제하지 않도록 참조 정책을 별도 확인한다.
4. 홍보·광고는 P1, 커뮤니티·`event_messages`·신고·차단은 P2 migration에서 작성한다. 구 모집·설문 테이블은 생성하지 않는다.

카탈로그 표현은 안정 코드 PK와 캠퍼스 상위 대학 FK를 사용한다. `other`는 자기 신고 UI 선택지이며 정규 코드로 저장하거나 비교하지 않는다. 대학 전체는 검증된 상위 대학을, 캠퍼스 한정은 검증 캠퍼스를 비교한다. 대학만 확인되면 캠퍼스 조건 결과는 `UNIVERSITY_UNCONFIRMED`다. 순수 F1 입력 어댑터는 수정된 #7 시그니처와 공동 대조한다. 초기 대학·캠퍼스 관계와 생활권 9개를 시드에 포함한다. 나머지 대학과 행정표준 법정동 매핑은 실제 목록 검증 후 추가한다. 지역 그룹은 표시용이며 저장 선호 배열은 활성 세부 코드만 서버에서 검증한다. 모호한 법정동과 학교 별칭은 자동 확정하지 않는다.

## Auth와 생년월일

상세 명세 §4.4의 GitHub OAuth를 유지한다. Codex가 소유한 `/auth`에서 인증 요청, 허용된 origin/redirect의 PKCE 콜백과 코드 교환, 세션 종료를 처리한다. Next.js 세션 갱신 진입점은 공통 리뷰 후 연결한다. 서버의 각 보호 동작은 검증된 Supabase 세션에서 사용자 ID를 얻으며 모드·시연 쿠키, 요청 본문의 ID나 role을 권한 근거로 쓰지 않는다. 실제 Supabase provider 활성화·callback 등록은 아직 확인하지 않았다.

최초 OAuth 후 `nickname`과 `birth_date`로 프로필을 완성한다. 유효한 달력 날짜인지, KST 기준 미래가 아닌지 검사하고 프로필과 보호 데이터를 한 트랜잭션에서 저장한다. 완성 전에는 보호된 쓰기를 막는다. 이메일은 Auth에만 둔다. 생년월일 정정은 `GET/PATCH /api/shared/profile/me/birth-date`의 본인 전용 경로로 분리한다. 원본 이력을 복제하지 않고 변경 시각을 기록하며 기존 영향 신청은 재확인 대상으로 처리할 수 있게 한다. 보호 조회와 입력 응답은 공유 캐시에서 제외한다. 자체 입력과 대학 인증 값은 별개이며 F11 미구현 상태에서는 시연 쿠키가 인증값을 생성하지 않는다.

## 공개 조회, F4, 채팅

- `GET /api/shared/events`: 카테고리·지역·검색과 `date_from`/`date_to`(KST 날짜) 및 지도 `bounds`를 받는다. 날짜 구간은 마지막 날 다음 자정 미만이다. 좌표 쌍이 없는 행사는 지도 뷰포트에서 제외하며 홈에서는 별도 표시한다. 미정/지속 이벤트의 겹침은 F1 규칙으로 판단한다. 정확한 현재 위치는 저장·기록하지 않는다. 서버가 직접 선택 조건과 허용 scope를 적용한다.
- `GET /api/shared/events/:id`: 승인·공개·허용 범위와 현재 탐색 조건을 적용한다. 홈/지도/상세는 서버 판정 결과·이유·접수 상태·현장 확인 필요를 함께 받는다. 생년월일, 내부 저장 경로, 검수 메모와 내부 데이터는 공개 DTO에서 제외한다. 비공개·취소 행사에 대한 본인 신청 기록은 공개 상세와 별도 제한 DTO를 쓴다.
- 등록은 초안 → 검수 요청 → 운영자 승인 → 주최자 명시 공개다. 주요 수정 시 공개 중단·재검수·이력을 한 트랜잭션에 기록한다. 취소와 실제 정상 종료를 분리하고 정상 종료 시 `ended_at`을 함께 기록한다. 검수 메모는 소유자/운영자 DTO에서만 조회한다. 스토리지 원본과 승인 파생 이미지를 각각 비공개 버킷으로 관리하고, 후자는 공개·범위 확인 후 짧은 서명 URL을 반환한다. 경로 소유권·형식·크기를 검사하고 캐시는 철회 정책을 고려한다.
- `POST /api/shared/events/:id/applications`: 입력은 현장 확인 안내 동의 여부뿐이다. 서버는 같은 트랜잭션에서 회원 프로필과 행사 행을 일정한 순서로 잠그고 최신 자격·공개·내부 신청·기간·정원·중복을 검증한다. DB 시계로 마감 경계를 다시 검사한다. 수정된 #7 순수 함수를 보호된 서버 데이터로 호출한다. 트랜잭션 경계를 공유할 수 없는 RPC 방식이라면 서버가 계산한 판정에서 사용한 행사·프로필 버전을 쓰기 함수가 잠금 아래 재비교한다. 그 방법이 검증되기 전에는 쓰기 엔드포인트를 열지 않는다.
- 정원은 `submitted + accepted`만 점유한다. 신청·취소·반려·재신청·정원 변경·조기 마감은 동일 행사 행 잠금을 사용한다. 신청자-행사 유일성을 유지하고, 재신청 시 동의는 현재 조건으로 재검증한다. `advance + none`은 차단한다. 승인된 본인 신청과 행사 소유자의 입금 안내 조회는 제한 경로로 분리하며 비공개·정지·재검수·취소 시 이용자에게 숨긴다.
- 응답은 `{data}` 또는 `{error:{code,message}}`다. 세션 없음 401, 권한·자격·인증 필요 403, 비공개 대상을 포함한 부재 404, 입력 형식 400, 최신 상태 충돌 409다. `CAPACITY_FULL`, `DUPLICATE_APPLICATION`, `CONDITION_UNKNOWN`, `MANUALLY_CLOSED`, `DEADLINE_PASSED`, `NOT_OPEN_YET`, `AGE_NOTICE_REQUIRED`를 구분한다. 후자의 일부 이름은 공동 타입 리뷰에서 고정한다. 시연 데이터와 실제 데이터는 서버 모드·읽기·쓰기·캐시 모두에서 분리한다.
- P2 방 권한은 일반 행사 기록과 별도다. 읽기·쓰기·실시간 구독에 로그인, 공개 범위와 차단·숨김 정책을 적용한다. 예정 종료를 지났고 `ended_at`이 없으면 쓰기 제한, 정상 종료 기록 후 +24h에 읽기 전용, +30일 보존 종료다. 취소 즉시 쓰기 차단, 비공개/정지는 일반 열람과 구독을 차단한다. 취소 이후 읽기와 신고 증거 보존 세부는 계약의 미결 항목을 따른다.

## 권한 기본값과 검증

현재 초안은 모든 기본 테이블에 RLS를 켜고 anon/authenticated 직접 권한을 철회한다. 공유 서버 DTO 조회와 검증된 DB 쓰기 경로를 열기 전까지 기본 거부다. 후속 G1 migration은 보호 프로필 완성·정정, 행사 초안·검수·공개·종료, 신청 저장 및 관리, 관심 행사·내역·입금 조회와 원본 포스터 소유자 업로드 정책을 단계적으로 추가한다. 각 definer 함수는 고정 search_path 및 실행 역할을 지정한다. 공개 파생 이미지 서명 발급과 F1 연계 HTTP 신청 제출은 후속 작업이다. 서비스 역할을 브라우저에 주지 않는다.

| 주체/시나리오 | 로컬 예상 결과 |
|---|---|
| anon | 공개 승인·발행·허용 scope DTO만 접근, 내부/검수/생년월일/원본 포스터 직접 접근 차단 |
| 참가자 A | 자신의 프로필 정정·신청·관심만 접근, 다른 사용자 ID나 시연 쿠키로 권한 변화 없음 |
| 주최자 B · 다른 주최자 C | 본인 행사만 관리, 자기 행사 신청 금지, 다른 주최자의 신청자·검수 메모·포스터 차단 |
| 관리자 | 승인/반려·정지 및 검수 이력 처리, 생년월일 원문을 일반 관리 응답에 포함하지 않음 |
| 경계·동시성 | 서로 다른 계정이 마지막 1자리를 동시에 신청해 성공 1건·만석 1건. 중복 요청, 마감/비공개 경합, 정원 감소·반려·취소·재신청 경합을 검증 |
| 입금/종료/Storage | accepted 본인만 이용자 조회. 비공개 전환·취소 시 차단. 원본의 공개 URL과 ID 추측 차단, 승인 파생본의 서명 만료 확인 |
| 통합 도메인 | 날짜 전용 마감·KST 자정·지도 좌표 누락·캠퍼스 불일치와 미확인, 조건부 연령 안내·정정, 시연 범위 및 채팅의 예정/실제 종료 경계 |

로컬 Supabase의 실제 익명·인증 역할로 테스트한다. 관리자 SQL Editor의 SELECT는 성공 기준에 넣지 않는다. 격리 PostgreSQL 검증은 Supabase SQL 경계의 최소 Auth/Storage 스키마를 구성하여 역할과 SQL 동작을 실행한다. 전체 Supabase 서비스, GitHub 실제 콜백, Storage HTTP 및 생성 DB 타입 확인은 이 검증과 구분한다.


## 이번 로컬 구현에서 연결할 함수

- Codex 서버 모듈은 `src/lib/supabase/g1.ts`에 있다. 조회와 쓰기는 `Result<T>`로 반환하고, 허용하지 않은 PostgreSQL 오류 정보는 HTTP 응답에 포함하지 않는다.
- 운영 세션 및 프로필: `getSession()`, `getMyProfile()`, `completeProfile(nickname,birthDate)`, `updateMyProfile(patch)`, `getMyBirthDate()`, `correctMyBirthDate(date)`. HTTP는 `/api/shared/session`, `/api/shared/profile/me`, 하위 `complete`·`birth-date`를 사용한다. OAuth 시작·콜백·로그아웃은 `/auth/github`, `/auth/callback`, `/auth/logout`이다.
- 검토 중인 후보 조회: `listEventCandidates(query)`, `getEventCandidate(id)`, `getCatalog()`. 공개 기본 조건을 적용하고 주류 제한은 수정된 F1 연결 전 후보에서도 보수적으로 숨긴다. 운영 최종 DTO가 필요한 `/api/shared/events` 및 F4 신청 제출 경로는 연결하지 않았다. 검토 가능한 후보 경로는 `GET /api/shared/events/candidates`와 `GET /api/shared/events/:id/candidate`다.
- 저장·기록: `listFavorites()`, `setFavorite(eventId,saved)`, `listMyApplications()`, `manageApplication(id,'cancel')`, `getPaymentDetails(eventId)`, `getChatAccess(eventId)`. 현재 즐겨찾기 및 본인 신청 목록은 배열 응답이다. 페이징 계약은 후속 구현에서 맞춘다.
- 주최자·운영자: `saveEventDraft(eventId,patch)`, `transitionEvent(eventId,action,reason?)`, `listOrganizerApplicants(eventId)`, `manageApplication(id,'accept'|'reject')`, `setApplicationClosure(eventId,closed)`를 서버 함수로 제공한다. 승인 이미지 생성·서명, 채팅 메시지·구독, 승인된 입금 안내의 주최자 등록 UI는 이 범위에서 연결하지 않았다.

앱 origin은 `MOIT_AUTH_ORIGIN`으로 지정한다. 전체 로컬 Supabase 환경에서는 이에 맞는 `/auth/callback`을 Supabase 허용 리다이렉트에 등록하고 GitHub OAuth App의 콜백은 Supabase Auth 콜백으로 등록한다. 비밀은 저장소 밖의 로컬 환경에서만 설정한다. 운영 Auth 쿠키 이름은 `moit-auth-session`이며 시연·화면 모드 쿠키는 Supabase 어댑터가 읽지 않는다.

### 전체 로컬 스택과 주최자 기능

- `supabase/config.jsonc`의 로컬 프로젝트는 `moit-g1-prep`다. 공유 프로젝트에 link하지 않는다. 시작 전 `supabase/.temp/project-ref`가 없는지, API/DB가 `127.0.0.1:54321/54322`인지 확인한다. SQL 변경은 `supabase migration up --local`, 공개 타입은 `supabase gen types typescript --local`을 사용한다.
- `supabase/tests/g1-local.mjs`의 격리 PostgreSQL 테스트를 유지한다. 전체 스택 검증은 프로덕션 빌드 후 `MOIT_SUPABASE_CLI`에 로컬 CLI 경로를 지정하여 `node supabase/tests/g1-supabase.mjs`로 실행한다. 이 실행기의 계정·이미지·토큰은 로컬 테스트 전용이며 출력하지 않는다.
- `/organizer`, `/organizer/events`, `/organizer/events/new`, `/organizer/events/:id`, `/admin/reviews`는 실 DB 조회와 서버 동작을 호출한다. 기존 원본 업로드·연결은 `POST /api/organizer/events/:id/poster`, 승인·반려는 `POST /api/admin/events/:id/review`다. 승인은 포스터가 있을 경우 메타데이터를 제거한 WebP 파생본을 만들며, 공개 전에는 후보에서 조회되지 않는다. 서명 URL은 공개 상태를 재검사하고 60초만 유효하다. 이미 발급한 URL은 만료까지 사용될 수 있다. 승인된 원본 교체 흐름은 후속이다.
- `POST /api/ai/poster`는 서버의 `GEMINI_API_KEY`·`GEMINI_MODEL`과 인증된 완성 프로필을 요구한다. 입력 검증, 20초 요청 간격, 스키마 재검증, 실패 시 수동 편집 유지가 적용된다. 실제 Gemini 요청은 승인된 설정으로 별도로 검증한다.
- 본인 프로필·생년월일·즐겨찾기·신청 내역은 실제 Supabase JWT 경로를 사용한다. 신청 제출 HTTP는 열지 않는다. DB의 저장 단계 RPC는 `service_role`만 실행할 수 있다. 날짜/지도의 실제 조회는 후보 API이며 F1 최종 공개 DTO가 아니다.

## 2026-12-04 로컬 브라우저 검증 (KST)

- 실제 GitHub OAuth로 최초 프로필을 완성하고 기존 주최자 계정으로 대시보드에 접속했다.
- 가상 행사 MOIT WINTER LIVE를 수동 초안으로 저장했다. 출처 설명을 입력한 뒤 02:45:28에 검수를 요청했다.
- 별도 Chrome 세션의 로컬 관리자 테스트 계정으로 03:46:59에 승인했다. 기존 주최자 세션에서 승인·공개 대기를 확인하고 03:47:26에 명시적으로 공개했다. 사용자가 브라우저에서 검수 대기 목록에서 제거된 것을 확인했다.
- 로컬 DB에서 행사 상태 active, 검수 approved, 공개 시각 및 상태 이력을 읽기 전용으로 확인했다. 대시보드와 같은 집계 조건으로 재계산한 결과는 진행 1, 검수 대기 0, 참가 신청 0이다.
- 행사 등록·상세·검수 화면의 인증 조회는 요청 시점에 실행한다. 등록 폼은 분석 실패 시 기존 내용을 유지하고 재시도와 직접 입력을 제공한다. Gemini 모델 조회는 성공했지만 실시간 생성이 503을 반환해 모델 전환과 자동 입력 실호출 검증은 보류했다.
- 독립된 로컬 통합 테스트 8개가 통과했다. 실제 브라우저 검증과 별도로 기록한다.
