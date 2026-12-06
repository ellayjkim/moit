import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { completeProfile, getSession } from "@/lib/supabase/g1";

async function save(form: FormData) {
  "use server";
  const nickname = form.get("nickname");
  const birthDate = form.get("birth_date");
  if (typeof nickname !== "string" || typeof birthDate !== "string") redirect("/auth/complete?error=input");
  const result = await completeProfile(nickname, birthDate, true);
  if ("error" in result) redirect("/auth/complete?error=profile");
  redirect("/organizer");
}

export default function CompleteProfilePage({ searchParams }: PageProps<"/auth/complete">) {
  return (
    <Suspense fallback={<p className="p-6">프로필을 확인하고 있어요.</p>}>
      <CompleteProfileForm searchParams={searchParams} />
    </Suspense>
  );
}

async function CompleteProfileForm({ searchParams }: Pick<PageProps<"/auth/complete">, "searchParams">) {
  await connection();
  const [session, params] = await Promise.all([getSession(), searchParams]);
  if ("error" in session || !session.data) redirect("/auth/login");
  if (session.data.profile_complete) redirect("/organizer");
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">프로필 완성</h1>
      {params.error && <p className="mt-3 text-danger" role="alert">입력값을 확인한 뒤 다시 시도해 주세요.</p>}
      <form action={save} className="mt-6 flex flex-col gap-4">
        <label>닉네임<input name="nickname" required maxLength={40} className="mt-1 block w-full rounded-button border p-2" /></label>
        <label>생년월일<input name="birth_date" type="date" required className="mt-1 block w-full rounded-button border p-2" /></label>
        <button className="rounded-button bg-brand-lime px-5 py-3 font-bold text-charcoal">저장하고 계속하기</button>
      </form>
    </main>
  );
}
