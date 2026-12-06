export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">로그인</h1>
      <form action="/auth/github" method="post" className="mt-6">
        <button className="rounded-button bg-brand-lime px-5 py-3 font-bold text-charcoal" type="submit">
          GitHub로 계속하기
        </button>
      </form>
    </main>
  );
}
