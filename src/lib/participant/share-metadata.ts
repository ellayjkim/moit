// 링크 공유 미리보기(Open Graph) 메타데이터. 카카오톡·메신저에 행사·글 링크를 붙였을 때 보인다.
// 크롤러는 비로그인으로 보므로 참여 가능 여부(이용자별 판정)는 넣지 않는다.
import type { Metadata } from "next";
import type { PostDetailView } from "@/lib/participant/community/build-community";
import type { EventDetailView } from "@/lib/participant/events/build-detail";
import { INTERNAL_POSTER_PATH } from "@/lib/participant/internal-data/sheet-events";

const SITE = "MOIT 모잇";
/** 포스터 이미지가 없을 때 쓰는 기본 공유 이미지 */
export const DEFAULT_SHARE_IMAGE = "/brand/moit-logo-full.png";

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function eventShareMetadata(view: EventDetailView): Metadata {
  const row = (label: string) => view.rows.find((r) => r.label === label)?.value;
  const description = clip(
    [row("일시"), row("장소"), row("참가비"), view.organizer && `주최 ${view.organizer}`].filter(Boolean).join(" · "),
    120,
  );
  // 메신저 미리보기는 SVG를 지원하지 않으므로 래스터(jpg·png 등) 포스터만 쓴다.
  // 내부 확인용 실제 포스터는 미리보기(OG)에 넣지 않는다(운영 API 계약: OG·공유 캐시 제외).
  const usePoster =
    view.poster.kind === "image" &&
    !view.poster.url.toLowerCase().endsWith(".svg") &&
    !view.poster.url.startsWith(INTERNAL_POSTER_PATH) &&
    // 운영 포스터는 단기 서명 URL(외부 호스트)이라 공유 카드가 나중에 가져가면 만료된다 → 기본 공유 이미지
    !/^https?:\/\//i.test(view.poster.url);
  const image =
    usePoster && view.poster.kind === "image"
      ? { url: view.poster.url, alt: view.poster.alt }
      : { url: DEFAULT_SHARE_IMAGE, alt: SITE };
  const title = `${view.title} · ${SITE}`;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: SITE, title: view.title, description, images: [image] },
    twitter: { card: usePoster ? "summary_large_image" : "summary", title: view.title, description },
  };
}

export function postShareMetadata(view: PostDetailView): Metadata {
  const description = clip(view.poll ? `${view.body} · 투표: ${view.poll.question}` : view.body, 120);
  return {
    title: `${view.title} · MOIT 커뮤니티`,
    description,
    openGraph: {
      type: "article",
      siteName: SITE,
      title: view.title,
      description,
      images: [{ url: DEFAULT_SHARE_IMAGE, alt: SITE }],
    },
    twitter: { card: "summary", title: view.title, description },
  };
}
