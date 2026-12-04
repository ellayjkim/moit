import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { listAdminAds, saveAd } from "@/lib/organizer/ads";
import { kstFormValue } from "@/lib/organizer/event-form";
import { card, primary } from "@/components/organizer/OrganizerFrame";

async function save(id: string | null, form: FormData) {
  "use server";
  const ok = await saveAd(id, form).catch(() => false);
  redirect(ok ? "/admin/ads" : "/admin/ads?error=save");
}

export default function AdminAds({ searchParams }: PageProps<"/admin/ads">) {
  return <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
    <h1 className="text-3xl font-bold">브랜드 광고 관리</h1>
    <Suspense fallback={<p>광고를 불러오고 있어요.</p>}><Forms searchParams={searchParams} /></Suspense>
  </main>;
}

async function Forms({ searchParams }: Pick<PageProps<"/admin/ads">, "searchParams">) {
  await connection();
  const ads = await listAdminAds();
  if (!ads) return <p>관리자 계정으로 접속해 주세요.</p>;
  return <>
    {(await searchParams).error && <p role="alert">저장하지 못했어요. 이미지, HTTPS 링크, 노출 기간을 확인해 주세요.</p>}
    {[null, ...ads].map((ad) => <form key={ad?.id ?? "new"} action={save.bind(null, ad?.id ?? null)} className={card + " grid gap-3"}>
      <h2 className="font-bold">{ad?.title ?? "광고 등록"}</h2>
      <label>광고 제목 <input className="block w-full rounded border p-2" name="title" maxLength={120} required defaultValue={ad?.title} /></label>
      <label>연결 URL (HTTPS) <input className="block w-full rounded border p-2" type="url" name="target_url" required defaultValue={ad?.target_url} /></label>
      <label>노출 시작 (KST) <input className="block rounded border p-2" type="datetime-local" name="starts_at" required defaultValue={ad && kstFormValue(ad.starts_at) || undefined} /></label>
      <label>노출 종료 (KST) <input className="block rounded border p-2" type="datetime-local" name="ends_at" required defaultValue={ad && kstFormValue(ad.ends_at) || undefined} /></label>
      <label>광고 이미지 <input className="block w-full" type="file" name="image" accept="image/jpeg,image/png,image/webp" required={!ad} /></label>
      <label><input type="checkbox" name="is_active" defaultChecked={ad?.is_active} /> 활성화</label>
      <button className={primary}>광고 저장</button>
    </form>)}
  </>;
}
