// 행사 판정 창구. 운영 최종 DTO가 서버 F1 판정(server_judgement)을 주면 그것을 쓰고,
// 없으면(시연·내부 데이터) 같은 F1 모듈로 화면에서 계산한다. 화면 코드는 이 함수만 부른다.
import { evaluateEligibility } from "@/lib/shared/eligibility";
import type { EligibilityOutput, Viewer } from "@/lib/shared/eligibility/types";
import type { ParticipantEvent } from "./types";

export function judgeEvent(event: ParticipantEvent, viewer: Viewer | null, now: number): EligibilityOutput {
  return event.server_judgement ?? evaluateEligibility(event, viewer, now);
}
