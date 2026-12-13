# P2 참가자 백엔드 연동 인계

- 공식 DTO 및 오류 상태: `src/types/p2-contract.ts`
- Server Component·Server Action: `src/lib/supabase/p2.ts`
- 브라우저 구독: `src/lib/supabase/p2-subscribe.ts`
- DB: `20261213000100_p2_participant_backend.sql`
- 검증: `supabase/tests/p2-http.mjs`는 로컬 Supabase에서 실제 JWT·RPC·Next SSE를 사용한다. 공유 URL을 주면 실행되지 않는다.

모든 표의 서버 함수는 `Promise<P2Result<T>>`다. 성공은 `{data:T}`, 실패는 `{error:{code,message}}`이며 기존 G1 Result와 같은 구조다. 기존 F4 오류 enum은 유지해 참가자 코드의 완전 매핑과 호환된다.

| 함수 | 입력 | T |
|---|---|---|
| listCommunityPosts | CommunityQuery | P2Page<CommunityPostSummaryDto> |
| getCommunityPost | postId | CommunityPostDto |
| listCommunityComments | postId, P2Query? | P2Page<CommentDto> |
| createCommunityPost | CommunityPostInput | {id} |
| updateCommunityPost | postId, CommunityPostPatch | {id} |
| deleteCommunityPost | postId | {id} |
| addComment | postId, body | CommentDto |
| updateComment | commentId, body | CommentDto |
| deleteComment | commentId | {id} |
| votePoll | pollId, optionId 또는 null | PollDto |
| closePoll | pollId | PollDto |
| listPollResponses | pollId | PollResponseDto[] |
| listMyCommunityActivity | 없음 | MyCommunityActivityDto · posts, comments, voted_posts |
| listEventMessages | eventId, P2Query? | EventMessagesDto |
| sendEventMessage | eventId, body | EventMessageDto |
| deleteEventMessage | messageId | {id} |
| report | ReportInput | ReportReceipt |
| blockAuthorOf | ReportTarget | BlockDto |
| listMyBlocks | 없음 | BlockDto[] |
| unblock | blockedUserId | {blocked_user_id} |
| listAdminReports | limit? | AdminReportDto[] |
| listMyAttendances | 없음 | AttendanceDto[] |
| setAttendance | eventId, attended | {event_id, attended} |

## 소비자 변경

- 참가자의 `p2-contract.ts`는 공식 타입을 재수출한다. 운영 화면의 scope를 `live`로 바꾼다. 기존 데모 변환은 데모 모드에서만 사용한다.
- 상세 본문과 댓글 페이지를 따로 읽고 `next_cursor`를 전달한다. 목록의 `sort:"poll"`은 열린 투표 게시물만 최신순으로 반환한다. 커서는 서버에서 받은 객체 그대로 전달한다.
- 채팅 첫 조회는 최신 메시지 최대 30개를 오래된 순으로 반환한다. 새 메시지 재조회에는 이전 `resume_cursor`를 `cursor`로 보내고 `has_more`가 꺼질 때까지 이어 읽는다. 삭제·신고·모드 전환·재연결 때는 최신 스냅샷도 다시 읽어 과거 본문을 제거한다. 메시지 ID로 중복을 제거한다.
- 숨김·삭제 또는 신고한 댓글과 메시지의 `body`가 null일 수 있다. 운영 알림에는 본문·작성자 ID·원본 내용이 없다. 본인 차단 목록의 제한된 `blocked_user_id`는 해제에만 사용한다.
- 투표 응답 전 작성자가 제한된 닉네임·선택을 조회할 수 있음을 표시한다. 집계 비율은 투표 수를 이용해 계산한다. 응답 0건은 0%.
- `voted_posts`는 현재 본인 투표가 남아 있는 글을 최근 응답·변경 순으로 최대 100개 반환한다. 각 행은 글 ID·제목·카테고리·작성 시각과 `poll: { open, total_votes, my_option_id }`를 제공한다. 마감된 투표도 포함하고, 취소한 투표와 삭제·숨김·차단·본인 신고로 접근할 수 없는 글은 제외한다. 다른 사람의 개별 응답은 포함하지 않는다. 신규 RPC 마이그레이션은 `20261213000200_p2_voted_activity.sql`이다.
- 공개 커뮤니티 세 읽기는 로그인 없이 소비할 수 있다. 나머지는 완료 프로필이 필요하고, 일부는 작성자 또는 운영자 권한이 필요하다. 대화방은 신청 여부와 무관하며 취소·비공개·정지는 닫는다. 기존 G1의 법정 연령 관련 채팅방 제한을 유지한다.
- 다녀왔어요는 내부 신청·출석 집계와 분리한다. 본인 기록 목록 응답은 행사 요약을 포함하지 않으므로 제한된 행사 조회와 결합한다.

## 오류

| 오류 | 상태 | 조건 |
|---|---:|---|
| UNAUTHENTICATED | 401 | 세션 없음 |
| FORBIDDEN | 403 | 프로필 미완료, 작성자·운영자 권한 부족 |
| NOT_FOUND | 404 | 미노출, 권한상 비가시 대상, 부적격 참석 등록, 유효하지 않은 대상 |
| VALIDATION_ERROR | 400 | 형식·길이·투표 옵션·본인 신고 또는 차단 오류 |
| POLL_CLOSED | 409 | 자동·수동 마감 이후 투표 쓰기 |
| POLL_LOCKED | 409 | 첫 응답 이후 투표 질문·선택지 편집·삭제 |
| CHAT_READ_ONLY | 409 | 종료 규칙에 따른 신규 작성 제한 |
| RATE_LIMITED | 429 | 같은 계정의 게시글·댓글 2초, 채팅 1초, 신규 신고 5초 간격 |
| INTERNAL_ERROR | 500 | 내부 장애 |

## 구독

```ts
useEffect(() => subscribeEventMessages(eventId, {
  onChange: () => refreshMessages(),
  onStatus: (status) => {
    if (status === "ACCESS_REVOKED" || status === "CLOSED") clearMessages();
    setConnectionStatus(status);
  },
}), [eventId, refreshMessages, clearMessages]);
```

로그아웃·계정 전환·언마운트에서 반환된 해제 함수를 호출한다. 새 EventSource 연결은 동일 출처 HTTP-only 세션 쿠키를 사용한다. 서버만 `p2_chat_signal`을 구독하며 메시지마다 권한을 재검사한다. 알림 사이에도 권한을 확인하고 종료 시 WebSocket을 정리한다. 채팅 보관 30일 이후 일반 조회를 차단한다. 물리 정리와 신고 증거 보존 기간은 별도 운영 결정을 따른다.

## 공유 테스트

- `MOIT_DEMO_MODE=false`, `MOIT_INTERNAL_DATA=false`, `MOIT_PRESENTATION_MODE=false`로 두고 승인된 공유 `moit-dev` 또는 격리 로컬 URL·공개 키·서버 키를 같은 프로젝트에 맞춘다.
- 공유 `moit-dev`에는 2026-12-13 KST P2 마이그레이션을 적용했다. 기존 G1 이력 12개를 포함해 총 13개이며, P2 새 비공개 테이블 10개의 RLS와 일반 계정 신호 테이블 직접 읽기 차단을 확인했다.
- F4 호출은 기존 `submitApplication(eventId, acknowledged)`를 유지한다. 기준 커밋의 실제 신청 Server Action 검증과 이 변경의 회귀 검증을 격리 DB에서 통과했다.
- 공유 F4 행사 등록에는 주최자와 별도 관리자의 인증된 세션이 필요하다. 제목 `MOIT F4 APPLICATION TEST`, 누구나·내부 사전 신청·정원 20명, 생성 즉시 접수, 마감까지 7일 이상, 개최는 마감 후로 설정한다. 가상임을 명시하고 확인된 주소와 좌표·가상 포스터를 사용한다. 주최자 등록 → 검수 요청 → 관리자 승인 → 주최자 공개 순서이며 공개 뒤 `/events/{id}`와 `/events/{id}/apply`에서 확인한다. 공유 행사 ID는 실제 등록 완료 후 기록한다.
- 공유 스키마 적용 이후 팀원 작업 브랜치에 이 백엔드 변경을 통합하고 타입·UI 매퍼를 맞춘다. 운영 배포는 별도 승인 범위다.
