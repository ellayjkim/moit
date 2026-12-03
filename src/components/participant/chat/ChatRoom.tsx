"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ban, EllipsisVertical, Flag, Send, ShieldCheck, Trash2, Wifi } from "lucide-react";
import { deleteChatMessage, sendChatMessage } from "@/lib/participant/chat/actions";
import { blockAuthor } from "@/lib/participant/safety/actions";
import { MESSAGE_MAX_LENGTH, validateMessage, type ChatDayGroup, type ChatMessageView } from "@/lib/participant/chat/build-chat";

/** 시연: 실시간 연결(Realtime) 전이라 화면이 보이는 동안 이 간격으로 새 메시지를 다시 불러온다 */
const REFRESH_MS = 10_000;

/**
 * 번개팟 대화 (시안 v2 · 번개팟 대화방).
 * 보내기·삭제는 서버(sendChatMessage·deleteChatMessage)가 다시 확인하고 저장한다(시연 쿠키).
 * 연동 후에는 Codex 메시지 API·Realtime 구독으로 바꾼다.
 */
export function ChatRoom({
  eventId,
  days,
  inputNotice,
  nickname,
  presentation = false,
  notice = null,
  blockedCount = 0,
}: {
  eventId: string;
  days: ChatDayGroup[];
  inputNotice: string | null;
  nickname: string | null;
  /** 발표(경진대회) 모드: 시연 안내 문구를 숨긴다 (서버 설정 MOIT_PRESENTATION_MODE) */
  presentation?: boolean;
  /** 신고·차단 직후 안내 */
  notice?: string | null;
  /** 차단해서 가린 메시지 수 */
  blockedCount?: number;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const count = days.reduce((n, d) => n + d.messages.length, 0);

  // 메시지가 늘면(처음 열 때 포함) 맨 아래로
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

  // 화면이 보이는 동안 새 메시지를 다시 불러온다 (쓰는 중인 입력은 그대로 남는다)
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        <p className="flex gap-2 rounded-button bg-lavender p-3 text-xs leading-relaxed text-text-muted">
          <ShieldCheck aria-hidden size={16} className="mt-0.5 flex-none text-brand-purple" />
          모두가 보는 공개 대화방이에요. 연락처·정확한 개인 위치는 공유하지 마세요. 불편한 메시지는 ⋮ 메뉴에서 신고·차단할 수 있어요.
        </p>
        {notice && (
          <p role="status" className="rounded-button bg-charcoal px-3 py-2.5 text-xs font-semibold text-surface">
            {notice}
          </p>
        )}
        {blockedCount > 0 && (
          <p className="mx-auto text-[11px] text-text-subtle">
            차단한 사용자의 메시지 {blockedCount}개는 보이지 않아요 ·{" "}
            <Link href="/me/blocked" className="font-semibold text-brand-purple">
              차단 관리
            </Link>
          </p>
        )}
        {!presentation && (
          <p className="mx-auto flex items-center gap-1 rounded-chip bg-surface-muted px-2.5 py-1 text-[11px] text-text-subtle">
            <Wifi aria-hidden size={12} />
            시연 모드 · 10초마다 새 메시지를 불러와요
          </p>
        )}

        {days.length === 0 && !inputNotice && (
          <p className="py-8 text-center text-sm text-text-subtle">아직 대화가 없어요. 첫 메시지를 남겨 보세요.</p>
        )}

        {days.map((d) => (
          <section key={d.dateLabel} aria-label={d.dateLabel} className="flex flex-col gap-3">
            <p className="mx-auto rounded-chip bg-surface-muted px-2.5 py-1 text-[11px] text-text-subtle">{d.dateLabel}</p>
            {d.messages.map((m) =>
              m.mine ? <MyMessage key={m.id} message={m} eventId={eventId} /> : <Message key={m.id} message={m} target={`chat:${eventId}:${m.id}`} />,
            )}
          </section>
        ))}

        <div ref={endRef} />
      </div>

      <div className="flex-none border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))]">
        {inputNotice ? (
          <p role="status" className="flex h-11 items-center justify-center rounded-button bg-surface-muted text-sm text-text-muted">
            {inputNotice}
          </p>
        ) : (
          <form
            action={sendChatMessage}
            onSubmit={(e) => {
              const problem = validateMessage(text);
              if (problem) {
                e.preventDefault();
                setError(problem);
                return;
              }
              setError(null);
              // 보낸 뒤 입력칸을 비운다 (FormData는 제출 순간에 이미 만들어진다)
              setTimeout(() => setText(""), 0);
            }}
          >
            <input type="hidden" name="eventId" value={eventId} />
            {error && (
              <p role="alert" className="mb-1.5 text-xs text-danger">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <label className="flex-1">
                <span className="sr-only">메시지</span>
                <input
                  name="body"
                  autoComplete="off"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value.slice(0, MESSAGE_MAX_LENGTH + 1));
                    setError(null);
                  }}
                  placeholder={`${nickname ?? ""}님, 메시지 보내기 (최대 ${MESSAGE_MAX_LENGTH}자)`}
                  className="h-11 w-full rounded-button border border-line px-3 outline-none focus:border-brand-purple"
                />
              </label>
              <button
                type="submit"
                aria-label="보내기"
                disabled={!text.trim()}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-button bg-brand-lime text-charcoal ring-1 ring-inset ring-charcoal disabled:bg-surface-muted disabled:text-text-disabled disabled:ring-0"
              >
                <Send aria-hidden size={18} />
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}

function MyMessage({ message: m, eventId }: { message: ChatMessageView; eventId: string }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-end gap-1.5">
        {m.body !== null && (
          <details className="relative">
            <summary
              aria-label="내 메시지 메뉴"
              className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-chip text-text-subtle hover:bg-surface-muted [&::-webkit-details-marker]:hidden"
            >
              <EllipsisVertical aria-hidden size={16} />
            </summary>
            <form action={deleteChatMessage} className="absolute bottom-9 left-0 z-10 w-36 rounded-button border border-line bg-surface p-1 shadow-lg">
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="messageId" value={m.id} />
              <button type="submit" className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-danger hover:bg-surface-muted">
                <Trash2 aria-hidden size={15} />
                삭제하기
              </button>
            </form>
          </details>
        )}
        <span className="text-[10px] text-text-disabled">{m.time}</span>
        {m.body !== null ? (
          <p className="max-w-[270px] rounded-[16px_4px_16px_16px] bg-brand-purple px-3 py-2.5 text-sm leading-snug break-words whitespace-pre-wrap text-surface">
            {m.body}
          </p>
        ) : (
          <p className="rounded-[16px_4px_16px_16px] px-3 py-2.5 text-sm text-text-disabled ring-1 ring-inset ring-line">{m.placeholder}</p>
        )}
      </div>
    </div>
  );
}

function Message({ message: m, target }: { message: ChatMessageView; target: string }) {
  return (
    <div className="group/msg flex flex-col gap-1">
      <p className="flex items-center gap-1 text-xs font-bold">
        {m.author}
        {m.verifiedStudent && (
          <span className="inline-flex h-4 items-center rounded-md bg-lavender px-1 text-[10px] font-bold text-brand-purple-deep">대학생</span>
        )}
      </p>
      <div className="flex items-end gap-1.5">
        {m.body !== null ? (
          <p className="max-w-[270px] rounded-[4px_16px_16px_16px] bg-surface-muted px-3 py-2.5 text-sm leading-snug break-words whitespace-pre-wrap">
            {m.body}
          </p>
        ) : (
          <p className="rounded-[4px_16px_16px_16px] px-3 py-2.5 text-sm text-text-disabled ring-1 ring-inset ring-line">{m.placeholder}</p>
        )}
        <span className="text-[10px] text-text-disabled">{m.time}</span>
        {m.body !== null && (
          <details className="relative">
            <summary
              aria-label={`${m.author}님의 메시지 메뉴`}
              className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-chip text-text-subtle hover:bg-surface-muted [&::-webkit-details-marker]:hidden"
            >
              <EllipsisVertical aria-hidden size={16} />
            </summary>
            <div className="absolute right-0 bottom-9 z-10 w-44 rounded-button border border-line bg-surface p-1 shadow-lg">
              <Link
                href={`/report?target=${encodeURIComponent(target)}`}
                className="flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm hover:bg-surface-muted"
              >
                <Flag aria-hidden size={15} />
                신고하기
              </Link>
              <form action={blockAuthor}>
                <input type="hidden" name="target" value={target} />
                <button type="submit" className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-danger hover:bg-surface-muted">
                  <Ban aria-hidden size={15} />이 사용자 차단
                </button>
              </form>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
