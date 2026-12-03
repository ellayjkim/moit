import { describe, expect, it } from "vitest";
import { buildEventDetailView } from "@/lib/participant/events/build-detail";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { buildHomeView } from "@/lib/participant/home/build-home";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { DEFAULT_PERSONA, DEMO_PERSONAS, findPersona } from "./personas";

const events = buildMockEvents(NOW);
const byId = (id: string) => events.find((e) => e.id === id)!;
const ALL = { category: null, region: null, q: "", filterOn: false };

function detail(personaId: string, eventId: string) {
  return buildEventDetailView(byId(eventId), findPersona(personaId).viewer, NOW);
}

describe("시연용 이용자", () => {
  it("알 수 없는 값은 비로그인으로", () => {
    expect(findPersona("hacker")).toBe(DEFAULT_PERSONA);
    expect(findPersona(undefined).viewer).toBeNull();
    expect(new Set(DEMO_PERSONAS.map((p) => p.id)).size).toBe(DEMO_PERSONAS.length);
  });

  it("공대 일일호프(주류): 비로그인 확인 필요 → 성인은 조건부 신청 → 만 18세는 숨김", () => {
    expect(detail("anon", "demo-engineering-hof")).toMatchObject({ result: "unknown", action: { kind: "check_needed" } });
    expect(detail("student", "demo-engineering-hof")).toMatchObject({
      result: "eligible",
      onsiteIdCheck: true,
      action: { kind: "conditional_apply", requiresAgeNotice: true },
    });
    expect(detail("minor", "demo-engineering-hof")).toBeNull();
    const minorHome = buildHomeView(events, findPersona("minor").viewer, ALL, NOW);
    const ids = [...minorHome.main, ...minorHome.ineligible, ...minorHome.directUnknown].map((c) => c.id);
    expect(ids).not.toContain("demo-engineering-hof");
  });

  it("연세대 데모데이(특정 학교): 비로그인 로그인하기 → 미인증 인증 필요 → 연세대 인증 참여 가능 → 일반인 참여 불가", () => {
    expect(detail("anon", "demo-yonsei-seminar")?.action.kind).toBe("login");
    expect(detail("student", "demo-yonsei-seminar")).toMatchObject({
      result: "needs_verification",
      action: { kind: "verification_pending" },
    });
    expect(detail("yonsei", "demo-yonsei-seminar")).toMatchObject({ result: "eligible", action: { kind: "apply" } });
    expect(detail("non_student", "demo-yonsei-seminar")).toMatchObject({
      result: "ineligible",
      reasons: [{ tone: "ineligible", text: "대학생만 참여할 수 있어요" }],
    });
  });

  it("누구나 참여 가능한 행사는 이용자와 관계없이 참여 가능", () => {
    for (const p of DEMO_PERSONAS) {
      expect(detail(p.id, "demo-band-live")?.result).toBe("eligible");
    }
  });
});

describe("시연 모드 스위치 (서버 설정)", async () => {
  const { isDemoMode } = await import("./demo-mode");
  it("MOIT_DEMO_MODE가 정확히 'true'일 때만 켜진다", () => {
    expect(isDemoMode({ MOIT_DEMO_MODE: "true" })).toBe(true);
    expect(isDemoMode({})).toBe(false);
    expect(isDemoMode({ MOIT_DEMO_MODE: "1" })).toBe(false);
    expect(isDemoMode({ NEXT_PUBLIC_MOIT_DEMO_MODE: "true" })).toBe(false);
  });

  it("Vercel Production 배포에서는 값과 관계없이 꺼진다 (Preview·로컬은 값대로)", () => {
    expect(isDemoMode({ MOIT_DEMO_MODE: "true", VERCEL_ENV: "production" })).toBe(false);
    expect(isDemoMode({ MOIT_DEMO_MODE: "true", VERCEL_ENV: "preview" })).toBe(true);
    expect(isDemoMode({ MOIT_DEMO_MODE: "true", NODE_ENV: "production" })).toBe(true); // 로컬 next start
  });
});
