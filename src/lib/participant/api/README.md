# 운영 API 연동 어댑터 (participant)

기준: Codex `PARTICIPANT_API_CONTRACT` (2026-12-03, G1 `fc94aaf`). 공유 환경에 API가 올라오면 **조회 창구만** 이 함수로 바꾸고 화면 코드는 그대로 둔다.

| 파일 | 내용 |
|---|---|
| `contract.ts` | 계약 요청·응답 타입 (Codex가 `src/types`에 올리면 재수출로 교체) |
| `codes.ts` | 카테고리 `day_hof/pub ↔ one_day_pub/university_pub`, 지역 코드, 안전한 링크 |
| `map.ts` | `EventCandidate → ParticipantEvent`, `MyProfile → Viewer`, 선호 양방향, 신청·관심, 신고 본문, 오류 코드 문구 |

## 교체 순서 (연동 때)

| 지금 (시연) | 바꿀 곳 | 운영 |
|---|---|---|
| `getPublicEvents` (mock + 시트) | `events/source.ts` | `listEventCandidates` → `eventFromCandidate` (최종 공개 DTO가 오면 그것으로) |
| `getDemoPersona().viewer` | `events/source.ts` `getViewer` | `getMyProfile` + `getMyBirthDate` → `viewerFromProfile` |
| 맞춤 조건 쿠키 | `preferences/actions.ts` | `updateMyProfile(preferencesToApi(..))` |
| 신청 쿠키, 행사 ID 취소 | `applications/*` | `listMyApplications` / `submitApplication` / `manageApplication(신청ID,"cancel")` |
| 관심 저장 쿠키 | `favorites/*` | `listFavorites` / `setFavorite` |
| 닉네임 차단, 신고 쿠키 | `safety/*` | `setBlock(user_id)` / `submitReport(reportBodyFrom(..))` |
| 다녀왔어요 쿠키 | `attendance/*` | `listMyAttendances` / `setAttendance` |

## Codex에 요청할 필드 (후보 DTO에 없음)

- `ended_at`: 실제 종료 처리 시각 (다녀왔어요·번개팟 쓰기 기간)
- `application_open_confirmed`, `applications_manually_closed_at` 또는 최종 DTO의 `availability`: 지금은 보수적으로 false/null → 시작일 없는 행사는 '확인 필요'
- 최종 공개 DTO의 `eligibility_result`·`application`·`age_check`: 오면 서버 판정을 우선하고 클라이언트 F1은 화면 보조로만 쓴다
