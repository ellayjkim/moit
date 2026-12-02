import Link from "next/link";
import { blockAuthor } from "@/lib/participant/safety/actions";

/** 글·댓글의 신고·차단 (JS 없이 동작). 작성자는 서버가 대상에서 다시 찾는다. */
export function SafetyActions({ target, label }: { target: string; label: string }) {
  return (
    <span className="flex flex-none items-center text-xs text-text-subtle">
      <Link
        href={`/report?target=${encodeURIComponent(target)}`}
        aria-label={`${label} 신고`}
        className="inline-flex h-8 items-center px-1.5 hover:text-text-muted"
      >
        신고
      </Link>
      <span aria-hidden>·</span>
      <form action={blockAuthor}>
        <input type="hidden" name="target" value={target} />
        <button type="submit" aria-label={`${label} 작성자 차단`} className="inline-flex h-8 items-center px-1.5 hover:text-danger">
          차단
        </button>
      </form>
    </span>
  );
}

/** 신고·차단 직후 안내 */
export function SafetyNotice({ reported, blocked }: { reported?: unknown; blocked?: unknown }) {
  const text = reported ? "신고가 접수됐어요. 운영자가 확인할게요." : blocked ? "차단했어요. 이 사용자의 글과 댓글은 더 이상 보이지 않아요." : null;
  if (!text) return null;
  return (
    <p role="status" className="rounded-button bg-charcoal px-3 py-2.5 text-xs font-semibold text-surface">
      {text}
    </p>
  );
}
