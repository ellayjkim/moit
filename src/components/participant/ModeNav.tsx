import { ArrowLeftRight } from "lucide-react";
import { switchMode } from "@/lib/participant/mode/actions";
import { tabsFor } from "@/lib/shared/mode/mode";
import { getMode } from "@/lib/participant/mode/source";
import { organizerPagesAvailable } from "@/lib/participant/api/live-mode";
import { BottomTabBar, DesktopTabNav } from "@/components/shared/TabNav";

// 모드 쿠키를 읽는 서버 컴포넌트들. 쿠키를 읽으므로 Suspense 안에서 쓴다.

export async function ModeBottomTabBar() {
  const { mode } = await getMode();
  return <BottomTabBar tabs={tabsFor(mode, organizerPagesAvailable())} />;
}

export async function ModeDesktopTabNav() {
  const { mode } = await getMode();
  return <DesktopTabNav tabs={tabsFor(mode, organizerPagesAvailable())} />;
}

/** 모드 전환 버튼. 로그인 전에는 비활성. variant=header는 PC 헤더용, card는 마이 화면용 */
export async function ModeSwitchButton({ variant }: { variant: "header" | "card" }) {
  const { mode, loggedIn } = await getMode();
  const target = mode === "organizer" ? "participant" : "organizer";
  const label = target === "organizer" ? "주최자 모드로 전환" : "개인 사용자 모드로 전환";
  const header = "hidden h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-chip border px-4 text-sm font-semibold lg:flex";
  const card = "flex h-14 w-full items-center gap-2 rounded-button px-4 font-bold ring-1 ring-inset ring-charcoal";

  if (!loggedIn) {
    if (variant === "card") return null;
    return (
      <span aria-disabled="true" title="로그인 후 사용할 수 있어요" className={`${header} border-line text-text-disabled`}>
        <ArrowLeftRight aria-hidden size={16} />
        주최자 모드
      </span>
    );
  }
  return (
    <form action={switchMode} className={variant === "header" ? "hidden flex-none lg:block" : undefined}>
      <input type="hidden" name="mode" value={target} />
      {variant === "header" ? (
        <button type="submit" className={`${header} border-line text-text hover:bg-surface-muted`} aria-label={label}>
          <ArrowLeftRight aria-hidden size={16} />
          {target === "organizer" ? "주최자 모드" : "개인 사용자 모드"}
        </button>
      ) : (
        <button
          type="submit"
          className={`${card} ${target === "organizer" ? "bg-brand-lime text-charcoal" : "bg-surface text-charcoal"}`}
        >
          <ArrowLeftRight aria-hidden size={18} />
          <span className="flex-1 text-left">{label}</span>
        </button>
      )}
    </form>
  );
}
