// 시연용 '다녀왔어요' 읽기 (서버 전용).
import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { DEMO_ATTENDANCE_COOKIE, parseAttendanceStore } from "./store";

/** 현재 시연용 이용자가 다녀왔다고 표시한 행사 id (비로그인은 빈 목록) */
export async function getAttendedEventIds(): Promise<string[]> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return [];
  return parseAttendanceStore((await cookies()).get(DEMO_ATTENDANCE_COOKIE)?.value)[persona.id] ?? [];
}
