// 시연용 투표 저장 (쿠키). 로그인·DB 연동 후에는 Codex의 투표 API로 바꾼다.
// 쿠키 값: { [시연용 이용자 id]: { [글 id]: 선택지 id } }
import { cookies } from "next/headers";
import { getDemoPersona } from "@/lib/participant/events/source";

export const DEMO_VOTES_COOKIE = "moit_demo_votes";
type VoteStore = Record<string, Record<string, string>>;

export function parseVoteStore(raw: string | undefined): VoteStore {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: VoteStore = {};
    for (const [persona, votes] of Object.entries(value as Record<string, unknown>)) {
      if (!votes || typeof votes !== "object" || Array.isArray(votes)) continue;
      out[persona] = {};
      for (const [post, option] of Object.entries(votes as Record<string, unknown>)) {
        if (typeof option === "string" && option.length <= 40 && post.length <= 80) out[persona][post] = option;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 현재 시연용 이용자의 내 투표 (비로그인은 빈 객체) */
export async function getMyVotes(): Promise<Record<string, string>> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return {};
  const store = parseVoteStore((await cookies()).get(DEMO_VOTES_COOKIE)?.value);
  return store[persona.id] ?? {};
}

/** 이 브라우저의 모든 시연용 이용자 투표 (내 글의 작성자 결과·표 집계용) */
export async function getAllVotes(): Promise<Record<string, Record<string, string>>> {
  return parseVoteStore((await cookies()).get(DEMO_VOTES_COOKIE)?.value);
}
