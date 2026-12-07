"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { block, DEMO_SAFETY_COOKIE, EMPTY_SAFETY, isReportReason, parseSafetyStore, report, unblock, type SafetyState } from "./store";
import { getChatStore } from "@/lib/participant/chat/source";
import { getCommunityPosts } from "@/lib/participant/community/source";
import { resolveTarget } from "./targets";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;

async function update(fn: (state: SafetyState, persona: { id: string; nickname: string | null }) => SafetyState | null) {
  const persona = await getDemoPersona();
  if (!persona.viewer) return false;
  const store = await cookies();
  const all = parseSafetyStore(store.get(DEMO_SAFETY_COOKIE)?.value);
  const next = fn(all[persona.id] ?? EMPTY_SAFETY, persona);
  if (!next) return false;
  all[persona.id] = next;
  store.set(DEMO_SAFETY_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
  return true;
}

/** 신고 (Server Action, 시연용). 같이 차단을 고르면 작성자도 차단한다. 연동 후에는 reports API로 보낸다. */
export async function submitReport(formData: FormData) {
  const now = Date.now();
  const resolved = resolveTarget(formData.get("target"), now, await getCommunityPosts(now), await getChatStore());
  const reason = formData.get("reason");
  if (!resolved || !isReportReason(reason)) redirect("/community");
  if (isLiveData()) redirect(resolved.backHref); // 서버 API 전 — 운영에서는 기록하지 않는다
  const alsoBlock = formData.get("block") === "on";
  await update((state, persona) => {
    if (resolved.author === persona.nickname) return null; // 내 글은 신고하지 않는다
    const reported = report(state, resolved.target, reason, new Date().toISOString());
    return alsoBlock ? block(reported, resolved.author) : reported;
  });
  redirect(`${resolved.backHref}?reported=1`);
}

/** 작성자 차단 (메시지·글·댓글 메뉴에서). 작성자는 대상에서 다시 찾는다. */
export async function blockAuthor(formData: FormData) {
  const now = Date.now();
  const resolved = resolveTarget(formData.get("target"), now, await getCommunityPosts(now), await getChatStore());
  if (!resolved) redirect("/community");
  if (isLiveData()) redirect(resolved.backHref);
  await update((state, persona) => (resolved.author === persona.nickname ? null : block(state, resolved.author)));
  redirect(`${resolved.backHref}?blocked=1`);
}

/** 차단 해제 (마이 > 차단한 사용자) */
export async function unblockAuthor(formData: FormData) {
  const author = String(formData.get("author") ?? "");
  if (author && !isLiveData()) await update((state) => unblock(state, author));
  redirect("/me/blocked");
}
