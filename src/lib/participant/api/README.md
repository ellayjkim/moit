# 운영 API 연동 어댑터 (participant)

기준: Codex `PARTICIPANT_API_CONTRACT` (2026-12-03, G1 `fc94aaf`). 공유 환경에 API가 올라오면 **조회 창구만** 이 함수로 바꾸고 화면 코드는 그대로 둔다.

| 파일 | 내용 |
|---|---|
| `contract.ts` | 계약 요청·응답 타입 (Codex가 `src/types`에 올리면 재수출로 교체) |
| `codes.ts` | 카테고리 `day_hof/pub ↔ one_day_pub/university_pub`, 지역 코드, 안전한 링크 |
| `map.ts` | `PublicEvent`(최종 DTO)·`EventCandidate → ParticipantEvent`, `AdSummary[] → BrandAd[]`, `MyProfile → Viewer`, 선호 양방향, 신청·관심, 신고 본문, 오류 코드 문구 |

## 교체 순서 (연동 때)

| 지금 (시연) | 바꿀 곳 | 운영 |
|---|---|---|
| `getPublicEvents`·`getPublicEventById` (mock + 시트) | `events/source.ts` | `GET /api/shared/events`(`next_cursor` 끝까지)·`/events/:id` → `eventFromPublic` |
| `getActiveAds` (시연 광고) | `events/source.ts` | `GET /api/shared/ads` → `adsFromApi` (서명 URL은 저장·캐시 금지) |
| `getDemoPersona().viewer` | `events/source.ts` `getViewer` | `getMyProfile` + `getMyBirthDate` → `viewerFromProfile` |
| 맞춤 조건 쿠키 | `preferences/actions.ts` | `updateMyProfile(preferencesToApi(..))` |
| 신청 쿠키, 행사 ID 취소 | `applications/*` | `listMyApplications` / `submitApplication` / `manageApplication(신청ID,"cancel")` |
| 관심 저장 쿠키 | `favorites/*` | `listFavorites` / `setFavorite` |
| 닉네임 차단, 신고 쿠키 | `safety/*` | `setBlock(user_id)` / `submitReport(reportBodyFrom(..))` |
| 다녀왔어요 쿠키 | `attendance/*` | `listMyAttendances` / `setAttendance` |

## 서버 F1 판정

- 화면은 모두 `judgeEvent`(`events/judge.ts`)로 판정을 읽는다. 최종 DTO의 `eligibility_result`·`eligibility_reasons`·`availability`·`age_check`가 `server_judgement`로 실려 오면 그것을 쓰고, 없으면(시연·내부 데이터) 같은 F1 모듈로 계산한다.
- 주류 연령 미달은 서버가 목록·상세에서 이미 빼므로 `hidden`은 false로 둔다.

## Codex에 확인할 것 (최종 DTO)

- `application`은 '내 신청'(`Application | null`), `availability`는 '접수 상태'(`open`… 또는 취소·종료 시 null)로 읽었다. 반대면 `eventFromPublic`만 고친다.
- `eligibility_reasons`는 F1 `ReasonCode` 문자열 배열로 본다.
- 최종 DTO 타입이 `src/types`에 올라오면 `contract.ts`는 재수출로 바꾼다.
