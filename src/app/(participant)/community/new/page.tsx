import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ComposeForm } from "@/components/participant/community/ComposeForm";
import { DetailTopBar } from "@/components/participant/DetailTopBar";
import { getDemoPersona } from "@/lib/participant/events/source";
import { isLiveData, PAUSED_TEXT } from "@/lib/participant/api/live-mode";
import { PausedNotice } from "@/components/participant/PausedNotice";

export const metadata: Metadata = {
  title: "글쓰기 · MOIT 커뮤니티",
};

export default function NewPostPage() {
  return (
    <>
      <div className="hidden lg:block">
        <AppHeader />
      </div>
      <DetailTopBar title="글쓰기" fallbackHref="/community" />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col lg:py-8">
        <h1 className="sr-only lg:not-sr-only lg:text-2xl lg:font-bold">글쓰기</h1>
        <Suspense fallback={null}>
          <ComposeContent />
        </Suspense>
      </main>
    </>
  );
}

async function ComposeContent() {
  if (isLiveData()) return <PausedNotice text={PAUSED_TEXT.community} className="mx-4 mt-4 lg:mx-0" />;
  const persona = await getDemoPersona();
  return <ComposeForm loggedIn={persona.viewer !== null} />;
}
