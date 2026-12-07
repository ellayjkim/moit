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
  it("행사: 일시·장소·참가비·주최, SVG 포스터는 메신저가 못 읽어 기본 이미지", () => {
    const meta = eventShareMetadata(detail("demo-print-works"));
    expect(meta.title).toBe("프린트 워크스 — 판화 전공 졸업작품전 · MOIT 모잇");
    expect(meta.description).toContain("2026.12.11(금) 10:00");
    expect(meta.description).toContain("무료");
    expect(meta.openGraph?.images).toEqual([{ url: DEFAULT_SHARE_IMAGE, alt: "MOIT 모잇" }]);
  });

  it("행사: 래스터 포스터 이미지는 그대로 큰 이미지로", () => {
    const view = { ...detail("demo-print-works"), poster: { kind: "image" as const, url: "/posters/a.jpg", alt: "포스터" } };
    const meta = eventShareMetadata(view);
    expect(meta.openGraph?.images).toEqual([{ url: "/posters/a.jpg", alt: "포스터" }]);
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("행사: 내부 확인용 실제 포스터는 미리보기에 넣지 않는다", () => {
    const view = { ...detail("demo-print-works"), poster: { kind: "image" as const, url: "/api/participant/internal-posters/sheet-0123456789.jpg", alt: "포스터" } };
    expect(eventShareMetadata(view).openGraph?.images).toEqual([{ url: DEFAULT_SHARE_IMAGE, alt: "MOIT 모잇" }]);
  });

  it("행사: 운영 포스터(단기 서명 URL)는 만료되므로 미리보기에 넣지 않는다", () => {
    const view = { ...detail("demo-print-works"), poster: { kind: "image" as const, url: "https://example.supabase.co/storage/v1/object/sign/posters/a.webp?token=x", alt: "포스터" } };
    expect(eventShareMetadata(view).openGraph?.images).toEqual([{ url: DEFAULT_SHARE_IMAGE, alt: "MOIT 모잇" }]);
    expect(eventShareMetadata(view).twitter).toMatchObject({ card: "summary" });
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
