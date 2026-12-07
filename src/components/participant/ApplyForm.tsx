"use client";

import { useId, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";

/**
 * 참가 신청 확인 (UI_GUIDE 5.1).
 * 연령 제한 행사는 안내 3줄 확인 체크 전까지 버튼이 비활성이다.
 * 신청 저장(F4)은 Codex 서버 API·로그인 연동 후 연결한다. 그 전에는 저장되지 않았다고 분명히 알린다.
 */
export function ApplyForm({
  requiresAgeNotice,
  label,
  ageNotice,
}: {
  requiresAgeNotice: boolean;
  label: string;
  /** 주류 법적 기준 문구는 alcohol이 true일 때만 */
  ageNotice: { alcohol: boolean; organizerMinAge: number | null } | null;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [notice, setNotice] = useState(false);
  const checkboxId = useId();
  const ready = !requiresAgeNotice || acknowledged;

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) setNotice(true);
      }}
    >
      <div className="flex-1 px-4 lg:px-0">
        {requiresAgeNotice && (
          <section aria-labelledby="age-notice" className="rounded-card bg-lavender p-4">
            <h2 id="age-notice" className="flex items-center gap-1.5 text-[15px] font-bold text-brand-purple">
              <ShieldCheck aria-hidden size={20} />
              연령 제한 행사 안내
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-sm leading-relaxed">
              <li>※ 현장 신분증 확인 필수</li>
              <li>※ 신청 완료가 입장을 보장하지 않습니다.</li>
              {ageNotice?.alcohol && <li>※ 연령 기준은 주류 관련 법적 기준에 따릅니다.</li>}
              {ageNotice?.organizerMinAge != null && (
                <li>※ 주최자가 정한 연령 기준(만 {ageNotice.organizerMinAge}세 이상)이 있어요.</li>
              )}
            </ul>
            <p className="mt-2 text-xs text-text-muted">
              입력한 생년월일은 본인 확인이 아니에요. 정보가 다르면 마이 &gt; 내 정보에서 고쳐 주세요.
            </p>
            <label
              htmlFor={checkboxId}
              className="mt-3.5 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-brand-purple/20 pt-3"
            >
              <input
                id={checkboxId}
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => {
                  setAcknowledged(e.target.checked);
                  setNotice(false);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={`flex h-6 w-6 flex-none items-center justify-center rounded-md border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-purple ${
                  acknowledged ? "border-brand-purple bg-brand-purple text-surface" : "border-text-disabled bg-surface"
                }`}
              >
                {acknowledged && <Check size={16} strokeWidth={3} />}
              </span>
              <span className="text-sm font-semibold">위 안내 사항을 확인했습니다.</span>
            </label>
          </section>
        )}
        <p className="mt-3 text-xs text-text-subtle">승인 여부와 신청 취소는 마이 &gt; 참가 신청 내역에서 확인할 수 있어요.</p>
      </div>

      <div className="sticky bottom-0 mt-6 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:px-0">
        {notice && (
          <p role="status" className="mb-2.5 rounded-button bg-status-unknown-bg p-3 text-sm text-status-unknown-fg">
            아직 로그인·신청 저장이 연동되지 않아 신청이 저장되지 않았어요. 연동 후 실제로 신청돼요.
          </p>
        )}
        <button
          type="submit"
          disabled={!ready}
          className={`flex h-[52px] w-full items-center justify-center rounded-button text-base font-bold ${
            ready ? "bg-brand-lime text-charcoal ring-1 ring-inset ring-charcoal" : "bg-surface-muted text-text-disabled"
          }`}
        >
          {label}
        </button>
        {requiresAgeNotice && !acknowledged && (
          <p className="mt-2 text-center text-xs text-text-subtle">안내 사항을 확인하면 신청할 수 있어요</p>
        )}
      </div>
    </form>
  );
}
