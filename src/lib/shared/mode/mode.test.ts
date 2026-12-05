import { describe, expect, it } from "vitest";
import { isTabActive, parseMode, parseTargetMode, pathAfterSwitch, tabsFor } from "./mode";

describe("모드 전환 (화면 표시용)", () => {
  it("로그인했고 쿠키가 정확히 organizer일 때만 주최자 모드", () => {
    expect(parseMode("organizer", true)).toBe("organizer");
    expect(parseMode("organizer", false)).toBe("participant");
    expect(parseMode("admin", true)).toBe("participant");
    expect(parseMode(undefined, true)).toBe("participant");
  });

  it("모드별 5탭: 커뮤니티·마이는 공용, 주최자 전용 탭은 화면 준비 여부를 따른다", () => {
    expect(tabsFor("participant").map((t) => t.label)).toEqual(["지도", "홈", "커뮤니티", "캘린더", "마이"]);
    const org = tabsFor("organizer", false);
    expect(org.map((t) => t.label)).toEqual(["대시보드", "행사 관리", "커뮤니티", "캘린더", "마이"]);
    expect(org.filter((t) => t.ready).map((t) => t.href)).toEqual(["/community", "/me"]);
    expect(tabsFor("organizer", true).every((t) => t.ready)).toBe(true);
  });

  it("탭 활성: 대시보드는 /organizer일 때만, 행사 관리는 하위 경로 포함", () => {
    expect(isTabActive("/organizer", "/organizer")).toBe(true);
    expect(isTabActive("/organizer/events/1", "/organizer")).toBe(false);
    expect(isTabActive("/organizer/events/1", "/organizer/events")).toBe(true);
    expect(isTabActive("/me/profile", "/me")).toBe(true);
    expect(isTabActive("/home", "/")).toBe(false);
  });

  it("전환 대상·이동 경로", () => {
    expect(parseTargetMode("organizer")).toBe("organizer");
    expect(parseTargetMode("x")).toBeNull();
    expect(pathAfterSwitch("participant")).toBe("/");
    expect(pathAfterSwitch("organizer", true)).toBe("/organizer");
    expect(pathAfterSwitch("organizer", false)).toBe("/me?mode=switched");
  });
});
