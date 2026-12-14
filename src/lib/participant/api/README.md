# 운영 API 연동 어댑터 (participant)

기준: Codex `PARTICIPANT_API_CONTRACT`와 2026-12-07 회신(원격 `feature/organizer-integration-pr-prep` 9568b0f). 화면 코드는 `events/source.ts`만 부르고, 운영·시연 전환은 그 안에서 한다.

| 파일 | 내용 |
|---|---|
| `contract.ts` | 계약 타입 — Codex 공식 타입(`@/types/g1-contract`, `@/lib/organizer/ads`) 재수출 |
| `codes.ts` | 카테고리 `day_hof/pub ↔ one_day_pub/university_pub`, 지역 코드, 안전한 링크 |
| `live-mode.ts`, `live.ts` | 운영 데이터 스위치, 운영 조회(서버 전용) |
| `p2-contract.ts` | P2 공식 타입(`@/types/p2-contract`) 재수출 |
| `live-p2.ts` | P2 운영 조회(서버 전용): 커뮤니티 목록·상세·댓글, 번개팟 스냅샷, 차단 목록, 신고 대상 확인 |
| `p2-map.ts` | P2 응답(요청안 형식) → 지금 화면 모델 변환. 운영 '내 것'은 `LIVE_ME`, 집계는 서버 값과 같게 맞춤 |
| `map.ts` | `PublicEvent`(최종 DTO)·`EventCandidate → ParticipantEvent`, `AdSummary[] → BrandAd[]`, `MyProfile → Viewer`, 선호 양방향, 신청·관심, 신고 본문, 오류 코드 문구 |

## 데이터 스위치 (`live-mode.ts`)

- `isLiveData()` = 시연 모드 꺼짐 + `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY` 있음 → 운영 데이터(`live.ts`).
- 시연 모드(Preview·로컬)는 지금처럼 시연 데이터·시연용 이용자. Supabase 미설정이면 시연 행사만 보이고 비로그인(기존 동작).
- 운영 조회는 서버 함수 직접 호출(HTTP 아님): `@/lib/supabase/f1-server`, `@/lib/supabase/g1`, `@/lib/organizer/ads`. 서버 컴포넌트는 읽기 모드(`writeCookies=false`), 쓰기는 Server Action에서 `true`.

## 연결 상태 (2026-12-13, Codex 원격 9568b0f + P2 9fc10a3·2688e5b 기준)

| 화면 데이터 | 시연 | 운영 (`isLiveData`) |
|---|---|---|
| 지도·홈·목록 행사 | mock + 시트 | `listPublicEvents`(`next_cursor` 끝까지) → `eventFromPublic` ✅ |
| 행사 상세 | mock + 시트 | `getPublicEvent` → `eventFromPublic` ✅ |
| 홈 광고 | 시연 광고 | `listActiveAds` → `adsFromApi` (서명 URL 저장·캐시 금지) ✅ |
| 이용자·판정 정보 | 시연용 이용자 쿠키 | `getSession`(가입 완료만) + `getMyProfile` + `getMyBirthDate` → `viewerFromProfile` ✅ |
| 맞춤 조건 | 쿠키 | `updateMyProfile(preferencesToApi(..))` ✅ |
| 프로필 편집 | 쿠키 | `updateMyProfile`(닉네임·학교·학적) + `correctMyBirthDate` ✅ |
| 내 신청·취소 | 쿠키, 행사 ID | `listMyApplications` / `manageApplication(신청ID,"cancel")` ✅ |
| 신청 제출(F4) | 쿠키 | `submitApplication(행사ID, 연령안내확인)` → 성공 `?applied=1`, 실패 `?apply_error=<코드>` 안내 ✅ (Codex 격리 환경 신청·권한·동시성 테스트 통과, 공유 테스트 행사로 화면 확인 대기) |
| 관심 저장 | 쿠키 | `listFavorites` / `setFavorite` ✅ |
| 로그인 버튼 | 비활성 | `/auth/login?next=<돌아올 경로>` ✅ |
| 커뮤니티 글·투표·댓글 | 쿠키 | `@/lib/supabase/p2` 목록·상세·댓글(커서 끝까지) → `p2-map` ✅ |
| 번개팟 | 쿠키, 10초 새로고침 | `listEventMessages` 최신 30개 + `subscribeEventMessages` 알림 시 다시 읽기 ✅ |
| 신고·차단·차단 목록 | 쿠키 | `report`·`blockAuthorOf`·`listMyBlocks`·`unblock` ✅ |
| 다녀왔어요 | 쿠키 | `listMyAttendances`·`setAttendance` ✅ — 종료 뒤 공개 조회에서 빠진 신청·관심 저장 행사도 요약(기록 전용)으로 캘린더에 남겨 기록할 수 있다 |
| 마이 > 참여한 투표 | 쿠키 | `listMyCommunityActivity().voted_posts`, 선택지 이름은 글 상세에서 찾음 ✅ |

## 서버 F1 판정

- 화면은 모두 `judgeEvent`(`events/judge.ts`)로 판정을 읽는다. 최종 DTO의 `eligibility_result`·`eligibility_reasons`·`application`·`age_check`가 `server_judgement`로 실려 오면 그것을 쓰고, 없으면(시연·내부 데이터) 같은 F1 모듈로 계산한다.
- `application` = 행사 접수 상태(`open`·`full`… 취소·종료는 null), `availability` = `"available" | "unavailable"`(Codex 확인 2026-12-07). `availability`는 `ParticipantEvent.live`로 옮겨 신청 버튼에 쓴다.
- 주류 연령 미달은 서버가 목록·상세에서 이미 빼므로 `hidden`은 false로 둔다.

## 남은 확인

- 신청했지만 비공개·검수 중·취소로 바뀐 행사는 신청 응답의 `event` 요약으로 기록 전용 행사(`record_only`)를 만든다. 상세 링크 없이 마이·캘린더에만 보인다.
- 운영 데이터에서는 시연 안내(`showsDemoNotice`)와 시연 전용 '되돌리기'를 숨긴다. '다녀왔어요'는 운영에서 `setAttendance`로 쓴다.
- P2(커뮤니티·번개팟·신고/차단·다녀왔어요)는 Codex `@/lib/supabase/p2`(2026-12-13, `docs/P2_BACKEND_HANDOFF.md`)에 연결했다. 차단·신고 거르기와 쓰기 가능 여부는 서버가 판단하고, 화면은 `p2-map.ts`로 시연과 같은 모양으로 그린다. 운영 '내 것'은 `LIVE_ME`.
- 가입을 마치지 않은 로그인(`profile_complete=false`)은 비로그인으로 보인다. 로그인하기 → Codex 가입 완료 흐름으로 이어지는지 통합 테스트에서 확인.
