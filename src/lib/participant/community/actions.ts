"use server";

import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";
import { buildDemoPosts } from "./demo-posts";
import { DEMO_VOTES_COOKIE, parseVoteStore } from "./votes";

/**
 * 시연용 투표·변경·취소 (Server Action). 로그인한 시연용 이용자만, 마감 전 투표에만 반영한다.
 * 연동 후에는 Codex 투표 API가 같은 규칙(단일 선택, 마감 전 변경·취소)을 서버에서 검증한다.
 */
export async function voteOnPoll(formData: FormData) {
  const postId = String(formData.get("postId") ?? "");
  const optionId = String(formData.get("optionId") ?? "");
  const cancel = formData.get("cancel") === "1";

  const persona = await getDemoPersona();
  if (!persona.viewer) return;
  const now = Date.now();
  const post = buildDemoPosts(now).find((p) => p.id === postId);
  const poll = post?.poll;
  if (!poll || poll.closed_by_author || Date.parse(poll.closes_at) <= now) return;
  if (!cancel && !poll.options.some((o) => o.id === optionId)) return;

  const store = await cookies();
  const votes = parseVoteStore(store.get(DEMO_VOTES_COOKIE)?.value);
  const mine = { ...(votes[persona.id] ?? {}) };
  if (cancel) delete mine[postId];
  else mine[postId] = optionId;
  votes[persona.id] = mine;
  store.set(DEMO_VOTES_COOKIE, JSON.stringify(votes), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
}
