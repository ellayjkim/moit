import { Clock } from "lucide-react";

/** 서버 API 전이라 운영에서 막아 둔 기능 안내 (커뮤니티·번개팟 쓰기 등) */
export function PausedNotice({ text, className = "" }: { text: string; className?: string }) {
  return (
    <p role="status" className={`flex items-center gap-2 rounded-button bg-surface-muted p-3 text-sm font-semibold text-text-muted ${className}`}>
      <Clock aria-hidden size={16} className="flex-none" />
      {text}
    </p>
  );
}
