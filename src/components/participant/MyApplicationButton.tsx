import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { ApplicationStatus } from "@/lib/participant/demo/personas";

const LABEL: Record<Exclude<ApplicationStatus, "canceled">, string> = {
  submitted: "신청 완료 · 승인 대기",
  accepted: "신청 승인됨",
  rejected: "신청이 거절됐어요",
};

/** 이미 신청한 행사의 하단 버튼 → 마이 > 참가 신청 내역 */
export function MyApplicationButton({ status }: { status: Exclude<ApplicationStatus, "canceled"> }) {
  return (
    <Link
      href="/me"
      className="flex h-[52px] w-full items-center justify-center gap-1.5 rounded-button bg-lavender px-4 text-base font-bold text-brand-purple-deep"
    >
      {status !== "rejected" && <CheckCircle2 aria-hidden size={18} />}
      {LABEL[status]}
    </Link>
  );
}
