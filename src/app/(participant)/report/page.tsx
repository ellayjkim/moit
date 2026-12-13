import type { Metadata } from "next";
import { Suspense } from "react";
import { Flag } from "lucide-react";
import { AppHeader } from "@/components/participant/AppHeader";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { submitReport } from "@/lib/participant/safety/actions";
import { loadReport } from "@/lib/participant/safety/safety";
import { REPORT_REASONS } from "@/lib/participant/safety/store";

export const metadata: Metadata = {
  title: "신고하기 · MOIT 모잇",
  robots: { index: false },
};

const KIND_LABEL = { chat: "번개팟 메시지", post: "커뮤니티 글", comment: "댓글" } as const;

// 신고 화면 (하단 탭 없는 집중 화면). 접수·검토·숨김 처리는 운영자 화면(Codex)에서 한다.
export default function ReportPage({ searchParams }: PageProps<"/report">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={<div className="m-4 h-72 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <ReportContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReportContent({ searchParams }: Pick<PageProps<"/report">, "searchParams">) {
  const sp = await searchParams;
  const { target, persona, safety } = await loadReport(sp.target);

  if (!target) return <Notice back="/community" text="신고할 내용을 찾을 수 없어요. 이미 삭제됐을 수 있어요." />;
  if (!persona.viewer) return <Notice back={target.backHref} text="로그인하면 신고할 수 있어요." />;
  if (target.author === persona.nickname) return <Notice back={target.backHref} text="내가 쓴 내용은 신고할 수 없어요." />;
  if (target.reportedByMe || safety.reports.some((r) => r.target === target.target)) {
    return <Notice back={target.backHref} text="이미 신고한 내용이에요. 운영자가 확인할게요." />;
  }

  return (
    <>
      <DetailTopBar title="신고하기" fallbackHref={target.backHref} />
      <main className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
        <h1 className="flex items-center gap-2 text-lg font-bold">
          <Flag aria-hidden size={18} className="text-danger" />
          {KIND_LABEL[target.kind]} 신고
        </h1>
        <figure className="mt-3 rounded-card bg-surface-muted p-3">
          <figcaption className="text-xs font-bold">{target.author}</figcaption>
          <blockquote className="mt-1 line-clamp-3 text-sm break-words text-text-muted">{target.preview}</blockquote>
        </figure>

        <form action={submitReport} className="mt-4 flex flex-col gap-3">
          <input type="hidden" name="target" value={target.target} />
          <fieldset>
            <legend className="mb-2 text-sm font-bold">신고 사유</legend>
            <div className="flex flex-col gap-1.5">
              {REPORT_REASONS.map((r, i) => (
                <label
                  key={r.code}
                  className="flex h-12 cursor-pointer items-center gap-3 rounded-button border border-line px-3.5 text-sm has-checked:border-brand-purple has-checked:bg-lavender has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-brand-purple"
                >
                  <input type="radio" name="reason" value={r.code} required defaultChecked={i === 0} className="accent-brand-purple" />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-button bg-surface-muted px-3.5 text-sm">
            <input type="checkbox" name="block" className="h-4 w-4 accent-brand-purple" />
            <span>
              <span className="font-semibold">{target.author}</span>님도 차단하기
              <span className="block text-xs text-text-subtle">차단하면 이 사용자의 메시지·글·댓글이 나에게 보이지 않아요</span>
            </span>
          </label>
          <p className="text-xs text-text-subtle">신고한 내용은 나에게 바로 가려지고, 운영자가 확인해 처리해요. 신고한 사실은 상대에게 알리지 않아요.</p>
          <button type="submit" className="h-12 rounded-button bg-charcoal font-bold text-surface">
            신고하기
          </button>
        </form>
      </main>
    </>
  );
}

function Notice({ text, back }: { text: string; back: string }) {
  return (
    <>
      <DetailTopBar title="신고하기" fallbackHref={back} />
      <main className="mx-auto w-full max-w-[720px] px-4 pt-8 text-center">
        <p className="rounded-card bg-lavender p-6 text-sm">{text}</p>
      </main>
    </>
  );
}
