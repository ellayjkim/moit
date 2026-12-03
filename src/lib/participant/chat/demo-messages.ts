// 시연용 번개팟 메시지 (가상). 실시간 연결·저장·신고·차단은 Codex(DB·Realtime) 연동 후 바꾼다.
import { DAY_MS, toKstDate } from "@/lib/shared/event-state/kst";

export interface ChatMessage {
  id: string;
  author: string;
  verified_student: boolean;
  body: string;
  created_at: string;
  /** 작성자가 삭제 */
  deleted?: boolean;
  /** 신고 처리로 숨김 */
  hidden?: boolean;
  /** 내가 신고한 메시지 (나에게만 가린다) */
  reported_by_me?: boolean;
  /** 이 브라우저에서 시연용 이용자가 보낸 메시지면 그 이용자 id (내 메시지 표시·삭제용) */
  persona_id?: string;
}

export function buildDemoMessages(eventId: string, now: number): ChatMessage[] {
  const at = (dayOffset: number, time: string) => `${toKstDate(now + dayOffset * DAY_MS)}T${time}:00+09:00`;
  switch (eventId) {
    case "demo-band-live":
      return [
        { id: "m1", author: "신촌밴드러버", verified_student: false, body: "작년에도 갔었는데 진짜 좋았어요. 이번에도 기대돼요!", created_at: at(-1, "21:30") },
        { id: "m2", author: "공강러", verified_student: true, body: "혹시 공연장 입구가 지하 1층 맞나요?", created_at: at(0, "09:12") },
        { id: "m3", author: "신촌밴드러버", verified_student: false, body: "네 지하 1층이에요! 계단으로 내려가면 바로 보여요.", created_at: at(0, "09:20") },
        { id: "m4", author: "익명의관객", verified_student: false, body: "", created_at: at(0, "10:02"), deleted: true },
        { id: "m5", author: "밤산책", verified_student: false, body: "혼자 가는데 같이 보실 분 계세요?", created_at: at(0, "10:41") },
        { id: "m6", author: "스팸계정", verified_student: false, body: "", created_at: at(0, "11:05"), hidden: true },
      ];
    case "demo-print-works":
      return [
        { id: "m1", author: "판화러버", verified_student: true, body: "졸업전 첫날 오프닝 있나요?", created_at: at(-1, "18:02") },
        { id: "m2", author: "동네주민", verified_student: false, body: "지역 주민도 들어갈 수 있다고 포스터에 적혀 있어요", created_at: at(-1, "18:40") },
      ];
    case "demo-canceled-boardgame":
      return [{ id: "m1", author: "보드게이머", verified_student: false, body: "스플렌더 가져갈게요!", created_at: at(-2, "20:00") }];
    default:
      return [];
  }
}
