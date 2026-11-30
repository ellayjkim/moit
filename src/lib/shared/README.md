# src/lib/shared — 공통 순수 로직

DB·네트워크를 쓰지 않는 순수 함수만 둔다. 개인 사용자 화면(Claude)과 주최자·신청 서버(Codex)가 함께 쓴다.

| 폴더 | 내용 | 작성 / 리뷰 |
|---|---|---|
| `eligibility/` | F1 참여 판정·선호·목록 묶음·정렬·신청 버튼 (`docs/F1_ELIGIBILITY_SPEC.md`) | Claude / Codex |
| `event-state/` | KST 날짜, 행사 시간 상태, 접수 상태 (위치 확정, Codex 회신 11.30) | Claude / Codex |

- 수정할 때는 명세의 테스트 표와 `*.test.ts`를 함께 고치고, PR에서 상대 담당자 리뷰를 받는다.
- 현재 시각은 함수 안에서 읽지 않고 `now`로 받는다.
