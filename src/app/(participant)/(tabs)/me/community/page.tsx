import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ChartColumn, ChevronLeft, ChevronRight, MessageCircle, MessageSquare } from "lucide-react";
import { loadMyActivity, type MyActivity } from "@/lib/participant/community/load-community";

export const metadata: Metadata = {
  title: "내 커뮤니티 활동 · MOIT 모잇",
};

export default function MyCommunityPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Link href="/me" className="mb-2 inline-flex h-9 items-center gap-0.5 text-sm text-text-muted">
        <ChevronLeft aria-hidden size={18} />
        마이
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">내 커뮤니티 활동</h1>
      <p className="mt-1 text-sm text-text-muted">내가 쓴 글과 댓글, 참여한 투표를 모아 봐요.</p>
      <Suspense fallback={<div className="mt-4 h-60 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <ActivityContent />
      </Suspense>
    </div>
  );
}

async function ActivityContent() {
  const activity = await loadMyActivity();
  if (!activity) {
    return <p className="mt-4 rounded-card bg-lavender p-6 text-center text-sm">로그인하면 내 커뮤니티 활동을 볼 수 있어요.</p>;
  }
  return <Activity activity={activity} />;
}

function Activity({ activity }: { activity: MyActivity }) {
  const { posts, comments, votes } = activity;
  return (
    <div className="mt-4 flex flex-col gap-3">
      <Section title="내가 쓴 글" count={posts.length} empty="아직 쓴 글이 없어요." emptyLink={{ href: "/community/new", label: "글쓰기" }}>
        {posts.map((p) => (
          <Row key={p.id} href={p.href}>
            <span className="text-[11px] font-semibold text-brand-purple">{p.typeLabel}</span>
            <span className="block truncate text-sm font-semibold">{p.title}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-subtle">
              {p.timeText}
              {p.poll && (
                <span className="inline-flex items-center gap-0.5">
                  <ChartColumn aria-hidden size={12} />
                  {p.poll.open ? "투표 진행 중" : "투표 마감"} · {p.poll.total}명
                </span>
              )}
              <span className="inline-flex items-center gap-0.5">
                <MessageCircle aria-hidden size={12} />
                댓글 {p.commentCount}
              </span>
            </span>
          </Row>
        ))}
      </Section>

      <Section title="내가 쓴 댓글" count={comments.length} empty="아직 쓴 댓글이 없어요.">
        {comments.map((c) => (
          <Row key={`${c.href}-${c.id}`} href={c.href}>
            <span className="block truncate text-sm">{c.body}</span>
            <span className="mt-0.5 block truncate text-xs text-text-subtle">
              {c.timeText} · {c.postTitle}
            </span>
          </Row>
        ))}
      </Section>

      <Section title="참여한 투표" count={votes.length} empty="아직 참여한 투표가 없어요.">
        {votes.map((v) => (
          <Row key={v.postId} href={v.href}>
            <span className="block truncate text-sm font-semibold">{v.postTitle}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-text-subtle">
              <span className="inline-flex h-5 items-center rounded-md bg-lavender px-1.5 font-semibold text-brand-purple-deep">{v.choice}</span>
              {v.open ? "투표 진행 중 · 마감 전까지 바꿀 수 있어요" : "투표 마감"}
            </span>
          </Row>
        ))}
      </Section>
      <p className="text-xs text-text-subtle">커뮤니티 투표·댓글은 실제 행사 신청이나 참여 확정이 아니에요.</p>
    </div>
  );
}

function Section({
  title,
  count,
  empty,
  emptyLink,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  emptyLink?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="rounded-card border border-line p-4">
      <h2 className="mb-1 text-sm font-bold">
        {title} <span className="font-display text-brand-purple">{count}</span>
      </h2>
      {count === 0 ? (
        <p className="flex items-center gap-2 py-3 text-sm text-text-subtle">
          <MessageSquare aria-hidden size={16} />
          {empty}
          {emptyLink && (
            <Link href={emptyLink.href} className="ml-auto text-xs font-semibold text-brand-purple">
              {emptyLink.label}
            </Link>
          )}
        </p>
      ) : (
        <ul>{children}</ul>
      )}
    </section>
  );
}

function Row({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li className="border-b border-line last:border-0">
      <Link href={href} className="flex items-center gap-3 py-3">
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronRight aria-hidden size={18} className="flex-none text-text-subtle" />
      </Link>
    </li>
  );
}
