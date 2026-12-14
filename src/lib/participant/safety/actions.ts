"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { liveReportTarget, resolveLiveTarget } from "@/lib/participant/api/live-p2";
import { reportBodyFrom } from "@/lib/participant/api/map";
import { block, DEMO_SAFETY_COOKIE, EMPTY_SAFETY, isReportReason, isReportTarget, parseSafetyStore, report, unblock, type SafetyState } from "./store";
import { getChatStore } from "@/lib/participant/chat/source";
import { getCommunityPosts } from "@/lib/participant/community/source";
import { resolveTarget, type ResolvedTarget } from "./targets";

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

const p2 = () => import("@/lib/supabase/p2");

/** 대상 확인: 작성자 이름은 화면 입력을 믿지 않고 항상 서버(운영) 또는 시연 데이터에서 다시 찾는다 */
async function resolve(target: FormDataEntryValue | null): Promise<ResolvedTarget | null> {
  if (!isReportTarget(target)) return null;
  if (isLiveData()) return resolveLiveTarget(target);
  const now = Date.now();
  return resolveTarget(target, now, await getCommunityPosts(now), await getChatStore());
}

/** 신고 (Server Action). 같이 차단을 고르면 작성자도 차단한다. 운영은 Codex report·blockAuthorOf. */
export async function submitReport(formData: FormData) {
  const resolved = await resolve(formData.get("target"));
  const reason = formData.get("reason");
  if (!resolved || !isReportReason(reason)) redirect("/community");
  if (isLiveData()) {
    const body = reportBodyFrom(resolved.target, reason, String(formData.get("detail") ?? ""));
    if (!body) redirect(resolved.backHref);
    const { blockAuthorOf, report: send } = await p2();
    const res = await send(body);
    if ("error" in res) redirect(`${resolved.backHref}?error=${res.error.code}`);
    if (formData.get("block") === "on") await blockAuthorOf({ target_type: body.target_type, target_id: body.target_id });
    redirect(`${resolved.backHref}?reported=1`);
  }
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
  const resolved = await resolve(formData.get("target"));
  if (!resolved) redirect("/community");
  if (isLiveData()) {
    const target = liveReportTarget(resolved.target);
    if (!target) redirect(resolved.backHref);
    const { blockAuthorOf } = await p2();
    const res = await blockAuthorOf(target);
    if ("error" in res) redirect(`${resolved.backHref}?error=${res.error.code}`);
    redirect(`${resolved.backHref}?blocked=1`);
  }
  await update((state, persona) => (resolved.author === persona.nickname ? null : block(state, resolved.author)));
  redirect(`${resolved.backHref}?blocked=1`);
}

/** 차단 해제 (마이 > 차단한 사용자) */
export async function unblockAuthor(formData: FormData) {
  const author = String(formData.get("author") ?? "");
  if (isLiveData()) {
    // 운영: author에는 차단 목록이 준 blocked_user_id가 들어 있다
    if (/^[0-9a-f-]{36}$/.test(author)) {
      const { unblock: release } = await p2();
      await release(author);
    }
  } else if (author) await update((state) => unblock(state, author));
  redirect("/me/blocked");
}
