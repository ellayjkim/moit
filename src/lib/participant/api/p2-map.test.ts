import { describe, expect, it } from "vitest";
import { buildPostDetail } from "@/lib/participant/community/build-community";
import { buildChatView } from "@/lib/participant/chat/build-chat";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { NOW, VIEWERS } from "@/lib/shared/eligibility/test-fixtures";
import type { CommentDto, CommunityPostDto, EventMessageDto } from "./p2-contract";
import {
  categoryFromApi,
  categoryToApi,
  LIVE_ME,
  mergeMessages,
  messageFromApi,
  postFromApi,
  postInputToApi,
  postListItemFromApi,
} from "./p2-map";

const iso = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();
const author = (nickname: string, mine = false) => ({ nickname, verified_student: false, mine });

function comment(id: string, patch: Partial<CommentDto> = {}): CommentDto {
  return { id, author: author("댓글러"), body: "좋아요", state: "visible", reported_by_me: false, created_at: iso(10), ...patch };
}

function postDto(patch: Partial<CommunityPostDto> = {}): CommunityPostDto {
  return {
    id: "p1",
    category: "demand_survey",
    title: "겨울 공연 수요조사",
    body: "본문",
    author: author("기획자", true),
    created_at: iso(60),
    edited_at: null,
    comment_count: 1,
    data_scope: "real",
    poll: {
      id: "poll1",
      question: "가격은?",
      closes_at: new Date(NOW + 86_400_000).toISOString(),
      closed_at: null,
      open: true,
      total_votes: 5,
      options: [
        { id: "b", label: "1만원", sort_order: 2, votes: 2 },
        { id: "a", label: "5천원", sort_order: 1, votes: 3 },
      ],
      my_option_id: "a",
      locked: true,
    },
    comments: [comment("c1")],
    ...patch,
  };
}

describe("P2 변환 — 커뮤니티", () => {
  it("카테고리 코드를 양방향으로 바꾼다", () => {
    expect(categoryFromApi("planning")).toBe("plan");
    expect(categoryFromApi("demand_survey")).toBe("survey");
    expect(categoryToApi("plan")).toBe("planning");
    expect(categoryToApi("survey")).toBe("demand_survey");
  });

  it("목록 카드: 서버 집계를 그대로 쓴다", () => {
    const d = postDto();
    const item = postListItemFromApi(
      { id: d.id, category: d.category, title: d.title, author: d.author, created_at: d.created_at, edited_at: null, comment_count: 1, data_scope: "real", excerpt: "본문", poll: { open: true, total_votes: 5 } },
      NOW,
    );
    expect(item).toMatchObject({ id: "p1", href: "/community/p1", author: "기획자", poll: { open: true, total: 5 }, commentCount: 1, timeText: "1시간 전" });
  });

  it("상세: 서버 집계(내 표 포함)가 화면 집계와 같게 나온다", () => {
    const { post, myChoice, pollLocked } = postFromApi(postDto());
    expect(myChoice).toBe("a");
    expect(pollLocked).toBe(true);
    expect(post.poll?.options.map((o) => o.id)).toEqual(["a", "b"]); // sort_order 순
    const view = buildPostDetail(post, myChoice, NOW, [], LIVE_ME);
    expect(view.poll?.total).toBe(5);
    expect(view.poll?.options.map((o) => o.count)).toEqual([3, 2]);
    expect(view.poll?.myChoice).toBe("a");
    expect(view.mine).toBe(true);
    expect(view.typeLabel).toBe("사전 수요조사");
  });

  it("작성자 마감·수정됨·운영 글을 옮긴다", () => {
    const dto = postDto({ edited_at: iso(5), author: author("남", false) });
    dto.poll = { ...dto.poll!, closed_at: iso(1), open: false, my_option_id: null };
    const { post } = postFromApi(dto);
    expect(post.poll?.closed_by_author).toBe(true);
    expect(post.edited_at).toBe(iso(5));
    expect(post.is_demo).toBe(false);
    expect(post.persona_id).toBeUndefined();
    expect(buildPostDetail(post, null, NOW, [], LIVE_ME).poll?.closedReason).toBe("작성자가 투표를 마감했어요");
  });

  it("댓글: 지운·숨긴 것은 빼고, 내가 신고한 것은 나에게만 가린다", () => {
    const { post, reportedCommentIds } = postFromApi(
      postDto({
        comments: [
          comment("c1", { author: author("나", true) }),
          comment("c2", { state: "deleted", body: null }),
          comment("c3", { state: "hidden", body: null }),
          comment("c4", { reported_by_me: true }),
        ],
      }),
    );
    expect(post.comments.map((c) => c.id)).toEqual(["c1", "c4"]);
    expect(reportedCommentIds).toEqual(["c4"]);
    const view = buildPostDetail(post, null, NOW, reportedCommentIds, LIVE_ME);
    expect(view.comments).toMatchObject([{ id: "c1", mine: true }, { id: "c4", body: null, mine: false }]);
  });

  it("투표 없는 글", () => {
    const { post, myChoice, pollLocked } = postFromApi(postDto({ poll: null }));
    expect(post.poll).toBeNull();
    expect(myChoice).toBeNull();
    expect(pollLocked).toBe(false);
  });

  it("글쓰기 → 작성 요청 (투표는 있을 때만)", () => {
    expect(postInputToApi({ type: "plan", title: "t", body: "b", poll: null })).toEqual({ category: "planning", title: "t", body: "b" });
    expect(
      postInputToApi({ type: "survey", title: "t", body: "b", poll: { question: "q", options: ["x", "y"], closes_at: "2026-12-20T14:59:00.000Z" } }),
    ).toEqual({ category: "demand_survey", title: "t", body: "b", poll: { question: "q", options: ["x", "y"], closes_at: "2026-12-20T14:59:00.000Z" } });
  });
});

describe("P2 변환 — 번개팟", () => {
  const msg = (id: string, minutesAgo: number, patch: Partial<EventMessageDto> = {}): EventMessageDto => ({
    id,
    event_id: "e1",
    author: author("참가자"),
    body: `메시지 ${id}`,
    state: "visible",
    reported_by_me: false,
    created_at: iso(minutesAgo),
    ...patch,
  });

  it("삭제·숨김·신고·내 메시지를 화면 표시로 옮긴다", () => {
    const event = buildMockEvents(NOW).find((e) => e.id === "demo-band-live")!;
    const messages = [
      msg("m1", 30, { author: author("나", true) }),
      msg("m2", 20, { state: "deleted", body: null }),
      msg("m3", 10, { state: "hidden", body: null }),
      msg("m4", 5, { reported_by_me: true }),
    ].map(messageFromApi);
    const view = buildChatView(event, VIEWERS.U, messages, NOW, LIVE_ME);
    const shown = view?.days.flatMap((d) => d.messages) ?? [];
    expect(shown.map((m) => [m.id, m.mine, m.body === null, m.placeholder])).toEqual([
      ["m1", true, false, null],
      ["m2", false, true, "작성자가 삭제한 메시지예요"],
      ["m3", false, true, "신고로 숨겨진 메시지예요"],
      ["m4", false, true, "신고한 메시지예요. 운영자가 확인할게요"],
    ]);
    expect(view?.messageCount).toBe(2);
  });

  it("재조회 결과를 ID로 합치고 시간순으로 둔다", () => {
    const current = [msg("m1", 30), msg("m2", 20)].map(messageFromApi);
    const incoming = [msg("m3", 10), msg("m2", 20, { state: "deleted", body: null })].map(messageFromApi);
    const merged = mergeMessages(current, incoming);
    expect(merged.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    expect(merged[1].deleted).toBe(true);
  });
});
