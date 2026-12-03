"use client";

import { startTransition, useActionState, useId } from "react";
import { ShieldCheck } from "lucide-react";
import { saveProfile } from "@/lib/participant/profile/actions";
import { NICKNAME_MAX, STUDENT_STATUS_OPTIONS, UNIVERSITY_MAX, type ProfileOverride } from "@/lib/participant/profile/store";

const input = "h-12 w-full rounded-button border border-line px-3 text-base outline-none focus:border-brand-purple";

/** 프로필 편집 폼. 서버(saveProfile)가 같은 규칙으로 다시 검사하고, 오류는 이 아래에 보여 준다. */
export function ProfileForm({
  profile,
  verifiedStudent,
  verifiedSchool,
  today,
}: {
  profile: ProfileOverride;
  verifiedStudent: boolean;
  verifiedSchool: string | null;
  today: string;
}) {
  const [state, action, pending] = useActionState(saveProfile, { errors: [] });
  const id = { nickname: useId(), university: useId(), birth: useId() };

  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={(e) => {
        // <form action>은 실패해도 입력을 처음 값으로 되돌리므로, 직접 보내 입력을 그대로 둔다
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id.nickname} className="text-sm font-bold">
          닉네임
        </label>
        <input
          id={id.nickname}
          name="nickname"
          defaultValue={profile.nickname}
          required
          maxLength={NICKNAME_MAX}
          autoComplete="nickname"
          className={input}
        />
        <p className="text-xs text-text-subtle">한글·영문·숫자 2~{NICKNAME_MAX}자. 이미 남긴 글·메시지의 이름은 바뀌지 않을 수 있어요.</p>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-bold">학적</legend>
        {verifiedStudent ? (
          <p className="flex items-center gap-2 rounded-button bg-lavender p-3 text-sm">
            <ShieldCheck aria-hidden size={16} className="text-brand-purple" />
            {verifiedSchool ?? "대학"} 인증 완료 · 인증된 학적은 여기서 바꿀 수 없어요
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {STUDENT_STATUS_OPTIONS.map((o) => (
              <label
                key={o.value}
                className="inline-flex h-11 cursor-pointer items-center rounded-chip border border-line px-4 text-sm font-semibold has-checked:border-charcoal has-checked:bg-brand-lime has-checked:text-charcoal"
              >
                <input type="radio" name="student_status" value={o.value} defaultChecked={profile.student_status === o.value} className="sr-only" />
                {o.label}
              </label>
            ))}
          </div>
        )}
        {!verifiedStudent && <p className="text-xs text-text-subtle">자기 신고예요. ‘대학생만’ 행사는 신청 전에 주최자가 확인할 수 있어요.</p>}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={id.university} className="text-sm font-bold">
          학교 <span className="font-normal text-text-subtle">(선택)</span>
        </label>
        <input
          id={id.university}
          name="university"
          defaultValue={profile.university ?? ""}
          maxLength={UNIVERSITY_MAX}
          placeholder="예: ○○대학교"
          className={input}
        />
        <p className="text-xs text-text-subtle">자기 신고 학교는 참여 판정에 쓰지 않아요. 특정 학교 행사는 학교 인증으로 확인해요.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={id.birth} className="text-sm font-bold">
          생년월일 <span className="font-normal text-text-subtle">· 나만 볼 수 있어요</span>
        </label>
        <input id={id.birth} name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} min="1900-01-01" max={today} className={input} />
        <p className="text-xs text-text-subtle">
          연령 제한 행사 판정에만 써요. 지울 수는 없고, 잘못 입력했다면 정정할 수 있어요(정정 기록이 남아요).
        </p>
      </div>

      {state.errors.length > 0 && (
        <ul role="alert" className="rounded-button bg-danger-bg p-3 text-sm text-danger">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-[52px] rounded-button bg-brand-lime font-bold text-charcoal ring-1 ring-inset ring-charcoal disabled:bg-surface-muted disabled:text-text-disabled disabled:ring-0"
      >
        {pending ? "저장하는 중…" : "저장하기"}
      </button>
    </form>
  );
}
