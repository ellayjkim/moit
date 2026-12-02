"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { calendarHref, parseCalendarQuery } from "@/lib/participant/calendar/build-calendar";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { canMarkAttended, DEMO_ATTENDANCE_COOKIE, parseAttendanceStore, toggleAttended } from "./store";

/** '다녀왔어요' 표시 ↔ 취소 (Server Action, 시연용). 시작한 행사만. 연동 후에는 event_attendances API로 바꾼다. */
export async function toggleAttendance(formData: FormData) {
  const now = Date.now();
  const eventId = String(formData.get("eventId") ?? "");
  // 돌아갈 달력 위치는 형식 검사를 거친 값만 쓴다
  const q = parseCalendarQuery({ month: String(formData.get("month") ?? ""), date: String(formData.get("date") ?? "") }, now);
  const persona = await getDemoPersona();
  const event = (await getMyRecordEvents(now)).find((e) => e.id === eventId);
  if (persona.viewer && event && canMarkAttended(event, now)) {
    const store = await cookies();
    const all = parseAttendanceStore(store.get(DEMO_ATTENDANCE_COOKIE)?.value);
    all[persona.id] = toggleAttended(all[persona.id] ?? [], eventId);
    store.set(DEMO_ATTENDANCE_COOKIE, JSON.stringify(all), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
  }
  redirect(calendarHref(q.month, q.date));
}
