"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { MODE_COOKIE, parseTargetMode, pathAfterSwitch } from "@/lib/shared/mode/mode";
import { organizerPagesAvailable } from "@/lib/participant/api/live-mode";

/**
 * 모드 전환 (Server Action). 화면 표시용 쿠키만 바꾼다 — 주최자 기능의 권한은 Codex 서버가 따로 확인한다.
 * 로그인하지 않았으면 바꾸지 않는다.
 */
export async function switchMode(formData: FormData) {
  const target = parseTargetMode(formData.get("mode"));
  const persona = await getDemoPersona();
  if (!target || !persona.viewer) redirect("/me");
  const store = await cookies();
  if (target === "participant") store.delete(MODE_COOKIE);
  else store.set(MODE_COOKIE, target, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  redirect(pathAfterSwitch(target, organizerPagesAvailable()));
}
