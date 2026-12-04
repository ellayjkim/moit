import { Suspense } from "react";
import { connection } from "next/server";
import { EventEditor } from "@/components/organizer/EventEditor";
import { OrganizerError, OrganizerFrame } from "@/components/organizer/OrganizerFrame";
import { getCatalog, getSession } from "@/lib/supabase/g1";

export default function NewEventPage() {
  return <OrganizerFrame title="행사 등록">
    <p className="text-sm text-text-muted">포스터 분석을 사용하거나 바로 행사 정보를 입력할 수 있어요.</p>
    <Suspense fallback={<p>등록 양식을 불러오고 있어요.</p>}><Editor /></Suspense>
  </OrganizerFrame>;
}

async function Editor() {
  await connection();
  const [session, catalog] = await Promise.all([getSession(), getCatalog()]);
  if ("error" in session) return <OrganizerError code={session.error.code} />;
  if (!session.data) return <OrganizerError code="UNAUTHENTICATED" />;
  if (!session.data.profile_complete) return <a className="text-brand-purple underline" href="/auth/complete">프로필 완성하기</a>;
  if ("error" in catalog) return <OrganizerError code={catalog.error.code} />;
  return <EventEditor universities={catalog.data.universities} regions={catalog.data.regions} />;
}
