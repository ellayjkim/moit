import { Check } from "lucide-react";

export function WorkflowSteps({ labels, current, label }: {
  labels: readonly string[];
  current: number;
  label: string;
}) {
  return <ol aria-label={label} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-4 text-sm">
    {labels.map((step, index) => <li key={step} aria-current={index === current ? "step" : undefined}
      className={"flex items-center gap-2 " + (index === current ? "font-semibold text-brand-purple-deep" : "text-text-muted")}>
      <span aria-hidden className={"grid size-7 shrink-0 place-items-center rounded-full font-display " +
        (index === current ? "border border-charcoal bg-brand-lime text-charcoal" :
          index < current ? "bg-brand-purple text-white" : "bg-surface-muted text-text-muted")}>
        {index < current ? <Check size={15} strokeWidth={1.8} /> : index + 1}
      </span>
      <span>{step}</span>
    </li>)}
  </ol>;
}

export const registrationSteps = ["포스터 등록", "정보 확인", "승인 요청", "행사 공개"] as const;
