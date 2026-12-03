import { describe, expect, it } from "vitest";
import { findPersona } from "@/lib/participant/demo/personas";
import { buildCanceledDemoEvent, buildMockEvents } from "@/lib/participant/events/mock-events";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { buildCalendarView, calendarHref, parseCalendarQuery } from "./build-calendar";

const events = [...buildMockEvents(NOW), buildCanceledDemoEvent(NOW)];

function view(personaId: string, month = "2026-12", date = "2026-12-01") {
  const v = buildCalendarView(findPersona(personaId), events, { month, date }, NOW);
  if (v.kind !== "member") throw new Error("member expected");
  return v;
}
const cell = (v: ReturnType<typeof view>, date: string) => v.weeks.flat().find((c) => c.date === date)!;

describe("parseCalendarQuery", () => {
  it("기본은 오늘이 있는 달·오늘, 잘못된 값은 무시", () => {
    expect(parseCalendarQuery({}, NOW)).toEqual({ month: "2026-12", date: "2026-12-01" });
    expect(parseCalendarQuery({ month: "2026-13" }, NOW)).toEqual({ month: "2026-12", date: "2026-12-01" });
    expect(parseCalendarQuery({ month: "2026-09" }, NOW)).toEqual({ month: "2026-09", date: "2026-09-01" });
    expect(parseCalendarQuery({ date: "2026-12-06" }, NOW)).toEqual({ month: "2026-12", date: "2026-12-06" });
  });
});

describe("buildCalendarView", () => {
  it("비로그인은 로그인 안내", () => {
    expect(buildCalendarView(findPersona("anon"), events, { month: "2026-12", date: "2026-12-01" }, NOW)).toEqual({ kind: "anon" });
  });

  it("2026년 12월: 화요일 시작, 5주, 오늘 표시", () => {
    const v = view("student");
    expect(v.monthLabel).toBe("2026. 12");
    expect(v.weeks).toHaveLength(5);
    expect(v.weeks[0].map((c) => c.inMonth)).toEqual([false, false, true, true, true, true, true]);
    expect(cell(v, "2026-12-01")).toMatchObject({ isToday: true, isSelected: true });
    expect(cell(v, "2026-12-06").isSunday).toBe(true);
    expect(v.prevHref).toBe(calendarHref("2026-11"));
    expect(v.nextHref).toBe(calendarHref("2027-01"));
  });

  it("점: 참여 예정·저장·취소됨·저장한 행사의 신청 마감", () => {
    const v = view("student");
    expect(cell(v, "2026-12-06").marks).toEqual(["going", "saved"]); // 밴드 공연: 신청 + 저장
    expect(cell(v, "2026-12-05").marks).toEqual(["going"]); // 일일호프 승인
    expect(cell(v, "2026-12-12").marks).toEqual(["saved", "canceled"]); // 취소된 보드게임 + 저장한 PRESS ON 기간
    expect(cell(v, "2026-12-09").marks).toEqual(["deadline"]); // 재즈 나이트 저장, 마감 12.09
    expect(cell(v, "2026-12-11").marks).toEqual(["saved"]); // PRESS ON 여러 날
    expect(cell(v, "2026-12-17").marks).toEqual(["saved"]);
    expect(cell(v, "2026-12-18").marks).toEqual([]);
  });

  it("신청과 저장이 겹치면 카드 하나", () => {
    const v = view("student", "2026-12", "2026-12-06");
    expect(v.selectedLabel).toBe("12.06 (일)");
    expect(v.cards).toHaveLength(1);
    expect(v.cards[0].badges.map((b) => b.label)).toEqual(["참여 예정", "승인 대기", "저장함"]);
    expect(v.cards[0].meta).toBe("18:00 – 21:00 · 신촌");
  });

  it("취소된 행사는 회색 카드 + 신청 요약, 링크 없음", () => {
    const card = view("student", "2026-12", "2026-12-12").cards.find((c) => c.eventId === "demo-canceled-boardgame")!;
    expect(card).toMatchObject({ tone: "canceled", href: null });
    expect(card.badges.map((b) => b.label)).toEqual(["행사 취소됨", "승인 대기"]);
    expect(card.note).toContain("내 신청 요약은 남아 있어요");
  });

  it("마감일 카드: 저장한 행사의 신청 마감 D-day", () => {
    const card = view("student", "2026-12", "2026-12-09").cards[0];
    expect(card.eventId).toBe("demo-campus-jazz");
    expect(card.badges.map((b) => b.label)).toEqual(["저장함", "신청 마감 D-8"]);
    expect(card.note).toBe("오늘이 신청 마감일이에요");
  });

  it("지난 기록: 9월로 넘기면 종료된 버스킹이 '지난 행사'로", () => {
    const v = view("student", "2026-09", "2026-09-02");
    expect(cell(v, "2026-09-02").marks).toEqual(["going"]);
    expect(v.cards[0]).toMatchObject({ eventId: "demo-street-busking", tone: "past", href: null });
    expect(v.cards[0].badges[0].label).toBe("지난 행사");
  });
});

describe("buildCalendarView — 저장 목록 반영", () => {
  it("저장을 해제하면 점과 카드에서 빠지고, 새로 저장하면 생긴다", () => {
    const persona = findPersona("student");
    const v = buildCalendarView(persona, events, { month: "2026-12", date: "2026-12-06" }, NOW, ["demo-dance-crew"]);
    if (v.kind !== "member") throw new Error();
    const marks = (d: string) => v.weeks.flat().find((c) => c.date === d)!.marks;
    expect(marks("2026-12-06")).toEqual(["going"]); // 밴드 공연: 신청만 남음
    expect(marks("2026-12-04")).toEqual(["saved"]); // 새로 저장한 댄스 공연
    expect(marks("2026-12-11")).toEqual([]); // PRESS ON 저장 해제
  });
});

describe("buildCalendarView — 다녀왔어요 (자기 기록)", () => {
  const persona = findPersona("student");
  const at = (date: string, attended: string[]) => {
    const v = buildCalendarView(persona, events, { month: date.slice(0, 7), date }, NOW, persona.saved_event_ids ?? [], attended);
    if (v.kind !== "member") throw new Error();
    return v;
  };

  it("실제 종료 처리된 행사에만 버튼이 있고, 신청했다고 자동 기록되지 않는다", () => {
    const busking = at("2026-09-02", []).cards.find((c) => c.eventId === "demo-street-busking")!;
    expect(busking.attendance).toBe("not_attended");
    expect(busking.badges.map((b) => b.label)).toContain("지난 행사");
    const band = at("2026-12-06", []).cards.find((c) => c.eventId === "demo-band-live")!;
    expect(band.attendance).toBeNull(); // 시작 전
    // 오늘 11시에 시작했지만 종료 처리 전: 예전 규칙으로 남은 기록도 '다녀왔어요'로 보이지 않는다
    const started = at("2026-12-01", ["demo-small-scenes"]).cards.find((c) => c.eventId === "demo-small-scenes")!;
    expect(started.attendance).toBeNull();
    expect(started.badges.map((b) => b.label)).not.toContain("다녀왔어요");
    const canceled = at("2026-12-12", []).cards.find((c) => c.eventId === "demo-canceled-boardgame")!;
    expect(canceled.attendance).toBeNull(); // 취소된 행사
  });

  it("표시하면 달력 점과 배지가 '다녀옴'으로 바뀐다", () => {
    const v = at("2026-09-02", ["demo-street-busking"]);
    expect(v.weeks.flat().find((c) => c.date === "2026-09-02")!.marks).toEqual(["attended"]);
    const card = v.cards.find((c) => c.eventId === "demo-street-busking")!;
    expect(card.attendance).toBe("attended");
    expect(card.badges[0]).toEqual({ label: "다녀왔어요", tone: "attended" });
  });

  it("종료 처리 전 행사의 기록은 무시한다", () => {
    const v = at("2026-12-06", ["demo-band-live"]);
    expect(v.cards.find((c) => c.eventId === "demo-band-live")!.badges.map((b) => b.label)).not.toContain("다녀왔어요");
  });
});
