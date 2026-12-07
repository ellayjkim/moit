# components/shared — 공통 UI 컴포넌트 (UI_GUIDE 기준) · 공통 관리 영역 — 수정 전 상대 담당자와 협의

## 공통 헤더·5탭 (Claude 작성, 표시 전용)

| 파일 | 내용 |
|---|---|
| `AppHeader.tsx` | `AppHeaderShell({ nav, actions, search })` — 워드마크·PC 메뉴 자리·검색·오른쪽 버튼 |
| `TabNav.tsx` | `BottomTabBar`(모바일 하단 5탭)·`DesktopTabNav`(PC 가로 메뉴), 자리 표시용 `*View` |

탭 목록·활성 판정은 `@/lib/shared/mode/mode`(`tabsFor`, `isTabActive`, `MODE_COOKIE`)에 있다.

### 주최자 화면 레이아웃에서 쓰는 법

모드 쿠키를 읽어 탭을 고르는 완성본은 참가자 쪽에 있다. 주최자 레이아웃도 그대로 import해 쓰면 된다
(쿠키가 organizer면 주최자 5탭이 나온다).

```tsx
import { Suspense } from "react";
import { AppHeader } from "@/components/participant/AppHeader";
import { ModeBottomTabBar } from "@/components/participant/ModeNav";
import { BottomTabBarView } from "@/components/shared/TabNav";

<AppHeader />
<main className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
<Suspense fallback={<BottomTabBarView tabs={null} pathname={null} />}>
  <ModeBottomTabBar />
</Suspense>
```

`ORGANIZER_PAGES_READY`(`@/lib/shared/mode/mode`)는 주최자 화면이 들어온 브랜치(`feature/participant-api-wiring`, 2026-12-07)에서 true로 켰다. 주최자 화면도 공통 `AppHeader`·`ModeBottomTabBar`로 감싸야 주최자 모드에서 5탭·모드 전환이 보인다.
로그인 연동 후 모드 판단(`@/lib/participant/mode/source` `getMode`)은 세션 이용자 기준으로 바꾼다.
