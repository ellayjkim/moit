import { Check, Eye } from "lucide-react";
import { voteOnPoll } from "@/lib/participant/community/actions";
import type { PollView } from "@/lib/participant/community/build-community";

/**
 * 투표 (UI_GUIDE 6장). 선택지를 눌러 투표·변경하고, '투표 취소'로 취소한다(마감 전).
 * JS 없이도 동작하도록 form + Server Action으로 만든다.
 */
export function PollCard({ postId, poll, loggedIn, pausedNote }: { postId: string; poll: PollView; loggedIn: boolean; pausedNote?: string }) {
  const canVote = poll.open && loggedIn && !pausedNote;
  return (
    <section aria-label="투표" className="rounded-card border border-line p-4">
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <h2 className="text-sm font-bold">{poll.question}</h2>
        <span className="flex-none text-xs text-text-subtle">
          {poll.total}명 참여 · {poll.open ? poll.deadlineText : "마감됨"}
        </span>
      </div>

      <ul className="flex flex-col gap-2">
        {poll.options.map((o) => {
          const bar = (
            <>
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 ${o.mine ? "bg-lavender" : "bg-surface-muted"}`}
                style={{ width: `${o.percent}%` }}
              />
              <span className={`relative flex items-center gap-1.5 ${o.mine ? "font-bold text-brand-purple-deep" : ""}`}>
                {o.mine && <Check aria-hidden size={16} />}
                {o.label}
                {o.mine && <span className="text-xs font-normal text-text-subtle">(내 선택)</span>}
              </span>
              <span className={`relative font-display text-sm ${o.mine ? "font-bold text-brand-purple-deep" : "text-text-muted"}`}>
                {o.percent}% · {o.count}
              </span>
            </>
          );
          const box = `relative flex h-11 w-full items-center justify-between overflow-hidden rounded-[10px] px-3 text-left text-sm ${
            o.mine ? "ring-[1.5px] ring-inset ring-brand-purple" : "ring-1 ring-inset ring-line"
          }`;
          return (
            <li key={o.id}>
              {canVote && !o.mine ? (
                <form action={voteOnPoll}>
                  <input type="hidden" name="postId" value={postId} />
                  <input type="hidden" name="optionId" value={o.id} />
                  <button type="submit" aria-label={`${o.label}에 투표`} className={`${box} hover:ring-brand-purple`}>
                    {bar}
                  </button>
                </form>
              ) : (
                <div className={box}>{bar}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs text-text-subtle">
          <Eye aria-hidden size={13} />
          작성자에게 닉네임과 선택이 공개돼요
        </span>
        {canVote && poll.myChoice && (
          <form action={voteOnPoll}>
            <input type="hidden" name="postId" value={postId} />
            <input type="hidden" name="cancel" value="1" />
            <button type="submit" className="text-xs font-semibold text-brand-purple">
              투표 취소
            </button>
          </form>
        )}
      </div>
      {!poll.open && <p className="mt-2 text-xs font-semibold text-text-muted">{poll.closedReason}</p>}
      {poll.open && pausedNote && <p className="mt-2 text-xs font-semibold text-text-muted">{pausedNote}</p>}
      {poll.open && !pausedNote && !loggedIn && <p className="mt-2 text-xs font-semibold text-text-muted">로그인하면 투표할 수 있어요.</p>}
      {canVote && <p className="mt-1 text-xs text-text-subtle">다른 선택지를 누르면 투표가 바뀌어요.</p>}
      <p className="mt-2.5 rounded-lg bg-surface-muted px-3 py-2 text-xs text-text-muted">
        투표는 실제 행사 신청이나 공동 기획 참여 확정이 아니에요.
      </p>
    </section>
  );
}
