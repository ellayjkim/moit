import { Suspense } from "react";
import { AppHeaderShell } from "@/components/shared/AppHeader";
import { DesktopTabNavView } from "@/components/shared/TabNav";
import { DemoPersonaMenu } from "./DemoPersonaMenu";
import { ModeDesktopTabNav, ModeSwitchButton } from "./ModeNav";

/** 모드를 읽어 채운 공통 헤더. 개인 사용자 화면과 주최자 화면 레이아웃 모두 이걸 쓰면 된다 */
export function AppHeader() {
  return (
    <AppHeaderShell
      nav={
        <Suspense fallback={<DesktopTabNavView tabs={null} pathname={null} />}>
          <ModeDesktopTabNav />
        </Suspense>
      }
      actions={
        <>
          <Suspense fallback={null}>
            <DemoPersonaMenu />
          </Suspense>
          <Suspense fallback={null}>
            <ModeSwitchButton variant="header" />
          </Suspense>
        </>
      }
    />
  );
}
