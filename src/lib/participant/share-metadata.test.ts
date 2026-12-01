import { describe, expect, it } from "vitest";
import { buildPostDetail } from "@/lib/participant/community/build-community";
import { buildDemoPosts } from "@/lib/participant/community/demo-posts";
import { buildEventDetailView } from "@/lib/participant/events/build-detail";
import { buildMockEvents } from "@/lib/participant/events/mock-events";
import { NOW } from "@/lib/shared/eligibility/test-fixtures";
import { DEFAULT_SHARE_IMAGE, eventShareMetadata, postShareMetadata } from "./share-metadata";

const events = buildMockEvents(NOW);
const detail = (id: string) => buildEventDetailView(events.find((e) => e.id === id)!, null, NOW)!;

describe("링크 공유 미리보기", () => {
  it("행사: 일시·장소·참가비·주최, 실제 포스터가 있으면 포스터 이미지", () => {
    const meta = eventShareMetadata(detail("real-press-on"));
    expect(meta.title).toBe("PRESS ON — 판화미디어전공 졸업작품전 · MOIT 모잇");
    expect(meta.description).toContain("2026.12.11(금) 10:00");
    expect(meta.description).toContain("무료");
    expect(meta.openGraph?.images).toEqual([{ url: "/demo/posters/press-on.jpg", alt: "PRESS ON 졸업작품전 포스터" }]);
  });

  it("행사: 포스터 이미지가 없으면 기본 이미지, 판정 문구는 넣지 않음", () => {
    const meta = eventShareMetadata(detail("demo-band-live"));
    expect(meta.openGraph?.images).toEqual([{ url: DEFAULT_SHARE_IMAGE, alt: "MOIT 모잇" }]);
    expect(String(meta.description)).not.toMatch(/참여 가능|확인 필요|참여 불가/);
  });

  it("커뮤니티 글: 본문 요약 + 투표 질문, 120자 이내", () => {
    const post = buildDemoPosts(NOW).find((p) => p.id === "post-flea-program")!;
    const meta = postShareMetadata(buildPostDetail(post, null, NOW));
    expect(meta.description).toContain("투표: 가장 기대되는 프로그램은?");
    expect(String(meta.description).length).toBeLessThanOrEqual(120);
  });
});
