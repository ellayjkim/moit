"use client";

import { useState } from "react";
import { submitComment } from "@/lib/participant/community/actions";

/** 댓글 입력 (300자). 서버(submitComment)가 저장하고 같은 글로 돌아온다. 연동 후에는 Codex 댓글 API로 저장한다. */
export function CommentForm({ postId, loggedIn }: { postId: string; loggedIn: boolean }) {
  const [text, setText] = useState("");
  return (
    <form
      action={submitComment}
      // 보낸 뒤 입력칸을 비운다 (FormData는 제출 순간에 이미 만들어진다)
      onSubmit={() => setTimeout(() => setText(""), 0)}
      className="sticky bottom-0 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] lg:static lg:mt-4 lg:border-0 lg:px-0"
    >
      <input type="hidden" name="postId" value={postId} />
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">댓글</span>
          <input
            name="body"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 300))}
            disabled={!loggedIn}
            maxLength={300}
            autoComplete="off"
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
