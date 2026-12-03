"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { ChartColumn, Lock, Plus, X } from "lucide-react";
import { POST_TYPES, validateDraft } from "@/lib/participant/community/build-community";
import type { PostType } from "@/lib/participant/community/demo-posts";
import { createPost, updatePost } from "@/lib/participant/community/actions";
import type { EditablePost } from "@/lib/participant/community/load-community";

const input = "w-full rounded-button border border-line px-3 outline-none focus:border-brand-purple";

/**
 * 글쓰기 (시안 06). 모든 글에 선택 투표(0~1개, 단일 선택, 선택지 2~6개, 마감 일시).
 * 화면에서 먼저 검사하고, 서버(createPost)가 같은 규칙으로 다시 검사해 저장한다. 연동 후에는 Codex 글 작성 API로 저장한다.
 */
export function ComposeForm({ loggedIn, edit }: { loggedIn: boolean; edit?: EditablePost }) {
  const [type, setType] = useState<PostType>(edit?.type ?? "plan");
  const [title, setTitle] = useState(edit?.title ?? "");
  const [body, setBody] = useState(edit?.body ?? "");
  const [withPoll, setWithPoll] = useState(edit?.poll != null);
  const [question, setQuestion] = useState(edit?.poll?.question ?? "");
  const [options, setOptions] = useState(edit?.poll?.options ?? ["", ""]);
  const [closesAt, setClosesAt] = useState(edit?.poll?.closesAt ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [server, formAction, pending] = useActionState(edit ? updatePost : createPost, { errors: [] });
  const locked = edit?.pollLocked === true;
  const [serverSeen, setServerSeen] = useState(server);
  const ids = { title: useId(), body: useId(), question: useId(), closes: useId() };

  // 서버가 돌려준 오류는 새로 받았을 때만 보여 주고, 입력을 고치면 지운다
  if (server !== serverSeen) {
    setServerSeen(server);
    setErrors(server.errors);
  }
  const reset = () => setErrors([]);

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        // 입력값을 상태로 쥐고 있어서 <form action>의 자동 초기화 대신 직접 보낸다
        e.preventDefault();
        const found = validateDraft({ title, body, poll: withPoll && !locked ? { question, options, closesAt } : null });
        setErrors(found);
        if (found.length > 0) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="withPoll" value={withPoll && !locked ? "1" : "0"} />
      {edit && <input type="hidden" name="postId" value={edit.postId} />}
      <div className="flex flex-1 flex-col gap-3 px-4 pt-4 lg:px-0">
        <div role="radiogroup" aria-label="게시판" className="flex gap-1.5">
          {POST_TYPES.map((t) => (
            <button
              key={t.code}
              type="button"
              role="radio"
              aria-checked={type === t.code}
              onClick={() => setType(t.code)}
              className={`inline-flex h-9 items-center rounded-chip px-4 text-sm font-semibold ${
                type === t.code ? "border border-charcoal bg-brand-lime text-charcoal" : "border border-line"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label htmlFor={ids.title} className="sr-only">
          제목
        </label>
        <input
          id={ids.title}
          name="title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            reset();
          }}
          maxLength={60}
          placeholder="제목"
          className={`${input} h-12 font-semibold`}
        />
        <label htmlFor={ids.body} className="sr-only">
          본문
        </label>
        <textarea
          id={ids.body}
          name="body"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            reset();
          }}
          rows={5}
          maxLength={2000}
          placeholder={type === "plan" ? "어떤 행사를 함께 만들고 싶은지 적어 주세요." : "이런 행사가 열리면 올지 물어보세요."}
          className={`${input} py-3 leading-relaxed`}
        />

        {locked && edit?.poll ? (
          <section aria-label="투표 (수정 불가)" className="flex flex-col gap-1.5 rounded-card bg-surface-muted p-3.5">
            <span className="flex items-center gap-1.5 text-sm font-bold">
              <Lock aria-hidden size={14} />
              {edit.poll.question}
            </span>
            <ul className="flex flex-wrap gap-1">
              {edit.poll.options.map((o) => (
                <li key={o} className="inline-flex h-7 items-center rounded-chip bg-surface px-2.5 text-xs font-semibold text-text-muted">
                  {o}
                </li>
              ))}
            </ul>
            <p className="text-xs text-text-subtle">투표가 시작됐거나 마감돼서 질문·선택지·마감 일시는 고칠 수 없어요.</p>
          </section>
        ) : !withPoll ? (
          <button
            type="button"
            onClick={() => setWithPoll(true)}
            className="flex h-11 items-center justify-center gap-1.5 rounded-button border border-dashed border-text-disabled text-sm font-semibold text-brand-purple"
          >
            <ChartColumn aria-hidden size={16} />
            투표 추가 (선택)
          </button>
        ) : (
          <fieldset className="flex flex-col gap-2.5 rounded-card border border-line p-3.5">
            <legend className="sr-only">투표</legend>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <ChartColumn aria-hidden size={16} />
                투표 (선택)
              </span>
              <button type="button" onClick={() => setWithPoll(false)} className="text-xs text-text-subtle">
                삭제
              </button>
            </div>
            <label htmlFor={ids.question} className="sr-only">
              투표 질문
            </label>
            <input
              id={ids.question}
              name="question"
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                reset();
              }}
              maxLength={60}
              placeholder="질문 (예: 같이 행사 만들 사람 있나요?)"
              className={`${input} h-11`}
            />
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <input
                  aria-label={`선택지 ${i + 1}`}
                  name="option"
                  value={o}
                  onChange={(e) => {
                    setOptions(options.map((x, j) => (j === i ? e.target.value : x)));
                    reset();
                  }}
                  maxLength={30}
                  placeholder={`선택지 ${i + 1}`}
                  className={`${input} h-10 flex-1`}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`선택지 ${i + 1} 삭제`}
                    onClick={() => setOptions(options.filter((_, j) => j !== i))}
                    className="flex h-10 w-10 items-center justify-center rounded-chip text-text-subtle hover:bg-surface-muted"
                  >
                    <X aria-hidden size={16} />
                  </button>
                )}
              </div>
            ))}
            {options.length < 6 && (
              <button
                type="button"
                onClick={() => setOptions([...options, ""])}
                className="flex h-10 items-center justify-center gap-1 rounded-button border border-dashed border-text-disabled text-[13px] font-semibold text-brand-purple"
              >
                <Plus aria-hidden size={14} />
                선택지 추가 ({options.length}/6)
              </button>
            )}
            <label htmlFor={ids.closes} className="flex items-center justify-between gap-3 text-sm">
              마감 일시
              <input
                id={ids.closes}
                name="closesAt"
                type="datetime-local"
                value={closesAt}
                onChange={(e) => {
                  setClosesAt(e.target.value);
                  reset();
                }}
                className={`${input} h-10 w-auto`}
              />
            </label>
            <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs leading-relaxed text-text-muted">
              · 단일 선택, 선택지 2~6개
              <br />· 첫 투표가 들어오면 질문·선택지는 수정할 수 없어요
              <br />· 작성자는 투표한 사람의 닉네임과 선택을 볼 수 있어요
            </p>
          </fieldset>
        )}
        <p className="text-xs text-text-subtle">
          기획 글과 투표는 실제 행사 등록·신청 확정이 아니에요. 행사로 열려면 주최자 모드에서 따로 등록해요.
        </p>
      </div>

      <div className="sticky bottom-0 mt-4 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:px-0">
        {errors.length > 0 && (
          <ul role="alert" className="mb-2 rounded-button bg-danger-bg p-2.5 text-xs text-danger">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <button
          type="submit"
          disabled={!loggedIn || pending}
          className="flex h-[52px] w-full items-center justify-center rounded-button bg-brand-lime font-bold text-charcoal ring-1 ring-inset ring-charcoal disabled:bg-surface-muted disabled:text-text-disabled disabled:ring-0"
        >
          {!loggedIn ? "로그인하면 글을 쓸 수 있어요" : edit ? (pending ? "고치는 중…" : "수정하기") : pending ? "등록하는 중…" : "등록하기"}
        </button>
      </div>
    </form>
  );
}
