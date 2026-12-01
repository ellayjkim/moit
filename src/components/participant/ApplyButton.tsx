import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { ApplyAction } from "@/lib/shared/eligibility";

const base =
  "flex h-[52px] w-full items-center justify-center gap-1.5 rounded-button px-4 text-base font-bold";
const primary = `${base} bg-brand-lime text-charcoal ring-1 ring-inset ring-charcoal`;
const secondary = `${base} bg-brand-purple text-surface`;
const disabled = `${base} bg-surface-muted text-text-disabled`;

/** F1 getApplyAction 결과를 버튼으로. 비활성은 회색 + 사유 문구. */
export function ApplyButton({ action }: { action: ApplyAction }) {
  if (!action.enabled) {
    return (
      <span role="button" aria-disabled="true" className={disabled}>
        {action.label}
      </span>
    );
  }

  const external = action.href?.startsWith("http");
  const style = action.kind === "apply" || action.kind === "conditional_apply" || action.kind === "external_apply" ? primary : secondary;

  if (action.href && external) {
    return (
      <a href={action.href} target="_blank" rel="noopener noreferrer" className={style}>
        {action.label}
        <ExternalLink aria-hidden size={16} />
      </a>
    );
  }
  if (action.href) {
    return (
      <Link href={action.href} className={style}>
        {action.label}
      </Link>
    );
  }
  // 로그인하기: 로그인 화면(Codex)이 준비되면 연결한다.
  return (
    <span role="button" aria-disabled="true" title="로그인 기능 연동 예정" className={style}>
      {action.label}
    </span>
  );
}
