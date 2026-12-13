// 신고 대상 확인 (서버 전용). 대상 문자열을 실제 메시지·글·댓글로 풀어 작성자와 미리보기를 얻는다.
// 작성자 이름은 화면 입력을 믿지 않고 항상 여기서 다시 찾는다.
import { buildDemoMessages } from "@/lib/participant/chat/demo-messages";
import { mergeChat, type ChatStore } from "@/lib/participant/chat/store";
import { buildDemoPosts, type CommunityPost } from "@/lib/participant/community/demo-posts";
import { isReportTarget } from "./store";

export interface ResolvedTarget {
  target: string;
  kind: "chat" | "post" | "comment";
  author: string;
  preview: string;
  /** 신고 후 돌아갈 화면 (대상에서 만들고 입력값은 쓰지 않는다) */
  backHref: string;
  /** 운영: 서버가 알려 준 '내가 이미 신고함' */
  reportedByMe?: boolean;
}

/**
 * posts: 커뮤니티 글 목록 (이 브라우저에서 쓴 글 포함), chat: 이 브라우저에서 보낸 번개팟 메시지.
 * 생략하면 기본 시연 데이터만 본다.
 */
export function resolveTarget(
  target: unknown,
  now: number,
  posts?: readonly CommunityPost[],
  chat?: ChatStore,
): ResolvedTarget | null {
  if (!isReportTarget(target)) return null;
  const [kind, a, b] = target.split(":");
  if (kind === "chat") {
    const base = buildDemoMessages(a, now);
    const m = (chat ? mergeChat(base, chat, a) : base).find((x) => x.id === b);
    if (!m || m.deleted || m.hidden) return null;
    return { target, kind, author: m.author, preview: m.body, backHref: `/events/${a}/chat` };
  }
  const post = (posts ?? buildDemoPosts(now)).find((p) => p.id === a);
  if (!post) return null;
  if (kind === "post") return { target, kind, author: post.author, preview: post.title, backHref: `/community/${post.id}` };
  const c = post.comments.find((x) => x.id === b);
  if (!c) return null;
  return { target, kind: "comment", author: c.author, preview: c.body, backHref: `/community/${post.id}` };
}
