import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChartColumn, MessageCircle, Plus } from "lucide-react";
import { DemoBadge } from "@/components/participant/badges";
import {
  communityHref,
  parseCommunityQuery,
  POST_TYPES,
  type CommunityQuery,
  type PostListItem,
} from "@/lib/participant/community/build-community";
import { loadCommunityList } from "@/lib/participant/community/load-community";
import { isLiveData, PAUSED_TEXT } from "@/lib/participant/api/live-mode";
import { PausedNotice } from "@/components/participant/PausedNotice";

export const metadata: Metadata = {
  title: "커뮤니티 · MOIT 모잇",
};

export default function CommunityPage({ searchParams }: PageProps<"/community">) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-24 lg:pt-8">
      <p className="font-display text-[10px] font-bold tracking-[0.12em] text-brand-purple lg:text-xs">MAKE IT.</p>
      <h1 className="mt-0.5 text-xl font-bold lg:text-[28px]">우리의 다음 행사를 만들다.</h1>
      <p className="mt-1 text-sm text-text-muted">아이디어를 나누고, 함께할 사람과 반응을 확인해 보세요.</p>
      {isLiveData() && <PausedNotice text={PAUSED_TEXT.community} className="mt-3" />}
      <Suspense fallback={<div className="mt-4 h-72 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <CommunityContent searchParams={searchParams} />
      </Suspense>
      {!isLiveData() && (
      <Link
        href="/community/new"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 inline-flex h-12 items-center gap-1.5 rounded-chip bg-brand-lime px-5 font-bold text-charcoal shadow-lg ring-1 ring-inset ring-charcoal lg:right-[max(1.5rem,calc(50%-360px))] lg:bottom-8"
      >
        <Plus aria-hidden size={18} />
        글쓰기
      </Link>
      )}
    </div>
  );
}

async function CommunityContent({ searchParams }: Pick<PageProps<"/community">, "searchParams">) {
  const query = parseCommunityQuery(await searchParams);
  const posts = await loadCommunityList(query);
  return (
    <>
      <nav aria-label="게시판" className="mt-4 grid grid-cols-2 rounded-button bg-surface-muted p-1">
        {POST_TYPES.map((t) => {
          const active = t.code === query.type;
          return (
            <Link
              key={t.code}
              href={communityHref({ ...query, type: t.code })}
              aria-current={active ? "page" : undefined}
              className={`flex h-10 items-center justify-center rounded-lg text-sm font-semibold ${
                active ? "bg-surface text-brand-purple shadow-sm" : "text-text-muted"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <SortChips query={query} />
      {posts.length === 0 ? (
        <p className="rounded-card border border-line px-6 py-10 text-center text-sm text-text-subtle">아직 글이 없어요. 첫 글을 남겨 보세요.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {posts.map((p) => (
            <li key={p.id}>
              <PostCard post={p} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-text-subtle">
        커뮤니티 투표·댓글은 실제 행사 신청이나 참여 확정이 아니에요.
        {isPresentationMode() ? null : " 지금 보이는 글은 시연용 예시예요."}
      </p>
    </>
  );
}

function SortChips({ query }: { query: CommunityQuery }) {
  const options: { code: CommunityQuery["sort"]; label: string }[] = [
    { code: "new", label: "최신순" },
    { code: "poll", label: "투표 있는 글" },
  ];
  return (
    <div className="my-3 flex gap-1.5">
      {options.map((o) => {
        const active = o.code === query.sort;
        return (
          <Link
            key={o.code}
            href={communityHref({ ...query, sort: o.code })}
            aria-current={active ? "true" : undefined}
            className={`inline-flex h-9 items-center rounded-chip px-3.5 text-[13px] font-semibold ${
              active ? "bg-charcoal text-surface" : "border border-line text-text"
            }`}
          >
            {o.label}
          </Link>
        );
      })}
    </div>
  );
}

function PostCard({ post }: { post: PostListItem }) {
  return (
    <Link href={post.href} className="block rounded-card border border-line p-4 hover:bg-surface-muted">
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-text-subtle">
        <b className="font-semibold text-text">{post.author}</b>
        {post.authorVerified && (
          <span className="inline-flex h-5 items-center rounded-md bg-lavender px-1.5 text-[10px] font-bold text-brand-purple-deep">대학생</span>
        )}
        · {post.timeText}
        {!isPresentationMode() && <DemoBadge />}
      </p>
      <p className="mt-1.5 font-bold leading-snug">{post.title}</p>
      <p className="mt-1 line-clamp-2 text-sm text-text-muted">{post.excerpt}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-subtle">
        {post.poll && (
          <span
            className={`inline-flex h-6 items-center gap-1 rounded-md px-2 font-semibold ${
              post.poll.open ? "bg-lavender text-brand-purple-deep" : "bg-surface-muted text-text-muted"
            }`}
          >
            <ChartColumn aria-hidden size={12} />
            {post.poll.open ? "투표 진행 중" : "투표 마감"}
          </span>
        )}
        {post.poll && <span>{post.poll.total}명 참여</span>}
        <span className="inline-flex items-center gap-1">
          <MessageCircle aria-hidden size={13} />
          댓글 {post.commentCount}
        </span>
      </p>
    </Link>
  );
}
