// 마이(/me) 뷰 모델. 본인만 보는 화면이라 생년월일을 표시하지만, 다른 화면·공개 DTO로는 넘기지 않는다.
import { toMs } from "@/lib/shared/event-state/kst";
import { getEventTimingState } from "@/lib/shared/event-state/timing";
import { CATEGORIES, REGION_GROUPS, REGIONS, universityName } from "@/lib/participant/codes";
import type { ApplicationStatus, DemoPersona, SavedPreferences } from "@/lib/participant/demo/personas";
import type { ParticipantEvent, PosterView } from "@/lib/participant/events/types";
import { canCancelApplication } from "@/lib/participant/applications/store";
import { formatEventSchedule, formatFee, formatMonthDayWeekdayTime } from "@/lib/participant/format";

export interface ApplicationItemView {
  eventId: string;
  title: string;
  poster: PosterView;
  schedule: string;
  /** 종료·취소된 행사는 상세가 없어 링크하지 않는다 */
  href: string | null;
  statusLabel: string;
  statusTone: "pending" | "accepted" | "muted";
  note: string | null;
  appliedText: string;
  ended: boolean;
  /** 이용자가 신청을 취소할 수 있는지 (시작 전·승인 대기/승인) */
  canCancel: boolean;
}

export type MeView =
  | { kind: "anon" }
  | {
      kind: "member";
      nickname: string;
      verifiedLabel: string;
      preferences: { interests: string[]; regions: string[]; budget: string };
      info: { label: string; value: string; note?: string; badge?: string }[];
      applications: { upcoming: ApplicationItemView[]; past: ApplicationItemView[] };
      savedCount: number;
    };

const STATUS: Record<ApplicationStatus, { label: string; tone: ApplicationItemView["statusTone"] }> = {
  submitted: { label: "승인 대기", tone: "pending" },
  accepted: { label: "승인됨", tone: "accepted" },
  rejected: { label: "거절됨", tone: "muted" },
  canceled: { label: "신청 취소", tone: "muted" },
};

export function buildMeView(
  persona: DemoPersona,
  events: readonly ParticipantEvent[],
  now: number,
  savedCount = persona.saved_event_ids?.length ?? 0,
): MeView {
  const viewer = persona.viewer;
  if (!viewer || !persona.nickname) return { kind: "anon" };

  const school = universityName(viewer.verified_university);
  const verifiedLabel = viewer.student_verified ? `${school ?? "대학생"} 인증` : "대학생 인증 전";

  const birth = viewer.birth_date ? viewer.birth_date.replaceAll("-", ".") : "입력하지 않음";
  const studentText =
    viewer.student_status === "student"
      ? viewer.student_verified
        ? "대학생 (인증 완료)"
        : "대학생 (자기 신고)"
      : viewer.student_status === "non_student"
        ? "대학생 아님"
        : "선택하지 않음";

  const info: Extract<MeView, { kind: "member" }>["info"] = [
    { label: "생년월일", value: birth, note: "연령 제한 행사 판정에만 써요" },
    { label: "학적", value: studentText },
    ...(persona.university ? [{ label: "학교", value: persona.university, note: "자기 신고 · 참여 판정에는 쓰지 않아요" }] : []),
    viewer.student_verified
      ? { label: "대학 인증", value: `${school ?? "학교"} · 인증 완료` }
      : { label: "대학 인증", value: "학교 메일 인증", badge: "제공 예정" },
  ];

  const items = (persona.applications ?? []).flatMap((app) => {
    const event = events.find((e) => e.id === app.event_id);
    if (!event) return [];
    const timing = getEventTimingState(event, now);
    const ended = timing.closed;
    const status = STATUS[app.status];
    const note =
      app.status === "accepted" && !ended
        ? event.fee
          ? `입금 안내는 주최자가 제공해요 · ${formatFee(event.fee)}`
          : "주최자가 신청을 승인했어요"
        : app.status === "submitted"
          ? "주최자가 확인하면 여기서 결과를 알 수 있어요"
          : null;
    const applied = toMs(app.applied_at);
    const item: ApplicationItemView = {
      eventId: event.id,
      title: event.title,
      poster: event.poster,
      schedule: formatEventSchedule(event),
      href: ended || event.record_only ? null : `/events/${event.id}`,
      statusLabel: event.status === "canceled" ? "행사 취소됨" : ended && app.status === "accepted" ? "종료된 행사" : status.label,
      statusTone: ended ? "muted" : status.tone,
      note: event.status === "canceled" ? "주최자가 행사를 취소했어요" : ended ? null : (hiddenNote(event) ?? note),
      appliedText: applied === null ? "" : `${formatMonthDayWeekdayTime(applied)} 신청`,
      ended,
      canCancel: canCancelApplication(app, event, now),
    };
    return [{ item, start: toMs(event.start_at) ?? 0 }];
  });

  const upcoming = items.filter((i) => !i.item.ended).sort((a, b) => a.start - b.start).map((i) => i.item);
  const past = items.filter((i) => i.item.ended).sort((a, b) => b.start - a.start).map((i) => i.item);

  return {
    kind: "member",
    nickname: persona.nickname,
    verifiedLabel,
    preferences: summarizePreferences(persona.saved),
    info,
    applications: { upcoming, past },
    savedCount,
  };
}

/** 저장 선호 표시. 빈 배열·null은 '설정 안 함', 0은 '무료만'. 권역을 통째로 고르면 권역 이름으로 줄인다. */
export function summarizePreferences(saved: SavedPreferences | undefined) {
  const interests = (saved?.interests ?? []).map((c) => CATEGORIES.find((x) => x.code === c)?.label ?? c);
  const codes = new Set(saved?.preferred_regions ?? []);
  const regions: string[] = [];
  for (const group of REGION_GROUPS) {
    const members = REGIONS.filter((r) => r.group === group.code);
    const picked = members.filter((r) => codes.has(r.code));
    if (picked.length === 0) continue;
    if (picked.length === members.length) regions.push(group.label);
    else regions.push(...picked.map((r) => r.label));
  }
  const fee = saved?.preferred_max_fee;
  const budget =
    fee === null || fee === undefined ? "설정 안 함" : fee === 0 ? "무료만" : `${fee.toLocaleString("ko-KR")}원 이하`;
  return { interests, regions, budget };
}

/** 공개 조회에 없는 신청 행사(기록 전용)의 안내 */
function hiddenNote(event: ParticipantEvent): string | null {
  if (!event.record_only) return null;
  return event.record_only.visibility === "under_review" ? "주최자가 행사 정보를 고치는 중이에요" : "지금은 공개되지 않은 행사예요";
}
