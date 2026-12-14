// 캘린더 데이터 로드 (서버 컴포넌트에서만 호출).
import { connection } from "next/server";
import { getDemoPersona, getMyApplications, getMyRecordEvents } from "@/lib/participant/events/source";
import { getAttendedEventIds } from "@/lib/participant/attendance/attendance";
import { getSavedEventIds } from "@/lib/participant/favorites/favorites";
import { buildCalendarView, parseCalendarQuery } from "./build-calendar";

export async function loadCalendar(sp: Record<string, string | string[] | undefined>) {
  await connection();
  const now = Date.now();
  // 로그인·DB 연동 후에는 본인 applications·saved_events와 연결된 events를 조회한다.
  const [persona, events, savedIds, attendedIds, applications] = await Promise.all([
    getDemoPersona(),
    getMyRecordEvents(now),
    getSavedEventIds(),
    getAttendedEventIds(),
    getMyApplications(),
  ]);
  const query = parseCalendarQuery(sp, now);
  return { view: buildCalendarView({ ...persona, applications }, events, query, now, savedIds, attendedIds), query };
}
