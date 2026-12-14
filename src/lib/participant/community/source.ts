// 커뮤니티 글 조회 (서버 전용). 기본 시연 글 + 이 브라우저에서 쓴 글·댓글(쿠키).
// 연동 후에는 Codex의 글·댓글 조회로 바꾼다.
import { readChunkedCookie, writeChunkedCookie } from "@/lib/participant/demo/chunked-cookie-server";
import { buildDemoPosts, type CommunityPost } from "./demo-posts";
import {
  COMMUNITY_COOKIE_CHUNKS,
  DEMO_COMMUNITY_COOKIE,
  encodeCommunityStore,
  mergeCommunity,
  sanitizeCommunityStore,
  type CommunityStore,
} from "./store";

export async function getCommunityStore(): Promise<CommunityStore> {
  return sanitizeCommunityStore(await readChunkedCookie(DEMO_COMMUNITY_COOKIE, COMMUNITY_COOKIE_CHUNKS));
}

/** Server Action 안에서만 부른다 (쿠키 쓰기) */
export async function writeCommunityStore(next: CommunityStore): Promise<CommunityStore> {
  const { chunks, store: kept } = encodeCommunityStore(next);
  await writeChunkedCookie(DEMO_COMMUNITY_COOKIE, chunks);
  return kept;
}

export async function getCommunityPosts(now: number): Promise<CommunityPost[]> {
  return mergeCommunity(buildDemoPosts(now), await getCommunityStore());
}
