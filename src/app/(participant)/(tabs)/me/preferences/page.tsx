import type { Metadata } from "next";
import { isLiveData } from "@/lib/participant/api/live-mode";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Check, ChevronLeft } from "lucide-react";
import { CATEGORIES, REGION_GROUPS, REGIONS } from "@/lib/participant/codes";
import { loadPreferences } from "@/lib/participant/me/load-me";
import { resetPreferences, savePreferences } from "@/lib/participant/preferences/actions";
import { FEE_OPTIONS } from "@/lib/participant/preferences/store";

export const metadata: Metadata = {
  title: "맞춤 조건 수정 · MOIT 모잇",
};

export default function PreferencesPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Link href="/me" className="mb-2 inline-flex h-9 items-center gap-0.5 text-sm text-text-muted">
        <ChevronLeft aria-hidden size={18} />
        마이
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">내 맞춤 조건</h1>
      <p className="mt-1 text-sm text-text-muted">맞춤 필터를 켜면 이 조건에 맞는 행사만 보여 줘요. 참여 대상·연령 판정과는 별개예요.</p>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <PreferencesForm />
      </Suspense>
    </div>
  );
}

async function PreferencesForm() {
  const saved = await loadPreferences();
  if (!saved) {
    return <p className="mt-4 rounded-card bg-lavender p-6 text-center text-sm">로그인하면 맞춤 조건을 저장할 수 있어요.</p>;
  }
  const interests = new Set(saved.interests ?? []);
  const regions = new Set(saved.preferred_regions ?? []);

  return (
    <form action={savePreferences} className="mt-4 flex flex-col gap-3">
      <Section title="관심 분야" hint="여러 개 고를 수 있어요. 고르지 않으면 전체예요.">
        {CATEGORIES.map((c) => (
          <Choice key={c.code} type="checkbox" name="interest" value={c.code} defaultChecked={interests.has(c.code)}>
            {c.label}
          </Choice>
        ))}
      </Section>

      <Section title="선호 지역" hint="고르지 않으면 전체 지역이에요.">
        {REGION_GROUPS.map((g) => (
          <fieldset key={g.code} className="w-full">
            <legend className="mb-1.5 text-xs font-semibold text-text-subtle">{g.label}</legend>
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.filter((r) => r.group === g.code).map((r) => (
                <Choice key={r.code} type="checkbox" name="region" value={r.code} defaultChecked={regions.has(r.code)}>
                  {r.label}
                </Choice>
              ))}
            </div>
          </fieldset>
        ))}
      </Section>

      <Section title="예산" hint="참가비가 아직 정해지지 않은 행사는 ‘확인 필요’로 따로 보여요.">
        {FEE_OPTIONS.map((o) => (
          <Choice
            key={o.label}
            type="radio"
            name="fee"
            value={o.value === null ? "" : String(o.value)}
            defaultChecked={saved.preferred_max_fee === o.value}
          >
            {o.label}
          </Choice>
        ))}
      </Section>

      <div className="mt-2 flex gap-2">
        {!isLiveData() && (
          <button
            type="submit"
            formAction={resetPreferences}
            formNoValidate
            className="h-12 flex-none rounded-button border border-line px-4 text-sm font-semibold text-text-muted"
          >
            처음 조건으로
          </button>
        )}
        <button type="submit" className="h-12 flex-1 rounded-button bg-brand-purple font-bold text-surface">
          저장하기
        </button>
      </div>
    </form>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line p-4">
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="mt-0.5 mb-3 text-xs text-text-subtle">{hint}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  );
}

/** JS 없이 동작하는 칩 모양 체크박스·라디오. 선택 상태는 색과 체크 아이콘으로 함께 보여 준다. */
function Choice({
  type,
  name,
  value,
  defaultChecked,
  children,
}: {
  type: "checkbox" | "radio";
  name: string;
  value: string;
  defaultChecked: boolean;
  children: ReactNode;
}) {
  return (
    <label className="group inline-flex h-10 cursor-pointer items-center gap-1 rounded-chip border border-line px-3.5 text-sm font-semibold text-text-muted has-checked:border-brand-purple has-checked:bg-lavender has-checked:text-brand-purple-deep has-focus-visible:ring-2 has-focus-visible:ring-brand-purple">
      <input type={type} name={name} value={value} defaultChecked={defaultChecked} className="sr-only" />
      <Check aria-hidden size={14} className="hidden group-has-checked:block" />
      {children}
    </label>
  );
}
