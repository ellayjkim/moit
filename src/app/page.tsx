// 임시 홈 페이지 (공통 파일).
// 기능 개발이 시작되면 지도 홈(/)은 src/app/(participant)/page.tsx 로 옮기고 이 파일은 삭제한다.
import Image from "next/image";

export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <Image
        src="/brand/moit-logo-full.svg"
        alt="MOIT 모잇 — 재미는 지금, 너 주변에 있어"
        width={1221}
        height={637}
        priority
        unoptimized
        className="h-auto w-64"
      />
      <p className="rounded-chip bg-surface-muted px-4 py-2 text-sm text-text-muted">
        공통 개발 환경 구축 완료 · 기능 개발 준비 중
      </p>
    </main>
  );
}
