import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { AppHeader } from "@/components/participant/AppHeader";
import { DemoBadge } from "@/components/participant/badges";
import { CommentForm } from "@/components/participant/community/CommentForm";
import { PollCard } from "@/components/participant/community/PollCard";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { loadPost } from "@/lib/participant/community/load-community";
import { postShareMetadata } from "@/lib/participant/share-metadata";

export async function generateMetadata({ params }: PageProps<"/community/[id]">): Promise<Metadata> {
  const { id } = await params;
  const post = await loadPost(id);
  return post ? postShareMetadata(post.view) : { title: "글을 찾을 수 없어요 · MOIT 모잇" };
}

// 글 상세는 하단 탭이 없는 집중 화면이다. PC에서는 가로 메뉴를 보인다.
export default function PostPage({ params }: PageProps<"/community/[id]">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={<div className="mx-4 mt-4 h-72 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <PostContent params={params} />
      </Suspense>
    </>
  );
}

async function PostContent({ params }: Pick<PageProps<"/community/[id]">, "params">) {
  const { id } = await params;
  const post = await loadPost(id);
  if (!post) notFound();
  const { view, loggedIn } = post;

  return (
    <>
      <DetailTopBar title={view.typeLabel} fallbackHref="/community" share={view.title} />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col lg:py-8">
        <article className="flex flex-col gap-3 px-4 pt-4 lg:px-0">
          <p className="hidden text-xs font-bold text-brand-purple lg:block">{view.typeLabel}</p>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lavender text-brand-purple">
              <UserRound aria-hidden size={16} />
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-bold">
                {view.author}
                {view.authorVerified && (
                  <span className="inline-flex h-5 items-center rounded-md bg-lavender px-1.5 text-[10px] font-bold text-brand-purple-deep">대학생</span>
                )}
                {!isPresentationMode() && <DemoBadge />}
              </p>
              <p className="text-xs text-text-subtle">{view.timeText}</p>
            </div>
          </div>
          <h1 className="text-lg leading-snug font-bold lg:text-2xl">{view.title}</h1>
          <p className="text-sm leading-relaxed whitespace-pre-line text-text-muted">{view.body}</p>
          {view.poll && <PollCard postId={view.id} poll={view.poll} loggedIn={loggedIn} />}
        </article>

        <section aria-labelledby="comments" className="mt-5 flex-1 px-4 lg:px-0">
          <h2 id="comments" className="text-sm font-bold">
            댓글 {view.comments.length}
          </h2>
          {view.comments.length === 0 ? (
            <p className="py-4 text-sm text-text-subtle">첫 댓글을 남겨 보세요.</p>
          ) : (
            <ul>
              {view.comments.map((c) => (
                <li key={c.id} className="border-b border-line py-3 last:border-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">
                      {c.author} <span className="font-normal text-text-subtle">· {c.timeText}</span>
                    </span>
                    <span aria-disabled="true" title="신고·차단은 연동 후 사용할 수 있어요" className="text-xs text-text-disabled">
                      신고 · 차단
                    </span>
                  </div>
                  <p className="mt-1 text-sm">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <CommentForm loggedIn={loggedIn} />
      </main>
    </>
  );
}
