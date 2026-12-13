// 운영 데이터 조회 (서버 전용). Codex 서버 함수를 직접 호출하고 화면 모델로 바꾼다(map.ts).
// 서버 컴포넌트에서는 쿠키를 쓰지 않는 읽기 모드(writeCookies=false)만 쓴다. 쓰기는 Server Action에서 한다.
// Codex 서버 모듈(server-only)은 운영 데이터일 때만 불러온다 → 시연·테스트에서는 Supabase 코드를 싣지 않는다.
import { cache } from "react";
import { connection } from "next/server";
import { DEFAULT_PERSONA, type DemoPersona } from "@/lib/participant/demo/personas";
import type { BrandAd, ParticipantEvent } from "@/lib/participant/events/types";
import type { ApplicationRecord, Favorite } from "./contract";
import { adsFromApi, applicationsToDemo, eventFromFavorite, eventFromRecord, eventFromPublic, favoriteIdsFromApi, preferencesFromApi, viewerFromProfile } from "./map";

/** 한 번에 끝까지 읽되, 서버 응답 이상으로 무한히 돌지 않게 막는다 */
const MAX_PAGES = 50;

function warn(where: string, code: string) {
  console.error(`[participant/live] ${where}: ${code}`);
}

/** 공개 행사 전체 (next_cursor 끝까지). 실패하면 그때까지 읽은 것만 */
export const loadLiveEvents = cache(async (): Promise<ParticipantEvent[]> => {
  await connection(); // 요청 시점에만 (Supabase 모듈이 불러올 때 시간 값을 읽어 미리 렌더링 경고가 난다)
  const { listPublicEvents } = await import("@/lib/supabase/f1-server");
  const events: ParticipantEvent[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await listPublicEvents(cursor ? { cursor } : {});
    if ("error" in result) {
      warn("listPublicEvents", result.error.code);
      break;
    }
    events.push(...result.data.items.map(eventFromPublic));
    if (!result.data.next_cursor) break;
    cursor = result.data.next_cursor;
  }
  return events;
});

export const loadLiveEvent = cache(async (id: string): Promise<ParticipantEvent | null> => {
  await connection();
  const { getPublicEvent } = await import("@/lib/supabase/f1-server");
  const result = await getPublicEvent(id);
  if ("error" in result) {
    if (result.error.code !== "NOT_FOUND") warn("getPublicEvent", result.error.code);
    return null;
  }
  return eventFromPublic(result.data);
});

/** 활성 광고. 서명 URL이라 요청마다 새로 받고 저장하지 않는다 */
export async function loadLiveAds(now: number): Promise<BrandAd[]> {
  try {
    await connection();
    const { listActiveAds } = await import("@/lib/organizer/ads");
    return adsFromApi(await listActiveAds(), now);
  } catch {
    warn("listActiveAds", "INTERNAL_ERROR");
    return [];
  }
}

type LiveAccount = {
  persona: DemoPersona;
  /** 내 신청 원본 (공개 조회에 없는 행사 요약 보강용) */
  records: ApplicationRecord[];
  /** 내 관심 저장 원본 (종료·비공개로 공개 조회에서 빠진 행사 요약 보강용 — 다녀왔어요) */
  favorites: Favorite[];
};

const ANON: LiveAccount = { persona: DEFAULT_PERSONA, records: [], favorites: [] };

/**
 * 로그인 이용자 (시연용 이용자와 같은 모양). 세션이 없거나, 가입(닉네임·생년월일)을 마치지 않았거나,
 * 조회에 실패하면 비로그인으로 본다(실패 닫힘). 생년월일은 서버 판정용으로만 들고 화면에 내려보내지 않는다.
 */
const loadLiveAccount = cache(async (): Promise<LiveAccount> => {
  await connection();
  const { getMyBirthDate, getMyProfile, getSession, listFavorites, listMyApplications } = await import("@/lib/supabase/g1");
  const session = await getSession();
  if ("error" in session) warn("getSession", session.error.code);
  if ("error" in session || !session.data?.profile_complete) return ANON;

  const [profile, birth, applications, favorites] = await Promise.all([
    getMyProfile(),
    getMyBirthDate(),
    listMyApplications(),
    listFavorites(),
  ]);
  if ("error" in profile || !profile.data || "error" in birth) return ANON;
  if ("error" in applications) warn("listMyApplications", applications.error.code);
  if ("error" in favorites) warn("listFavorites", favorites.error.code);

  const p = profile.data;
  const records = "data" in applications ? applications.data : [];
  return {
    persona: {
      id: `user:${session.data.user_id}`,
      label: p.nickname,
      description: "로그인한 이용자",
      nickname: p.nickname,
      university: p.university,
      viewer: viewerFromProfile(p, birth.data.birth_date),
      saved: preferencesFromApi(p),
      applications: applicationsToDemo(records),
      saved_event_ids: "data" in favorites ? favoriteIdsFromApi(favorites.data) : [],
    },
    records,
    favorites: "data" in favorites ? favorites.data : [],
  };
});

export async function loadLivePersona(): Promise<DemoPersona> {
  return (await loadLiveAccount()).persona;
}

/** 내 기록용 행사: 공개 행사 + 공개 조회에 없는 내 신청·관심 저장 행사(요약만, 기록 전용) */
export async function loadLiveRecordEvents(): Promise<ParticipantEvent[]> {
  const [events, { records, favorites }] = await Promise.all([loadLiveEvents(), loadLiveAccount()]);
  const known = new Set(events.map((e) => e.id));
  const extra = records.filter((r) => !known.has(r.event_id) && known.add(r.event_id)).map(eventFromRecord);
  const saved = favorites.filter((f) => !known.has(f.event_id) && known.add(f.event_id)).map(eventFromFavorite);
  return [...events, ...extra, ...saved];
}
