import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ModeBottomTabBar } from "@/components/participant/ModeNav";
import { BottomTabBarView } from "@/components/participant/TabNav";

// 하단 탭(모바일)·가로 메뉴(PC)가 있는 개인 사용자 화면. 행사 상세 같은 집중 화면은 이 그룹 밖에 둔다.
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppHeader />
      <main className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      <Suspense fallback={<BottomTabBarView tabs={null} pathname={null} />}>
        <ModeBottomTabBar />
      </Suspense>
    </>
  );
}
