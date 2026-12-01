/** 개인 맞춤 필터 안내. 로그인·저장 선호(Codex) 연동 전에는 비활성으로 보여 준다. */
export function PersonalFilterCard() {
  return (
    <section aria-labelledby="personal-filter" className="rounded-card bg-lavender p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="personal-filter" className="text-sm font-bold text-brand-purple-deep">
            개인 맞춤 필터
          </h2>
          <p className="mt-1 text-xs text-text-muted">로그인하면 내 참여 조건에 맞는 행사만 볼 수 있어요.</p>
        </div>
        <span
          role="switch"
          aria-checked="false"
          aria-disabled="true"
          aria-label="개인 맞춤 필터 (로그인 후 사용 가능)"
          className="relative h-7 w-12 flex-none rounded-chip bg-line after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-surface after:content-['']"
        />
      </div>
    </section>
  );
}
