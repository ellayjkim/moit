import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ComposeForm } from "@/components/participant/community/ComposeForm";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { loadEditablePost } from "@/lib/participant/community/load-community";

export const metadata: Metadata = {
  title: "글 고치기 · MOIT 커뮤니티",
};

// 내가 쓴 글 고치기. 내 글이 아니면 찾을 수 없음으로 둔다.
export default function EditPostPage({ params }: PageProps<"/community/[id]/edit">) {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <Suspense fallback={null}>
        <EditContent params={params} />
      </Suspense>
    </>
  );
}

async function EditContent({ params }: Pick<PageProps<"/community/[id]/edit">, "params">) {
  const { id } = await params;
  const post = await loadEditablePost(id);
  if (!post) notFound();
  return (
    <>
      <DetailTopBar title="글 고치기" fallbackHref={`/community/${id}`} />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col lg:py-8">
        <h1 className="sr-only lg:not-sr-only lg:text-2xl lg:font-bold">글 고치기</h1>
        <ComposeForm loggedIn edit={post} />
      </main>
    </>
  );
}
