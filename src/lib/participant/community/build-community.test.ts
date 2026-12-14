import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import {
  buildPoll,
  buildPostDetail,
  buildPostList,
  communityHref,
  formatRelative,
  parseCommunityQuery,
  validateDraft,
} from "./build-community";
import { buildDemoPosts } from "./demo-posts";
import { parseVoteStore } from "./votes";

const posts = buildDemoPosts(NOW);
const byId = (id: string) => posts.find((p) => p.id === id)!;

describe("커뮤니티 목록", () => {
  it("탭·정렬 쿼리", () => {
    expect(parseCommunityQuery({})).toEqual({ type: "plan", sort: "new" });
    expect(parseCommunityQuery({ type: "survey", sort: "poll" })).toEqual({ type: "survey", sort: "poll" });
    expect(communityHref({ type: "survey", sort: "new" })).toBe("/community?type=survey");
  });

  it("함께 기획하기 최신순, 투표 상태·참여 수", () => {
    const list = buildPostList(posts, { type: "plan", sort: "new" }, {}, NOW);
    expect(list.map((p) => p.id)).toEqual(["post-band-collab", "post-flea-program", "post-film-screening"]);
    expect(list[1]).toMatchObject({ timeText: "어제", poll: { open: true, total: 37 }, commentCount: 3 });
    expect(list[2].poll).toEqual({ open: false, total: 52 });
  });

  it("'투표 있는 글'은 투표 없는 글을 뺀다", () => {
    const list = buildPostList(posts, { type: "survey", sort: "poll" }, {}, NOW);
    expect(list.map((p) => p.id)).not.toContain("post-survey-free");
    expect(buildPostList(posts, { type: "survey", sort: "new" }, {}, NOW)).toHaveLength(3);
  });

  it("상대 시각", () => {
    expect(formatRelative(new Date(NOW - 2 * 3_600_000).toISOString(), NOW)).toBe("2시간 전");
    expect(formatRelative("2026-11-28T10:00:00+09:00", NOW)).toBe("3일 전");
    expect(formatRelative("2026-11-01T10:00:00+09:00", NOW)).toBe("11.01");
  });
});

describe("투표 집계", () => {
  it("내 표를 포함하고, 0표는 0%", () => {
    const poll = buildPoll(byId("post-flea-program"), "photo", NOW)!;
    expect(poll.total).toBe(38);
    expect(poll.myChoice).toBe("photo");
    expect(poll.options.map((o) => [o.id, o.count, o.percent, o.mine])).toEqual([
      ["busking", 17, 45, false],
      ["class", 12, 32, false],
      ["food", 8, 21, false],
      ["photo", 1, 3, true],
    ]);
  });

  it("없는 선택지는 무시", () => {
    expect(buildPoll(byId("post-flea-program"), "nope", NOW)!.myChoice).toBeNull();
  });

  it("기간이 끝났거나 작성자가 마감하면 닫힘", () => {
    expect(buildPoll(byId("post-film-screening"), null, NOW)).toMatchObject({ open: false, closedReason: "투표 기간이 끝났어요" });
    expect(buildPoll(byId("post-survey-market-fee"), null, NOW)).toMatchObject({
      open: false,
      closedReason: "작성자가 투표를 마감했어요",
    });
  });

  it("투표 없는 글", () => {
    expect(buildPostDetail(byId("post-survey-free"), null, NOW)).toMatchObject({ poll: null, typeLabel: "사전 수요조사" });
  });
});

describe("시연용 투표 쿠키", () => {
  it("형식이 틀린 값은 버린다", () => {
    expect(parseVoteStore(undefined)).toEqual({});
    expect(parseVoteStore("not json")).toEqual({});
    expect(parseVoteStore(JSON.stringify({ student: { a: "yes", b: 3 }, x: [1] }))).toEqual({ student: { a: "yes" } });
  });
});

describe("글쓰기 검증", () => {
  const base = { title: "제목", body: "본문", poll: null };
  it("필수 항목", () => {
    expect(validateDraft(base)).toEqual([]);
    expect(validateDraft({ ...base, title: " " })).toContain("제목을 입력해 주세요.");
  });
  it("투표: 선택지 2~6개, 중복 금지, 마감 일시", () => {
    const poll = { question: "질문", options: ["A"], closesAt: "2026-12-10T23:59" };
    expect(validateDraft({ ...base, poll })).toContain("선택지는 2~6개로 만들어 주세요.");
    expect(validateDraft({ ...base, poll: { ...poll, options: ["A", "A"] } })).toContain("같은 선택지가 있어요.");
    expect(validateDraft({ ...base, poll: { ...poll, options: ["A", "B"], closesAt: "" } })).toContain("투표 마감 일시를 골라 주세요.");
    expect(validateDraft({ ...base, poll: { ...poll, options: ["A", "B", " "] } })).toEqual([]);
  });
});
