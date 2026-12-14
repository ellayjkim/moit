import { isLiveData, loginHref, showsDemoNotice } from "@/lib/participant/api/live-mode";
import { errorText, parseErrorCode } from "@/lib/participant/api/map";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UserRound, Zap } from "lucide-react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ChatRoom } from "@/components/participant/chat/ChatRoom";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { loadChat } from "@/lib/participant/chat/load-chat";

export const metadata: Metadata = {
  title: "번개팟 · MOIT 모잇",
};

// 번개팟: 행사별 공개 대화방 (하단 탭 없는 집중 화면). 모집글·정원·DM 없음.
export default function ChatPage({ params, searchParams }: PageProps<"/events/[id]/chat">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={<div className="m-4 h-72 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <ChatContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ChatContent({ params, searchParams }: Pick<PageProps<"/events/[id]/chat">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const chat = await loadChat(id);
  if (!chat) notFound();
  const { view, nickname, blockedCount } = chat;
  const actionError = parseErrorCode(sp.error);
  const notice = actionError
    ? `보내지 못했어요. ${errorText(actionError)}`
    : sp.reported
      ? "신고가 접수됐어요. 운영자가 확인할게요."
      : sp.blocked
        ? "차단했어요. 이 사용자의 메시지는 더 이상 보이지 않아요."
        : null;

  return (
    <>
      <DetailTopBar title="번개팟" fallbackHref={view.eventHref ?? "/home"} />
      <main className="mx-auto flex h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] w-full max-w-[720px] flex-col lg:h-[calc(100dvh-4rem)] lg:border-x lg:border-line">
        <div className="flex flex-none items-center gap-2 border-b border-line px-4 py-2.5">
          <Zap aria-hidden size={16} className="text-brand-purple" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold">
              <span className="sr-only">번개팟: </span>
              {view.eventTitle}
            </h1>
            <p className="text-[11px] text-text-subtle">행사별 공개 대화방 · 메시지 {view.messageCount}</p>
          </div>
          {view.eventHref && (
            <Link href={view.eventHref} className="flex-none text-xs font-semibold text-brand-purple">
              행사 보기
            </Link>
          )}
        </div>

        {!view.loggedIn ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-brand-purple">
              <UserRound aria-hidden size={24} />
            </span>
            <p className="font-bold">로그인한 사용자만 번개팟을 읽고 쓸 수 있어요</p>
            {isLiveData() && (
              <Link
                href={loginHref(`/events/${id}/chat`)}
                className="inline-flex h-12 items-center rounded-button bg-brand-lime px-6 font-bold text-charcoal ring-1 ring-inset ring-charcoal"
              >
                로그인하기
              </Link>
            )}
            {showsDemoNotice() && (
              <p className="text-xs text-text-subtle">로그인은 연동 예정이에요. 지금은 오른쪽 위 ‘시연’ 메뉴에서 이용자를 골라 볼 수 있어요.</p>
            )}
          </div>
        ) : (
          <ChatRoom
            eventId={view.eventId}
            days={view.days}
            inputNotice={view.inputNotice}
            nickname={nickname}
            presentation={!showsDemoNotice()}
            notice={notice}
            live={isLiveData()}
            blockedCount={blockedCount}
          />
        )}
      </main>
    </>
  );
}
