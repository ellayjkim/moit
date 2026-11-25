// 임시 홈 페이지 (공통 파일).
// 데이터 규격·UI_GUIDE 확정 후 홈 화면은 src/app/(participant)/page.tsx 로 옮기고 이 파일은 삭제한다.
export default function Page() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-3xl font-bold">MOIT 모잇</h1>
      <p className="text-base opacity-70">새로운 발견이 새로운 만남으로.</p>
      <p className="text-sm opacity-50">공통 개발 환경 구축 완료 · 기능 개발 준비 중</p>
    </main>
  );
}
