import { isPresentationMode } from "@/lib/participant/demo/demo-mode";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { AppHeader } from "@/components/participant/AppHeader";
import { DemoBadge } from "@/components/participant/badges";
import { CommentForm } from "@/components/participant/community/CommentForm";
import { PollCard } from "@/components/participant/community/PollCard";
import { SafetyActions, SafetyNotice } from "@/components/participant/SafetyActions";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { loadPost } from "@/lib/participant/community/load-community";
import { postShareMetadata } from "@/lib/participant/share-metadata";

export async function generateMetadata({ params }: PageProps<"/community/[id]">): Promise<Metadata> {
  const { id } = await params;
  const post = await loadPost(id);
  return post ? postShareMetadata(post.view) : { title: "글을 찾을 수 없어요 · MOIT 모잇" };
}

// 글 상세는 하단 탭이 없는 집중 화면이다. PC에서는 가로 메뉴를 보인다.
export default function PostPage({ params, searchParams }: PageProps<"/community/[id]">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={<div className="mx-4 mt-4 h-72 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <PostContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PostContent({ params, searchParams }: Pick<PageProps<"/community/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const post = await loadPost(id);
  if (!post) notFound();
  const { view, loggedIn, myNickname, hiddenReason, blockedCommentCount } = post;
  const canAct = (author: string) => loggedIn && author !== myNickname;

  return (
    <>
      <DetailTopBar title={view.typeLabel} fallbackHref="/community" share={view.title} />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col lg:py-8">
        {(sp.reported || sp.blocked) && (
          <div className="px-4 pt-4 lg:px-0">
            <SafetyNotice reported={sp.reported} blocked={sp.blocked} />
          </div>
        )}
        {hiddenReason ? (
          <div className="mx-4 mt-4 flex flex-col items-center gap-2 rounded-card bg-surface-muted px-6 py-10 text-center lg:mx-0">
            <p className="text-sm font-semibold">
              {hiddenReason === "blocked" ? "차단한 사용자의 글이에요" : "신고한 글이에요. 운영자가 확인할게요"}
            </p>
            <Link href={hiddenReason === "blocked" ? "/me/blocked" : "/community"} className="text-xs font-semibold text-brand-purple">
              {hiddenReason === "blocked" ? "차단 관리" : "커뮤니티로 돌아가기"}
            </Link>
          </div>
        ) : (
          <>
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
              {canAct(view.author) && (
                <span className="ml-auto">
                  <SafetyActions target={`post:${view.id}`} label="이 글" />
                </span>
              )}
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
                      {c.body !== null && canAct(c.author) && <SafetyActions target={`comment:${view.id}:${c.id}`} label={`${c.author}님의 댓글`} />}
                    </div>
                    {c.body !== null ? (
                      <p className="mt-1 text-sm">{c.body}</p>
                    ) : (
                      <p className="mt-1 text-sm text-text-disabled">신고한 댓글이에요. 운영자가 확인할게요</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {blockedCommentCount > 0 && (
              <p className="py-2 text-[11px] text-text-subtle">
                차단한 사용자의 댓글 {blockedCommentCount}개는 보이지 않아요 ·{" "}
                <Link href="/me/blocked" className="font-semibold text-brand-purple">
                  차단 관리
                </Link>
              </p>
            )}
          </section>
          <CommentForm loggedIn={loggedIn} />
          </>
        )}
      </main>
    </>
  );
}
