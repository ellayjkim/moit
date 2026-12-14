// '다녀왔어요' 읽기 (서버 전용). 시연은 쿠키, 운영은 Codex listMyAttendances.
import { cookies } from "next/headers";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_ATTENDANCE_COOKIE, parseAttendanceStore } from "./store";

/** 현재 시연용 이용자가 다녀왔다고 표시한 행사 id (비로그인은 빈 목록) */
export async function getAttendedEventIds(): Promise<string[]> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return [];
  if (isLiveData()) {
    const { listMyAttendances } = await import("@/lib/supabase/p2");
    const res = await listMyAttendances();
    if ("error" in res) {
      console.error(`[participant/live-p2] listMyAttendances: ${res.error.code}`);
      return [];
    }
    return res.data.map((a) => a.event_id);
  }
  return parseAttendanceStore((await cookies()).get(DEMO_ATTENDANCE_COOKIE)?.value)[persona.id] ?? [];
}
