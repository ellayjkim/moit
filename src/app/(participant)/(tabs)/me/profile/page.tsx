import type { Metadata } from "next";
import { isLiveData } from "@/lib/participant/api/live-mode";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { ProfileForm } from "@/components/participant/me/ProfileForm";
import { loadProfileForm } from "@/lib/participant/me/load-me";
import { resetProfile } from "@/lib/participant/profile/actions";

export const metadata: Metadata = {
  title: "프로필 편집 · MOIT 모잇",
};

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-4 pb-8 lg:pt-8">
      <Link href="/me" className="mb-2 inline-flex h-9 items-center gap-0.5 text-sm text-text-muted">
        <ChevronLeft aria-hidden size={18} />
        마이
      </Link>
      <h1 className="text-xl font-bold lg:text-2xl">프로필 편집</h1>
      <p className="mt-1 text-sm text-text-muted">닉네임은 커뮤니티·번개팟에 보여요. 학적과 생년월일은 나만 보고, 참여 판정에만 써요.</p>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-card bg-surface-muted" aria-label="불러오는 중" />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}

async function ProfileContent() {
  const data = await loadProfileForm();
  if (!data) {
    return <p className="mt-4 rounded-card bg-lavender p-6 text-center text-sm">로그인하면 프로필을 고칠 수 있어요.</p>;
  }
  return (
    <>
      <ProfileForm {...data} />
      {!isLiveData() && (
        <form action={resetProfile} className="mt-2 flex justify-center">
          <button type="submit" className="h-10 px-3 text-xs font-semibold text-text-subtle hover:text-text">
            처음 프로필로 되돌리기
          </button>
        </form>
      )}
    </>
  );
}
