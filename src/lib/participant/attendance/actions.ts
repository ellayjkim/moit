"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { calendarHref, parseCalendarQuery } from "@/lib/participant/calendar/build-calendar";
import { getDemoPersona, getMyRecordEvents } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { canMarkAttended, DEMO_ATTENDANCE_COOKIE, parseAttendanceStore, toggleAttended } from "./store";

/**
 * '다녀왔어요' 표시 ↔ 해제 (Server Action, 시연용). 표시는 실제 종료 처리된 행사만, 해제는 언제든.
 * 연동 후에는 PUT /api/shared/attendances/:eventId 로 바꾼다.
 */
export async function toggleAttendance(formData: FormData) {
  const now = Date.now();
  const eventId = String(formData.get("eventId") ?? "");
  // 돌아갈 달력 위치는 형식 검사를 거친 값만 쓴다
  const q = parseCalendarQuery({ month: String(formData.get("month") ?? ""), date: String(formData.get("date") ?? "") }, now);
  if (isLiveData()) redirect(calendarHref(q.month, q.date)); // 서버 API 전까지 운영에서는 기록하지 않는다
  const persona = await getDemoPersona();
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
