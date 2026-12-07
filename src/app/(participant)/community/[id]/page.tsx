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
import { closePollEarly, deleteComment, deletePost } from "@/lib/participant/community/actions";
import { loadPost } from "@/lib/participant/community/load-community";
import { postShareMetadata } from "@/lib/participant/share-metadata";
import { isLiveData, PAUSED_TEXT } from "@/lib/participant/api/live-mode";
import { PausedNotice } from "@/components/participant/PausedNotice";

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
  const { view, loggedIn, myNickname, hiddenReason, blockedCommentCount, authorResults } = post;
  // 운영 데이터: 커뮤니티 서버 API 전이라 투표·댓글·신고·차단을 막는다
  const paused = isLiveData();
  const canAct = (author: string) => loggedIn && !paused && author !== myNickname;

  return (
    <>
      <DetailTopBar title={view.typeLabel} fallbackHref="/community" share={view.title} />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col lg:py-8">
        {sp.posted && view.mine && (
          <p role="status" className="mx-4 mt-4 rounded-button bg-status-eligible-bg p-3 text-sm font-semibold text-status-eligible-fg lg:mx-0">
            글을 올렸어요. 댓글과 투표가 모이면 여기서 확인해요.
          </p>
        )}
        {sp.edited && view.mine && (
          <p role="status" className="mx-4 mt-4 rounded-button bg-status-eligible-bg p-3 text-sm font-semibold text-status-eligible-fg lg:mx-0">
            글을 고쳤어요.
          </p>
        )}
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
                <p className="text-xs text-text-subtle">
                  {view.timeText}
                  {view.edited && " · 수정됨"}
                </p>
              </div>
              {view.mine ? (
                <span className="ml-auto flex items-center">
                <Link href={`/community/${view.id}/edit`} className="inline-flex h-9 items-center px-1.5 text-xs font-semibold text-brand-purple">
                  수정
                </Link>
                <details className="relative">
                  <summary className="inline-flex h-9 cursor-pointer list-none items-center px-1 text-xs font-semibold text-text-subtle [&::-webkit-details-marker]:hidden">
                    삭제
                  </summary>
                  <form
                    action={deletePost}
                    className="absolute right-0 z-10 mt-1 flex w-60 flex-col gap-2 rounded-card border border-line bg-surface p-3 shadow-lg"
                  >
                    <input type="hidden" name="postId" value={view.id} />
                    <span className="text-xs text-text-muted">글을 지울까요? 댓글도 함께 지워지고 되돌릴 수 없어요.</span>
                    <button type="submit" className="h-9 rounded-button bg-charcoal text-xs font-bold text-surface">
                      삭제하기
                    </button>
                  </form>
                </details>
                </span>
              ) : (
                canAct(view.author) && (
                  <span className="ml-auto">
                    <SafetyActions target={`post:${view.id}`} label="이 글" />
                  </span>
                )
              )}
            </div>
            <h1 className="text-lg leading-snug font-bold lg:text-2xl">{view.title}</h1>
            <p className="text-sm leading-relaxed whitespace-pre-line text-text-muted">{view.body}</p>
            {view.poll && <PollCard postId={view.id} poll={view.poll} loggedIn={loggedIn} pausedNote={paused ? PAUSED_TEXT.community : undefined} />}
            {view.poll && authorResults && (
              <section aria-label="작성자 결과" className="rounded-card bg-surface-muted p-3.5">
                {view.poll.open && (
                  <details className="mb-2.5">
                    <summary className="inline-flex h-9 cursor-pointer list-none items-center rounded-button border border-charcoal bg-surface px-3 text-xs font-bold [&::-webkit-details-marker]:hidden">
                      투표 지금 마감하기
                    </summary>
                    <form action={closePollEarly} className="mt-1.5 flex items-center gap-2 rounded-button bg-surface p-2.5">
                      <input type="hidden" name="postId" value={view.id} />
                      <span className="flex-1 text-xs text-text-muted">마감하면 다시 열 수 없고, 더 이상 투표·변경할 수 없어요.</span>
                      <button type="submit" className="h-8 flex-none rounded-button bg-charcoal px-3 text-xs font-bold text-surface">
                        마감하기
                      </button>
                    </form>
                  </details>
                )}
                <p className="text-xs font-bold">
                  투표한 사람 <span className="font-normal text-text-subtle">· 작성자인 나만 볼 수 있어요</span>
                </p>
                {authorResults.length === 0 ? (
                  <p className="mt-1.5 text-xs text-text-subtle">아직 투표한 사람이 없어요.</p>
                ) : (
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {authorResults.map((r) => (
                      <li key={r.nickname} className="flex justify-between text-sm">
                        <span className="font-semibold">{r.nickname}</span>
                        <span className="text-text-muted">{r.choice}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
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
                      {c.mine ? (
                        <form action={deleteComment}>
                          <input type="hidden" name="postId" value={view.id} />
                          <input type="hidden" name="commentId" value={c.id} />
                          <button type="submit" aria-label="내 댓글 삭제" className="h-8 px-1 text-[11px] font-semibold text-text-subtle hover:text-text">
                            삭제
                          </button>
                        </form>
                      ) : (
                        c.body !== null && canAct(c.author) && <SafetyActions target={`comment:${view.id}:${c.id}`} label={`${c.author}님의 댓글`} />
                      )}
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
          {paused ? (
            <PausedNotice text={PAUSED_TEXT.community} className="mx-4 mt-4 mb-4 lg:mx-0" />
          ) : (
            <CommentForm postId={view.id} loggedIn={loggedIn} />
          )}
          </>
        )}
      </main>
    </>
  );
}
