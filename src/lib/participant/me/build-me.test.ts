import { describe, expect, it } from "vitest";
import { findPersona } from "@/lib/participant/demo/personas";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { buildMeView, summarizePreferences } from "./build-me";

const events = buildMockEvents(NOW);
const member = (id: string) => {
  const view = buildMeView(findPersona(id), events, NOW);
  if (view.kind !== "member") throw new Error("member expected");
  return view;
};

describe("buildMeView", () => {
  it("비로그인은 로그인 안내", () => {
    expect(buildMeView(findPersona("anon"), events, NOW)).toEqual({ kind: "anon" });
  });

  it("미인증 대학생: 맞춤 조건·내 정보·신청 내역", () => {
    const v = member("student");
    expect(v).toMatchObject({ nickname: "모잇러", verifiedLabel: "대학생 인증 전" });
    expect(v.preferences).toEqual({ interests: ["공연", "전시"], regions: ["신촌·이대"], budget: "20,000원 이하" });
    expect(v.info.find((i) => i.label === "대학 인증")).toMatchObject({ badge: "제공 예정" });
    expect(v.info.find((i) => i.label === "생년월일")?.value).toBe("2000.03.01");

    expect(v.applications.upcoming.map((a) => [a.eventId, a.statusLabel])).toEqual([
      ["demo-engineering-hof", "승인됨"],
      ["demo-band-live", "승인 대기"],
    ]);
    expect(v.applications.upcoming[0].note).toBe("입금 안내는 주최자가 제공해요 · 8,000원");
  });

  it("종료된 행사 신청은 지난 기록, 링크 없음", () => {
    const past = member("student").applications.past;
    expect(past).toHaveLength(1);
    expect(past[0]).toMatchObject({ eventId: "real-yuldoguk-busking", href: null, statusLabel: "종료된 행사", note: null });
  });

  it("취소된 행사 신청은 '행사 취소됨'으로 요약만 남는다", async () => {
    const { buildCanceledDemoEvent } = await import("@/lib/participant/events/mock-events");
    const view = buildMeView(findPersona("student"), [...events, buildCanceledDemoEvent(NOW)], NOW);
    if (view.kind !== "member") throw new Error();
    expect(view.applications.past.find((a) => a.eventId === "demo-canceled-boardgame")).toMatchObject({
      statusLabel: "행사 취소됨",
      note: "주최자가 행사를 취소했어요",
      href: null,
    });
  });

  it("연세대 인증 학생: 인증 표시, 거절된 신청", () => {
    const v = member("yonsei");
    expect(v.verifiedLabel).toBe("연세대학교 인증");
    expect(v.applications.upcoming.find((a) => a.eventId === "demo-closed-pub")).toMatchObject({
      statusLabel: "거절됨",
      statusTone: "muted",
    });
    expect(v.preferences.budget).toBe("설정 안 함");
  });

  it("저장 선호 요약: 권역 전체는 권역 이름, 일부는 세부 지역, 0원은 무료만", () => {
    expect(summarizePreferences({ interests: [], preferred_regions: ["hongdae", "yeonnam"], preferred_max_fee: 0 })).toEqual({
      interests: [],
      regions: ["홍대", "연남"],
      budget: "무료만",
    });
    expect(member("minor").preferences.regions).toEqual(["홍대·합정·연남"]);
  });
});
