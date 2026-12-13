import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Ban, ChevronLeft, UserRound } from "lucide-react";
import { getDemoPersona } from "@/lib/participant/events/source";
import { unblockAuthor } from "@/lib/participant/safety/actions";
import { loadBlockedUsers } from "@/lib/participant/safety/safety";

export const metadata: Metadata = {
  title: "차단한 사용자 · MOIT 모잇",
};

export default function BlockedPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Link href="/me" className="mb-2 inline-flex h-9 items-center gap-0.5 text-sm text-text-muted">
        <ChevronLeft aria-hidden size={18} />
        마이
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">차단한 사용자</h1>
      <p className="mt-1 text-sm text-text-muted">차단한 사용자의 번개팟 메시지와 커뮤니티 글·댓글은 나에게 보이지 않아요. 상대에게는 알리지 않아요.</p>
      <Suspense fallback={<div className="mt-4 h-40 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <BlockedList />
      </Suspense>
    </div>
  );
}

async function BlockedList() {
  await connection();
  const [persona, blocked] = await Promise.all([getDemoPersona(), loadBlockedUsers()]);
  if (!persona.viewer) {
    return <p className="mt-4 rounded-card bg-lavender p-6 text-center text-sm">로그인하면 차단한 사용자를 관리할 수 있어요.</p>;
  }
  if (blocked.length === 0) {
    return (
      <div className="mt-4 flex flex-col items-center gap-2 rounded-card border border-line px-6 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-button bg-lavender text-brand-purple">
          <Ban aria-hidden size={22} />
        </span>
        <p className="text-sm font-semibold">차단한 사용자가 없어요</p>
        <p className="text-xs text-text-subtle">번개팟 메시지의 ⋮ 메뉴나 글·댓글의 ‘차단’으로 차단할 수 있어요.</p>
      </div>
    );
  }
  return (
    <ul className="mt-3 flex flex-col">
      {blocked.map(({ key, nickname: name }) => (
        <li key={key} className="flex h-14 items-center gap-3 border-b border-line last:border-0">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-muted text-text-subtle">
            <UserRound aria-hidden size={18} />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
          <form action={unblockAuthor}>
            <input type="hidden" name="author" value={key} />
            <button type="submit" className="h-9 rounded-button border border-line px-3 text-xs font-semibold" aria-label={`${name}님 차단 해제`}>
              차단 해제
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
