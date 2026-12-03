"use server";

import { cookies } from "next/headers";
import { isDemoMode } from "./demo-mode";
import { MODE_COOKIE } from "@/lib/participant/mode/mode";
import { DEFAULT_PERSONA, DEMO_PERSONA_COOKIE, findPersona } from "./personas";

/** 시연용 이용자 전환 (Server Action). 쿠키만 바꾸고, 화면은 같은 요청에서 새 이용자 기준으로 다시 그려진다. */
export async function setDemoPersona(formData: FormData) {
  if (!isDemoMode()) return; // 운영에서는 시연 쿠키를 만들지 않는다
  const persona = findPersona(String(formData.get("persona") ?? ""));
  const store = await cookies();
  // 다른 이용자로 바꾸면 개인 사용자 모드에서 시작한다 (모드는 계정마다 따로)
  store.delete(MODE_COOKIE);
  if (persona.id === DEFAULT_PERSONA.id) {
    store.delete(DEMO_PERSONA_COOKIE);
    return;
  }
  store.set(DEMO_PERSONA_COOKIE, persona.id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  });
}
