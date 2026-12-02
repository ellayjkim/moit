// 커뮤니티 글 조회 (서버 전용). 기본 시연 글 + 이 브라우저에서 쓴 글·댓글(쿠키).
// 연동 후에는 Codex의 글·댓글 조회로 바꾼다.
import { cookies } from "next/headers";
import { buildDemoPosts, type CommunityPost } from "./demo-posts";
import {
  COMMUNITY_COOKIE_CHUNKS,
  DEMO_COMMUNITY_COOKIE,
  decodeCommunityStore,
  encodeCommunityStore,
  mergeCommunity,
  type CommunityStore,
} from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;
const chunkName = (i: number) => `${DEMO_COMMUNITY_COOKIE}_${i}`;

export async function getCommunityStore(): Promise<CommunityStore> {
  const store = await cookies();
  return decodeCommunityStore(Array.from({ length: COMMUNITY_COOKIE_CHUNKS }, (_, i) => store.get(chunkName(i))?.value));
}

/** Server Action 안에서만 부른다 (쿠키 쓰기) */
export async function writeCommunityStore(next: CommunityStore): Promise<CommunityStore> {
  const store = await cookies();
  const { chunks, store: kept } = encodeCommunityStore(next);
  for (let i = 0; i < COMMUNITY_COOKIE_CHUNKS; i++) {
    if (chunks[i]) store.set(chunkName(i), chunks[i], COOKIE_OPTIONS);
    else if (store.has(chunkName(i))) store.delete(chunkName(i));
  }
  return kept;
}

export async function getCommunityPosts(now: number): Promise<CommunityPost[]> {
  return mergeCommunity(buildDemoPosts(now), await getCommunityStore());
}
