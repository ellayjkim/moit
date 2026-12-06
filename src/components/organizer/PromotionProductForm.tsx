"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Zap } from "lucide-react";
import { promotionDays } from "@/lib/organizer/promotion";
import { WorkflowSteps } from "./WorkflowSteps";

type Choice = { id: string; title: string; venue: string | null };
const steps = ["행사 선택", "홍보 신청", "홍보 진행"] as const;
const primary = "w-full rounded-button border border-charcoal bg-brand-lime px-4 py-3 font-bold text-charcoal";
const panel = "rounded-card border border-line bg-surface p-5";
const option = "flex min-w-0 cursor-pointer items-center gap-3 rounded-button border border-line p-3 has-checked:border-brand-purple has-checked:bg-lavender";

export function PromotionProductForm({ events, hasSuccess, action }: {
  events: Choice[];
  hasSuccess: boolean;
  action: (form: FormData) => void | Promise<void>;
}) {
  const [id, setId] = useState("");
  const [step, setStep] = useState(hasSuccess ? 2 : 0);
  const current = events.find((event) => event.id === id);
  return <div className="grid gap-4">
    <WorkflowSteps labels={steps} current={step} label="홍보 신청 단계" />
    {step === 2 ? <section className={panel + " text-center"}>
      <Check className="mx-auto mb-3 size-10 rounded-full bg-brand-lime p-2 text-charcoal" aria-hidden />
      <h2 className="text-xl font-bold">프리미엄 홍보 신청을 저장했어요</h2>
      <p className="mt-2 text-sm text-text-muted">현재 노출 상태와 남은 시간은 아래 홍보 내역에서 확인할 수 있어요.</p>
      <button type="button" className="mt-4 rounded-button border border-line px-4 py-2" onClick={() => setStep(0)}>다른 행사 홍보하기</button>
    </section> : <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <aside className="rounded-card bg-lavender p-5">
        <h2 className="flex items-center gap-2 font-bold text-brand-purple-deep"><Zap size={19} strokeWidth={1.8} aria-hidden /> 프리미엄 홍보</h2>
        <ul className="mt-3 grid gap-3 text-sm">
          {["홈 카테고리별 프리미엄 행사 노출", "지도 하단 행사 목록 우선 노출"].map(item =>
            <li key={item} className="flex items-start gap-2"><ArrowUpRight className="shrink-0 text-brand-purple" size={17} aria-hidden />{item}</li>)}
        </ul>
      </aside>
      {step === 0 ? <section className={panel}>
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-lg font-bold">홍보할 행사를 선택해 주세요</legend>
          {events.length ? events.map(event => <label key={event.id} className={option}>
            <input type="radio" name="promotion-event" value={event.id} checked={id === event.id}
              onChange={() => setId(event.id)} className="accent-brand-purple" />
            <span className="min-w-0 flex-1 break-words"><strong className="block">{event.title}</strong>
              {event.venue && <span className="text-sm text-text-muted">{event.venue}</span>}</span>
            <span className="shrink-0 rounded-chip bg-status-eligible-bg px-2 py-1 text-xs text-status-eligible-fg">공개 중</span>
          </label>) : <p className="text-text-muted">승인 후 공개한 홍보 가능 행사가 없어요.</p>}
        </fieldset>
        <button type="button" disabled={!current} className={primary + " mt-4 disabled:opacity-50"}
          onClick={() => setStep(1)}>홍보 기간 선택</button>
      </section> : <form action={action} className={panel + " grid gap-4"}>
        <input type="hidden" name="event_id" value={id} />
        <h2 className="text-lg font-bold">{current?.title}</h2>
        <fieldset>
          <legend className="mb-2 font-semibold">실제 홍보 활성 기간</legend>
          <div className="grid grid-cols-3 gap-2">{promotionDays.map(days => <label className={option + " justify-center"} key={days}>
            <input type="radio" name="days" className="accent-brand-purple" value={days} defaultChecked={days === 7} required />{days}일
          </label>)}</div>
        </fieldset>
        <p className="rounded-button bg-lavender p-3 text-sm">시연용 홍보 신청이며 실제 결제가 발생하지 않아요.</p>
        <label className="flex items-start gap-2 text-sm"><input name="acknowledged" type="checkbox" required className="mt-1" />
          공개·접수 상태에 따라 홍보 시간 차감이 중지되는 운영 정책에 동의합니다.</label>
        <button className={primary}>홍보 신청 또는 연장</button>
        <button type="button" className="rounded-button border border-line px-3 py-2" onClick={() => setStep(0)}>이전</button>
      </form>}
    </div>}
  </div>;
}
