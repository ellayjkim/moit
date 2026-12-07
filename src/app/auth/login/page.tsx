import { Suspense } from "react";
import { headers } from "next/headers";
import { safeReturnPath, sameOriginReturnPath } from "@/lib/supabase/auth-return";

export default function LoginPage({ searchParams }: PageProps<"/auth/login">) {
  return <Suspense fallback={<p className="p-6">로그인 화면을 불러오고 있어요.</p>}>
    <LoginForm searchParams={searchParams} />
  </Suspense>;
}

async function LoginForm({ searchParams }: Pick<PageProps<"/auth/login">, "searchParams">) {
  const [params, requestHeaders] = await Promise.all([searchParams, headers()]);
  const returnTo = safeReturnPath(params.next) ?? safeReturnPath(params.returnTo)
    ?? sameOriginReturnPath(requestHeaders.get("referer"), process.env.MOIT_AUTH_ORIGIN);
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">로그인</h1>
      <form action="/auth/github" method="post" className="mt-6">
        {returnTo && <input type="hidden" name="next" value={returnTo} />}
        <button className="rounded-button bg-brand-lime px-5 py-3 font-bold text-charcoal" type="submit">
          GitHub로 계속하기
        </button>
      </form>
    </main>
  );
}
