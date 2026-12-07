import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ModeBottomTabBar } from "@/components/participant/ModeNav";
import { BottomTabBarView } from "@/components/shared/TabNav";

export default function OrganizerLayout({ children }: { children: ReactNode }) {
  return <>
    <AppHeader />
    <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
    <Suspense fallback={<BottomTabBarView tabs={null} pathname={null} />}>
      <ModeBottomTabBar />
    </Suspense>
  </>;
}
