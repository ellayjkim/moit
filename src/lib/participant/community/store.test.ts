import { describe, expect, it } from "vitest";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { buildDemoPosts } from "./demo-posts";
import {
  addComment,
  addPost,
  applyBrowserVotes,
  authorPollResults,
  decodeCommunityStore,
  DEMO_LIMITS,
  EMPTY_STORE,
  encodeCommunityStore,
  kstLocalToIso,
  mergeCommunity,
  newId,
  removeComment,
  removePost,
  type StoredComment,
  type StoredPost,
} from "./store";

const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const post = (id: string, minutes = 0, extra: Partial<StoredPost> = {}): StoredPost => ({
  id: `post-u${id}`,
  persona: "student",
  author: "모잇러",
  verified: false,
  type: "plan",
  title: `제목 ${id}`,
  body: "같이 공연 만들어요",
  created_at: iso(minutes),
  poll: null,
  ...extra,
});
const comment = (id: string, postId: string, minutes = 0, persona = "student"): StoredComment => ({
  id: `u${id}`,
  persona,
  author: persona === "student" ? "모잇러" : "독수리",
  post: postId,
  body: "저도 할래요",
  created_at: iso(minutes),
});

describe("시연용 커뮤니티 저장", () => {
  it("쿠키 조각으로 나눴다가 그대로 되돌린다 (한글 포함)", () => {
    const store = addComment(addPost(EMPTY_STORE, post("aaaa")), comment("bbbb", "post-uaaaa"));
    const { chunks } = encodeCommunityStore(store);
    expect(chunks.every((c) => /^[A-Za-z0-9_-]+$/.test(c))).toBe(true);
    expect(decodeCommunityStore(chunks)).toEqual(store);
  });

  it("깨진 값이나 형식이 틀린 항목은 버린다", () => {
    expect(decodeCommunityStore(["!!!"])).toEqual(EMPTY_STORE);
    expect(decodeCommunityStore([undefined])).toEqual(EMPTY_STORE);
    const bad = encodeCommunityStore({ posts: [post("aaaa", 0, { id: "evil" })], comments: [comment("bbbb", "javascript:")] });
    expect(decodeCommunityStore(bad.chunks)).toEqual(EMPTY_STORE);
  });

  it("용량을 넘으면 오래된 글부터 빼고, 그 글의 댓글도 정리한다", () => {
    // 압축이 잘 안 되는 글 (의사 난수 한글)
    let seed = 7;
    const hangul = () =>
      Array.from({ length: DEMO_LIMITS.body }, () => {
        seed = (seed * 1103515245 + 12345) % 2 ** 31;
        return String.fromCharCode(0xac00 + (seed % 11172));
      }).join("");
    let store = EMPTY_STORE;
    for (let i = 0; i < 12; i++) store = addPost(store, post(`p${String(i).padStart(3, "0")}`, i, { body: hangul() }));
    store = addComment(store, comment("cold", "post-up000", 0.5));
    const { chunks, store: kept } = encodeCommunityStore(store);
    expect(chunks.join("").length).toBeLessThanOrEqual(3600 * 2);
    expect(kept.posts[0].id).toBe("post-up011"); // 최신 글은 남는다
    expect(kept.posts.some((p) => p.id === "post-up000")).toBe(false);
    expect(kept.comments.some((c) => c.post === "post-up000")).toBe(false);
  });

  it("내가 쓴 글·댓글만 지운다 (글을 지우면 댓글도 함께)", () => {
    const store = addComment(addComment(addPost(EMPTY_STORE, post("aaaa")), comment("c111", "post-uaaaa")), comment("c222", "post-band-collab"));
    expect(removePost(store, "post-uaaaa", "yonsei")).toBe(store);
    expect(removePost(store, "post-uaaaa", "student")).toEqual({ posts: [], comments: [comment("c222", "post-band-collab")] });
    expect(removeComment(store, "uc222", "yonsei").comments).toHaveLength(2);
    expect(removeComment(store, "uc222", "student").comments).toHaveLength(1);
  });

  it("기본 글 사이에 새 글을 넣고, 댓글은 글마다 시간순으로 붙인다", () => {
    const base = buildDemoPosts(NOW);
    const store = addComment(addPost(EMPTY_STORE, post("aaaa", 0, { poll: { question: "올래요?", options: ["네", "아니요"], closes_at: iso(600) } })), comment("cccc", "post-band-collab", 1));
    const merged = mergeCommunity(base, store);
    const mine = merged.find((p) => p.id === "post-uaaaa")!;
    expect(mine).toMatchObject({ persona_id: "student", author: "모잇러" });
    expect(mine.poll?.options).toEqual([
      { id: "o1", label: "네", votes: 0 },
      { id: "o2", label: "아니요", votes: 0 },
    ]);
    const band = merged.find((p) => p.id === "post-band-collab")!;
    expect(band.comments.at(-1)).toMatchObject({ id: "ucccc", persona_id: "student" });
    expect(mergeCommunity(base, addComment(EMPTY_STORE, comment("dddd", "post-gone"))).flatMap((p) => p.comments).some((c) => c.id === "udddd")).toBe(false);
  });

  it("새 글의 표는 이 브라우저의 다른 이용자 표만 세고, 작성자 결과는 닉네임과 선택을 보여 준다", () => {
    const store = addPost(EMPTY_STORE, post("aaaa", 0, { poll: { question: "올래요?", options: ["네", "아니요"], closes_at: iso(600) } }));
    const merged = mergeCommunity([], store);
    const votes = { student: { "post-uaaaa": "o1" }, yonsei: { "post-uaaaa": "o2" }, freshman: { "post-uaaaa": "o2" } };
    const counted = applyBrowserVotes(merged, votes, "student")[0];
    expect(counted.poll?.options.map((o) => o.votes)).toEqual([0, 2]);
    const names: Record<string, string> = { student: "모잇러", yonsei: "독수리", freshman: "새내기" };
    expect(authorPollResults(counted, votes, (id) => names[id] ?? null)).toEqual([
      { nickname: "모잇러", choice: "네" },
      { nickname: "독수리", choice: "아니요" },
      { nickname: "새내기", choice: "아니요" },
    ]);
  });

  it("datetime-local 값은 KST로 읽고, id는 영문 소문자·숫자다", () => {
    expect(kstLocalToIso("2026-12-05T18:30")).toBe("2026-12-05T18:30:00+09:00");
    expect(kstLocalToIso("2026-12-05 18:30")).toBeNull();
    expect(newId(NOW, () => 0.5)).toMatch(/^u[a-z0-9]{5,}$/);
  });
});

describe("글 고치기·작성자 투표 마감", async () => {
  const { closePoll, editPost, hasVotesOn, isoToKstLocal, mergeCommunity, EMPTY_STORE: EMPTY, sanitizeCommunityStore } = await import("./store");
  const NOW_ISO = "2026-12-03T03:00:00.000Z";
  const base = {
    id: "post-uabcd1",
    persona: "student",
    author: "모잇러",
    verified: false,
    type: "plan" as const,
    title: "제목",
    body: "본문",
    created_at: "2026-12-03T01:00:00.000Z",
    poll: { question: "올래요?", options: ["네", "아니요"], closes_at: "2026-12-10T14:59:00.000Z" },
  };
  const store = { ...EMPTY, posts: [base] };

  it("내 글만 고친다. 'keep'이면 투표는 그대로, 아니면 바꾸거나 뺀다", () => {
    const kept = editPost(store, base.id, "student", { type: "survey", title: "새 제목", body: "새 본문", poll: "keep" }, NOW_ISO);
    expect(kept.posts[0]).toMatchObject({ type: "survey", title: "새 제목", body: "새 본문", edited_at: NOW_ISO, poll: base.poll });
    expect(editPost(store, base.id, "yonsei", { type: "plan", title: "x", body: "y", poll: null }, NOW_ISO)).toEqual(store);
    expect(editPost(store, base.id, "student", { type: "plan", title: "x", body: "y", poll: null }, NOW_ISO).posts[0].poll).toBeNull();
  });

  it("작성자 마감: 내 글의 투표만, 화면에서는 '작성자가 마감' 상태", () => {
    expect(closePoll(store, base.id, "yonsei", NOW_ISO)).toEqual(store);
    const closed = closePoll(store, base.id, "student", NOW_ISO);
    expect(closed.posts[0].poll_closed_at).toBe(NOW_ISO);
    expect(mergeCommunity([], closed)[0].poll?.closed_by_author).toBe(true);
    // 쿠키에서 다시 읽어도 유지
    expect(sanitizeCommunityStore(JSON.parse(JSON.stringify(closed))).posts[0].poll_closed_at).toBe(NOW_ISO);
  });

  it("표가 하나라도 있으면 잠금, datetime-local 변환은 KST", () => {
    expect(hasVotesOn({ yonsei: { [base.id]: "o1" } }, base.id)).toBe(true);
    expect(hasVotesOn({ yonsei: { other: "o1" } }, base.id)).toBe(false);
    expect(isoToKstLocal("2026-12-10T14:59:00.000Z")).toBe("2026-12-10T23:59");
  });
});
