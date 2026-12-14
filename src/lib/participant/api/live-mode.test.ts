import { describe, expect, it } from "vitest";
import { isLiveData, loginHref } from "./live-mode";

const SUPABASE = { NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };

describe("운영 데이터 스위치", () => {
  it("시연 모드가 꺼져 있고 Supabase 공개 설정이 있을 때만 운영 데이터", () => {
    expect(isLiveData({ ...SUPABASE, VERCEL_ENV: "production" })).toBe(true);
    expect(isLiveData({ ...SUPABASE, VERCEL_ENV: "production", MOIT_DEMO_MODE: "true" })).toBe(true); // 운영에서 시연 모드는 강제로 꺼진다
    expect(isLiveData({ ...SUPABASE, VERCEL_ENV: "preview" })).toBe(true);
    expect(isLiveData({ ...SUPABASE, VERCEL_ENV: "preview", MOIT_DEMO_MODE: "true" })).toBe(false); // 시연 Preview
    expect(isLiveData({ ...SUPABASE, NODE_ENV: "development", MOIT_DEMO_MODE: "true" })).toBe(false);
  });

  it("Supabase 설정이 없거나 비어 있으면 시연 행사·비로그인 (기존 동작)", () => {
    expect(isLiveData({ VERCEL_ENV: "production" })).toBe(false);
    expect(isLiveData({ VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" })).toBe(false);
    expect(isLiveData({ VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: SUPABASE.NEXT_PUBLIC_SUPABASE_URL })).toBe(false);
  });
});

describe("시연 안내 문구", () => {
  it("시연 모드에서만 보이고, 발표 모드·운영 데이터에서는 숨긴다", async () => {
    const { showsDemoNotice } = await import("./live-mode");
    expect(showsDemoNotice({ ...SUPABASE, VERCEL_ENV: "preview", MOIT_DEMO_MODE: "true" })).toBe(true);
    expect(showsDemoNotice({ ...SUPABASE, VERCEL_ENV: "preview", MOIT_DEMO_MODE: "true", MOIT_PRESENTATION_MODE: "true" })).toBe(false);
    expect(showsDemoNotice({ ...SUPABASE, VERCEL_ENV: "production" })).toBe(false);
  });
});

describe("주최자 화면 열기", () => {
  it("Supabase가 설정된 배포에서만 연다 (시연 Preview는 '준비 중')", async () => {
    const { organizerPagesAvailable } = await import("./live-mode");
    expect(organizerPagesAvailable({ ...SUPABASE, VERCEL_ENV: "preview", MOIT_DEMO_MODE: "true" })).toBe(true);
    expect(organizerPagesAvailable({ VERCEL_ENV: "preview", MOIT_DEMO_MODE: "true" })).toBe(false);
    expect(organizerPagesAvailable({ ...SUPABASE, VERCEL_ENV: "production" })).toBe(true);
  });
});

describe("로그인 주소", () => {
  it("내부 경로만 next로 붙인다", () => {
    expect(loginHref("/me")).toBe("/auth/login?next=%2Fme");
    expect(loginHref("/events/a b/chat")).toBe("/auth/login?next=%2Fevents%2Fa%20b%2Fchat");
    expect(loginHref()).toBe("/auth/login");
    expect(loginHref("//evil.example")).toBe("/auth/login");
    expect(loginHref("https://evil.example")).toBe("/auth/login");
  });
});
