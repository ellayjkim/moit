"use client";

import { useState } from "react";

/** 댓글 입력. 저장(Codex)은 연동 전이라 제출하면 저장되지 않았다고 분명히 알린다. */
export function CommentForm({ loggedIn }: { loggedIn: boolean }) {
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setNotice("아직 댓글 저장이 연동되지 않아 등록되지 않았어요. 연동 후 실제로 등록돼요.");
      }}
      className="sticky bottom-0 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] lg:static lg:mt-4 lg:border-0 lg:px-0"
    >
      {notice && (
        <p role="status" className="mb-2 rounded-button bg-status-unknown-bg p-2.5 text-xs text-status-unknown-fg">
          {notice}
        </p>
      )}
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">댓글</span>
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, 300));
              setNotice(null);
            }}
            disabled={!loggedIn}
            placeholder={loggedIn ? "댓글 남기기" : "로그인하면 댓글을 남길 수 있어요"}
            className="h-11 w-full rounded-button border border-line px-3 outline-none focus:border-brand-purple disabled:bg-surface-muted"
          />
        </label>
        <button
          type="submit"
          disabled={!loggedIn || !text.trim()}
          className="h-11 w-16 flex-none rounded-button bg-brand-lime font-bold text-charcoal ring-1 ring-inset ring-charcoal disabled:bg-surface-muted disabled:text-text-disabled disabled:ring-0"
        >
          등록
        </button>
      </div>
    </form>
  );
}
