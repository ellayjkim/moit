import { describe, expect, it } from "vitest";
import { DEMO_PERSONAS } from "@/lib/participant/demo/personas";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import type { ParticipantEvent } from "@/lib/participant/events/types";
import { evaluateEligibility } from "@/lib/shared/eligibility";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { fromApiCategory, safeUrl, toApiCategory } from "./codes";
import type { AdSummary, EventCandidate, MyProfile, PublicEvent } from "./contract";
import { judgeEvent } from "@/lib/participant/events/judge";
import { buildMeView } from "@/lib/participant/me/build-me";
import { buildCalendarView, parseCalendarQuery } from "@/lib/participant/calendar/build-calendar";
import { toKstDate } from "@/lib/shared/event-state";
import { buildEventDetailView, linkAction } from "@/lib/participant/events/build-detail";
import {
  adsFromApi,
  applicationsFromApi,
  applicationsToDemo,
  eventFromFavorite,
  eventFromRecord,
  errorText,
  parseErrorCode,
  eventFromPublic,
  eventFromCandidate,
  preferencesFromApi,
  preferencesToApi,
  reportBodyFrom,
  unwrap,
  viewerFromProfile,
} from "./map";

/** 화면 행사를 계약 형식으로 (테스트용 역변환) */
function toCandidate(e: ParticipantEvent): EventCandidate {
  return {
    id: e.id,
    title: e.title,
    start_at: e.start_at,
    status: e.status,
    category: toApiCategory(e.category),
    description: null,
    university: null,
    organizer_name: e.organizer_name ?? "",
    poster_url: e.poster.kind === "image" ? e.poster.url : null,
    end_at: e.end_at,
    end_schedule_type: e.end_schedule_type,
    venue: e.venue_name,
    address: null,
    latitude: e.latitude,
    longitude: e.longitude,
    region_code: e.region_code,
    fee: e.fee,
    eligibility: e.eligibility,
    eligible_university: e.eligible_university,
    eligibility_note: null,
    age_policy: e.age_policy,
    age_note: null,
    alcohol_age_rule_applies: e.alcohol_age_rule_applies,
    organizer_min_age: e.organizer_min_age,
    application_start_at: e.application_start_at,
    application_deadline: e.application_deadline,
    application_deadline_is_date_only: e.application_deadline_is_date_only,
    application_method: e.application_method,
    application_channel: e.application_channel,
    application_url: e.application_url,
    sns_url: e.official_url,
    source_url: null,
    capacity_limit: e.capacity_limit,
    current_count: e.current_count,
    remaining_count: e.capacity_limit !== null && e.current_count !== null ? e.capacity_limit - e.current_count : null,
    updated_at: e.updated_at ?? "2026-11-30T00:00:00+09:00",
    data_scope: e.is_demo ? "demo" : "live",
    promotion: e.promotion?.active ? { active: true, promoted_at: e.promotion.promoted_at, active_until: e.promotion.active_until } : null,
  };
}

describe("운영 API 어댑터", () => {
  it("카테고리 코드: 일일호프·주점 ↔ one_day_pub·university_pub, 왕복해도 같다", () => {
    expect(toApiCategory("day_hof")).toBe("one_day_pub");
    expect(toApiCategory("pub")).toBe("university_pub");
    expect(fromApiCategory("one_day_pub")).toBe("day_hof");
    for (const c of ["performance", "exhibition", "festival", "day_hof", "pub", "flea_market"]) expect(fromApiCategory(toApiCategory(c))).toBe(c);
    expect(toApiCategory("모르는값")).toBe("other");
  });

  it("시연 행사를 계약 형식으로 받아도 모든 시연 이용자의 F1 판정이 같다", () => {
    // 계약에 없는 '시작일 없이 접수 중 확인'·수동 마감 값을 쓰는 행사는 비교에서 뺀다 (최종 DTO에서 맞춘다)
    const events = buildMockEvents(NOW).filter((e) => !e.application_open_confirmed && !e.applications_manually_closed_at);
    expect(events.length).toBeGreaterThan(8);
    for (const e of events) {
      const mapped = eventFromCandidate(toCandidate(e));
      for (const p of DEMO_PERSONAS) {
        expect(evaluateEligibility(mapped, p.viewer, NOW), `${e.id} / ${p.id}`).toEqual(evaluateEligibility(e, p.viewer, NOW));
      }
    }
  });

  it("위험한 링크는 버리고, 포스터가 없으면 색 블록, data_scope demo는 시연 표시", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("//evil.example")).toBeNull();
    expect(safeUrl("https://instagram.com/x")).toBe("https://instagram.com/x");
    const base = toCandidate(buildMockEvents(NOW)[0]);
    const e = eventFromCandidate({ ...base, poster_url: "javascript:x", application_url: "data:text/html,x", region_code: "gangnam", data_scope: "demo" });
    expect(e.poster.kind).toBe("block");
    expect(e.application_url).toBeNull();
    expect(e.region_code).toBeNull(); // 화면이 모르는 지역은 '지역 확인 필요'
    expect(e.is_demo).toBe(true);
  });

  it("프로필 → 판정 이용자: 검증 캠퍼스 > 검증 대학, 미인증이면 대학 코드를 넘기지 않는다", () => {
    const profile: MyProfile = {
      id: "u1",
      nickname: "독수리",
      university: "연세대학교",
      student_status: "student",
      student_verified: true,
      verified_university: "연세대학교",
      verified_affiliation: { university_code: "yonsei", campus_code: "yonsei_sinchon" },
      interests: ["one_day_pub"],
      preferred_regions: ["sinchon", "gangnam"],
      preferred_max_fee: 0,
    };
    expect(viewerFromProfile(profile, "2004-05-10")).toEqual({
      student_status: "student",
      student_verified: true,
      verified_university: "yonsei_sinchon",
      birth_date: "2004-05-10",
    });
    expect(viewerFromProfile({ ...profile, verified_affiliation: { university_code: "yonsei", campus_code: null } }, null).verified_university).toBe("yonsei");
    expect(viewerFromProfile({ ...profile, student_verified: false }, null).verified_university).toBeNull();
    expect(preferencesFromApi(profile)).toEqual({ interests: ["day_hof"], preferred_regions: ["sinchon"], preferred_max_fee: 0 });
    expect(preferencesToApi({ interests: ["pub"], preferred_regions: null, preferred_max_fee: null })).toEqual({
      interests: ["university_pub"],
      preferred_regions: [],
      preferred_max_fee: null,
    });
  });

  it("신청 내역: applied_at = created_at, 취소용 신청 ID를 함께 둔다", () => {
    const [a] = applicationsFromApi([
      {
        id: "app-1",
        event_id: "ev-1",
        status: "submitted",
        created_at: "2026-12-01T10:00:00+09:00",
        updated_at: "2026-12-01T10:00:00+09:00",
        age_check_requirement: "none",
        event: { id: "ev-1", title: "t", start_at: null, status: "active", visibility: "under_review" },
      },
    ]);
    expect(a).toEqual({ id: "app-1", event_id: "ev-1", status: "submitted", applied_at: "2026-12-01T10:00:00+09:00", event_visibility: "under_review" });
  });

  it("신고 대상·오류 코드", () => {
    expect(reportBodyFrom("post:p1", "spam")).toEqual({ target_type: "community_post", target_id: "p1", reason: "spam" });
    expect(reportBodyFrom("comment:p1:c2", "abuse", "  x ".repeat(300))?.detail?.length).toBeLessThanOrEqual(500);
    expect(reportBodyFrom("chat:ev:m3", "scam")).toMatchObject({ target_type: "event_message", target_id: "m3" });
    expect(reportBodyFrom("post:", "spam")).toBeNull();
    expect(unwrap({ data: 1 })).toEqual({ ok: true, data: 1 });
    expect(unwrap({ error: { code: "CAPACITY_FULL", message: "full" } })).toEqual({ ok: false, code: "CAPACITY_FULL", text: "정원이 다 찼어요." });
    expect(errorText("NOT_OPEN_YET")).toBe("아직 신청 기간이 아니에요.");
    expect(parseErrorCode("CAPACITY_FULL")).toBe("CAPACITY_FULL");
    expect(parseErrorCode("toString")).toBeNull();
    expect(parseErrorCode(["CAPACITY_FULL"])).toBeNull();
    expect(parseErrorCode(undefined)).toBeNull();
  });
});

describe("최종 공개 DTO·광고 (운영 연동 준비)", () => {
  const base = toCandidate(buildMockEvents(NOW)[0]);
  const dto = (over: Partial<PublicEvent> = {}): PublicEvent => ({
    ...base,
    ended_at: null,
    eligibility_result: "needs_verification",
    eligibility_reasons: ["VERIFICATION_REQUIRED"],
    application: "open",
    availability: "available",
    age_check: "none",
    ...over,
  });

  it("서버 F1 판정을 그대로 쓰고 화면 계산보다 우선한다", () => {
    const e = eventFromPublic(dto());
    const anyViewer = DEMO_PERSONAS[0].viewer;
    expect(judgeEvent(e, anyViewer, NOW)).toEqual({
      result: "needs_verification",
      reasons: ["VERIFICATION_REQUIRED"],
      application: "open",
      age_check: "none",
      hidden: false,
    });
  });

  it("서버 판정이 없으면(시연 데이터) 같은 F1 모듈로 계산한다", () => {
    const e = buildMockEvents(NOW)[0];
    const viewer = DEMO_PERSONAS[1].viewer;
    expect(judgeEvent(e, viewer, NOW)).toEqual(evaluateEligibility(e, viewer, NOW));
  });

  it("실제 종료 시각과 접수 상태를 화면 행사에 옮기고, 취소·종료(접수 null)는 상세를 만들지 않는다", () => {
    expect(eventFromPublic(dto({ ended_at: "2026-12-01T00:00:00+09:00" })).ended_at).toBe("2026-12-01T00:00:00+09:00");
    expect(buildEventDetailView(eventFromPublic(dto({ application: null, availability: "unavailable" })), null, NOW)).toBeNull();
    expect(buildEventDetailView(eventFromPublic(dto({ eligibility_result: "eligible", eligibility_reasons: [] })), null, NOW)).not.toBeNull();
  });

  it("운영 행사: 서버 접수 가능 여부를 쓰고, 신청은 /apply 화면, 로그인은 /auth/login", () => {
    const open = eventFromPublic(dto({ eligibility_result: "eligible", eligibility_reasons: [] }));
    expect(open.live).toEqual({ availability: "available" });
    const view = buildEventDetailView(open, DEMO_PERSONAS[1].viewer, NOW);
    // 이 시연 행사는 신청 기간 정보가 없어 '확인 필요' — 운영이라고 따로 막지 않고 화면 판정 그대로 둔다.
    expect(view?.action.kind).toBe("check_needed");

    const closed = eventFromPublic(dto({ eligibility_result: "eligible", eligibility_reasons: [], availability: "unavailable" }));
    expect(buildEventDetailView(closed, DEMO_PERSONAS[1].viewer, NOW)?.action).toMatchObject({ kind: "unavailable", enabled: false });

    const login = { kind: "login", label: "로그인하기", enabled: true } as const;
    expect(linkAction(login, "/events/x/apply", true).href).toBe("/auth/login?next=%2Fevents%2Fx");
    expect(linkAction(login, "/events/x/apply", false).href).toBeUndefined();
    const apply = { kind: "apply", label: "참가 신청하기", enabled: true } as const;
    expect(linkAction(apply, "/events/x/apply", false)).toMatchObject({ enabled: true, href: "/events/x/apply" });
    expect(linkAction(apply, "/events/x/apply", true)).toMatchObject({ enabled: true, href: "/events/x/apply" });
  });

  it("내 신청: 취소에 쓸 신청 ID를 함께 들고 있다", () => {
    const record = {
      id: "app-1",
      event_id: "ev-1",
      status: "submitted" as const,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      age_check_requirement: "none" as const,
      event: { id: "ev-1", title: "행사", start_at: null, status: "active" as const, visibility: "published" as const },
    };
    expect(applicationsToDemo([record])).toEqual([{ id: "app-1", event_id: "ev-1", status: "submitted", applied_at: "2026-12-01T00:00:00Z" }]);
  });

  it("공개 조회에 없는 신청 행사: 요약으로 기록만 만들고 상세 링크·판정은 하지 않는다", () => {
    const record = {
      id: "app-2",
      event_id: "ev-2",
      status: "accepted" as const,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      age_check_requirement: "none" as const,
      event: { id: "ev-2", title: "검수 중으로 바뀐 행사", start_at: new Date(NOW + 5 * 86_400_000).toISOString(), status: "active" as const, visibility: "under_review" as const },
    };
    const e = eventFromRecord(record);
    expect(e).toMatchObject({ id: "ev-2", title: "검수 중으로 바뀐 행사", record_only: { visibility: "under_review" }, is_demo: false, poster: { kind: "block" } });
    const me = buildMeView({ ...DEMO_PERSONAS[1], applications: applicationsToDemo([record]) }, [e], NOW, 0);
    if (me.kind !== "member") throw new Error("member");
    const item = [...me.applications.upcoming, ...me.applications.past].find((i) => i.eventId === "ev-2");
    expect(item).toMatchObject({ href: null, note: "주최자가 행사 정보를 고치는 중이에요", canCancel: true });
  });

  it("종료돼 공개 조회에서 빠진 관심 저장 행사: 기록 전용으로 만들고 캘린더에서 다녀왔어요를 남길 수 있다", () => {
    const start = new Date(NOW - 2 * 86_400_000).toISOString();
    const day = toKstDate(NOW - 2 * 86_400_000);
    const e = eventFromFavorite({ event_id: "ev-3", created_at: "2026-12-01T00:00:00Z", event: { id: "ev-3", title: "끝난 저장 행사", start_at: start, status: "ended" } });
    expect(e).toMatchObject({ id: "ev-3", status: "ended", record_only: { visibility: "unavailable" } });
    const cal = buildCalendarView({ ...DEMO_PERSONAS[1], applications: [] }, [e], parseCalendarQuery({ month: day.slice(0, 7), date: day }, NOW), NOW, ["ev-3"], []);
    const item = cal.kind === "member" ? cal.cards.find((c) => c.eventId === "ev-3") : undefined;
    expect(item).toMatchObject({ href: null, attendance: "not_attended" });
  });

  it("광고: 끝난 광고·안전하지 않은 링크는 빼고, 이미지 배너로 바꾼다", () => {
    const ad = (over: Partial<AdSummary>): AdSummary => ({
      id: "ad-1",
      title: "제휴 브랜드",
      image_url: "https://storage.example/ad.png?token=x",
      target_url: "https://brand.example/",
      ends_at: new Date(NOW + 86_400_000).toISOString(),
      ...over,
    });
    const shown = adsFromApi(
      [ad({}), ad({ id: "ended", ends_at: new Date(NOW - 1).toISOString() }), ad({ id: "js", target_url: "javascript:alert(1)" })],
      NOW,
    );
    expect(shown.map((a) => a.id)).toEqual(["ad-1"]);
    expect(shown[0]).toMatchObject({ image_url: "https://storage.example/ad.png?token=x", link_url: "https://brand.example/", is_demo: false });
  });
});
