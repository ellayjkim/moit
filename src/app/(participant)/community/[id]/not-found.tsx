import Link from "next/link";
import { MessageCircleOff } from "lucide-react";

export default function PostNotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-button bg-lavender text-brand-purple">
        <MessageCircleOff aria-hidden size={24} />
      </span>
      <h1 className="text-lg font-bold">글을 찾을 수 없어요</h1>
      <p className="text-sm text-text-muted">삭제되었거나 주소가 잘못되었을 수 있어요.</p>
      <Link href="/community" className="mt-2 inline-flex h-11 items-center rounded-button bg-brand-purple px-5 text-sm font-semibold text-surface">
        커뮤니티로 가기
      </Link>
    </main>
  );
}
