// 저장한 행사 목록 (마이 > 저장한 행사). 저장한 순서(최근 저장 먼저)로 보여 준다.
import { getApplicationLabel, type EligibilityResult, type Viewer } from "@/lib/shared/eligibility";
import { regionLabel } from "@/lib/participant/codes";
import { judgeEvent } from "@/lib/participant/events/judge";
import { dataLabelOf, type ParticipantEvent, type PosterView } from "@/lib/participant/events/types";
import { formatEventSchedule, formatFee } from "@/lib/participant/format";

export interface SavedItemView {
  id: string;
  title: string;
  poster: PosterView;
  /** 종료·취소된 행사는 상세가 없어 링크하지 않는다 */
  href: string | null;
  status: "active" | "ended" | "canceled";
  result: EligibilityResult;
  applicationLabel: string | null;
  meta: string;
  isDemo: boolean;
  dataLabel: string | null;
}

export function buildSavedList(
  viewer: Viewer | null,
  events: readonly ParticipantEvent[],
  savedIds: readonly string[],
  now: number,
): SavedItemView[] {
  return savedIds.flatMap((id) => {
    const event = events.find((e) => e.id === id);
    if (!event) return [];
    const judged = judgeEvent(event, viewer, now);
    if (judged.hidden) return []; // 주류 기준 미충족 행사는 저장 목록에서도 보이지 않는다
    const status = event.status === "canceled" ? "canceled" : judged.application === null ? "ended" : "active";
    return [
      {
        id: event.id,
        title: event.title,
        poster: event.poster,
        href: status === "active" ? `/events/${event.id}` : null,
        status,
        result: judged.result,
        applicationLabel:
          status === "active" && judged.application
            ? getApplicationLabel(judged.application, {
                method: event.application_method,
                applicationStartAt: event.application_start_at,
              })
            : null,
        meta: [formatEventSchedule(event), regionLabel(event.region_code), formatFee(event.fee)].filter(Boolean).join(" · "),
        isDemo: dataLabelOf(event) !== null,
        dataLabel: dataLabelOf(event),
      },
    ];
  });
}
