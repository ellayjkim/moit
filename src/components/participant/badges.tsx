// 판정·홍보·광고·시연용 배지 (UI_GUIDE 4장). 색만으로 상태를 전달하지 않도록 아이콘과 글자를 함께 쓴다.
// Codex 화면과 함께 쓰게 되면 src/components/shared 로 옮긴다(협의 후).
import { Check, CircleHelp, ShieldCheck, X } from "lucide-react";
import type { EligibilityResult } from "@/lib/shared/eligibility/types";

const base = "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-semibold whitespace-nowrap";

const RESULT_BADGE: Record<EligibilityResult, { label: string; className: string; Icon: typeof Check }> = {
  eligible: { label: "참여 가능", className: "bg-status-eligible-bg text-status-eligible-fg", Icon: Check },
  unknown: { label: "확인 필요", className: "bg-status-unknown-bg text-status-unknown-fg", Icon: CircleHelp },
  needs_verification: {
    label: "인증 시 참여 가능",
    className: "bg-status-verify-bg text-status-verify-fg ring-1 ring-inset ring-brand-purple",
    Icon: ShieldCheck,
  },
  ineligible: { label: "참여 불가", className: "bg-status-ineligible-bg text-status-ineligible-fg", Icon: X },
};

export function EligibilityBadge({ result }: { result: EligibilityResult }) {
  const { label, className, Icon } = RESULT_BADGE[result];
  return (
    <span className={`${base} ${className}`}>
      <Icon aria-hidden size={12} strokeWidth={2.25} />
      {label}
    </span>
  );
}

/** 접수 상태 라벨 — 회색, 판정 배지와 섞지 않는다 */
export function ApplicationStateLabel({ label }: { label: string }) {
  return <span className={`${base} bg-surface-muted text-text-muted`}>{label}</span>;
}

export function PromotionBadge() {
  return <span className={`${base} bg-brand-purple text-surface`}>홍보</span>;
}

export function AdBadge() {
  return <span className={`${base} border border-line bg-surface text-text-muted`}>광고</span>;
}

/** 시연용 가상 데이터 / 내부 확인용 실제 데이터 — 공개 실제 행사와 구분 */
export function DemoBadge({ label = "시연용" }: { label?: string | null }) {
  return <span className={`${base} bg-charcoal text-brand-lime`}>{label ?? "시연용"}</span>;
}
