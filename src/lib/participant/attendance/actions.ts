"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { calendarHref, parseCalendarQuery } from "@/lib/participant/calendar/build-calendar";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { getAttendedEventIds } from "./attendance";
import { canMarkAttended, DEMO_ATTENDANCE_COOKIE, parseAttendanceStore, toggleAttended } from "./store";

/**
 * '다녀왔어요' 표시 ↔ 해제 (Server Action). 표시는 실제 종료 처리된 행사만, 해제는 언제든.
 * 운영은 Codex setAttendance가 같은 규칙(실제 종료·접근 가능한 행사만)을 서버에서 판단한다.
 */
export async function toggleAttendance(formData: FormData) {
  const now = Date.now();
  const eventId = String(formData.get("eventId") ?? "");
  // 돌아갈 달력 위치는 형식 검사를 거친 값만 쓴다
  const q = parseCalendarQuery({ month: String(formData.get("month") ?? ""), date: String(formData.get("date") ?? "") }, now);
  const persona = await getDemoPersona();
  if (isLiveData()) {
    if (persona.viewer && /^[0-9a-f-]{36}$/.test(eventId)) {
      const { setAttendance } = await import("@/lib/supabase/p2");
      const attended = (await getAttendedEventIds()).includes(eventId);
      const res = await setAttendance(eventId, !attended);
      if ("error" in res) console.warn(`[participant] setAttendance 실패: ${res.error.code}`);
    }
    redirect(calendarHref(q.month, q.date));
  }
  const event = (await getMyRecordEvents(now)).find((e) => e.id === eventId);
  const store = await cookies();
  const all = parseAttendanceStore(store.get(DEMO_ATTENDANCE_COOKIE)?.value);
  const mine = all[persona.id] ?? [];
  const removing = mine.includes(eventId);
  if (persona.viewer && event && (removing || canMarkAttended(event, now))) {
    all[persona.id] = toggleAttended(mine, eventId);
    store.set(DEMO_ATTENDANCE_COOKIE, JSON.stringify(all), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
  }
  redirect(calendarHref(q.month, q.date));
}
