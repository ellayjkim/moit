// 개인 사용자 데이터 조회 창구. 화면 코드는 이 파일만 부른다.
// - 운영 데이터(isLiveData: 시연 모드 꺼짐 + Supabase 설정): Codex 서버 함수 → api/live.ts
// - 그 밖: 시연용 가상 데이터·시연용 이용자(쿠키)
// 서버 컴포넌트에서만 호출한다(생년월일 등 판정용 정보를 다루므로 클라이언트에서 import 금지).
import { cookies } from "next/headers";
import { preferencesFromProfile } from "@/lib/shared/eligibility/preferences";
import type { Preferences, Viewer } from "@/lib/shared/eligibility/types";
import { isDemoMode } from "@/lib/participant/demo/demo-mode";
import { DEFAULT_PERSONA, DEMO_PERSONA_COOKIE, findPersona, type DemoApplication, type DemoPersona, type SavedPreferences } from "@/lib/participant/demo/personas";
import { DEMO_APPLICATIONS_COOKIE, mergeApplications, parseApplicationStore } from "@/lib/participant/applications/store";
import { DEMO_PREFERENCES_COOKIE, parsePreferenceStore, preferencesFor } from "@/lib/participant/preferences/store";
import { applyProfile, DEMO_PROFILE_COOKIE, parseProfileStore } from "@/lib/participant/profile/store";
import { buildSheetDemoEvents, buildSheetEvents, isInternalData } from "@/lib/participant/internal-data/sheet-events";
import { isLiveData } from "@/lib/participant/api/live-mode";
import { loadLiveAds, loadLiveEvent, loadLiveEvents, loadLivePersona, loadLiveRecordEvents } from "@/lib/participant/api/live";
import { buildCanceledDemoEvent, buildMockAds, buildMockEvents } from "./mock-events";
import type { BrandAd, ParticipantEvent } from "./types";

export async function getPublicEvents(now: number): Promise<ParticipantEvent[]> {
  if (isLiveData()) return loadLiveEvents();
  // 내부 확인용 실제 행사(수집 시트)는 서버 설정 MOIT_INTERNAL_DATA=true(로그인 보호된 미리보기)에서만 더한다.
  // 시트의 가상 행사(가상·demo)는 시연용 데이터라 다른 시연 행사처럼 항상 더한다.
  const demo = [...buildMockEvents(now), ...buildSheetDemoEvents()];
  return isInternalData() ? [...demo, ...buildSheetEvents()] : demo;
}

export async function getActiveAds(): Promise<BrandAd[]> {
  if (isLiveData()) return loadLiveAds(Date.now());
  return buildMockAds();
}

/**
 * 세션 이용자의 판정용 정보. 생년월일은 서버 판정에만 쓰고 화면으로 내려보내지 않는다.
 * 로그인(Codex) 연동 전에는 시연용 이용자(쿠키)를 쓴다. 연동 후에는 세션에서 읽도록 바꾼다.
 */
export async function getViewer(): Promise<Viewer | null> {
  return (await getDemoPersona()).viewer;
}

/** 로그인 이용자의 저장 선호(맞춤 필터 조건). 비로그인은 null. */
export async function getSavedPreferences(): Promise<Preferences | null> {
  const saved = await getMySavedProfile();
  return saved ? preferencesFromProfile(saved) : null;
}

/**
 * 로그인 이용자의 저장 선호 원본(profiles 형태). 비로그인은 undefined.
 * 시연 중에는 마이 > 맞춤 조건 수정에서 바꾼 값(쿠키)이 있으면 그것을 쓴다.
 */
export async function getMySavedProfile(): Promise<SavedPreferences | undefined> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return undefined;
  if (isLiveData()) return persona.saved;
  const store = parsePreferenceStore((await cookies()).get(DEMO_PREFERENCES_COOKIE)?.value);
  return preferencesFor(store, persona.id, persona.saved);
}

/** 내 참가 신청 내역 (시연: 기본 내역 + 이 브라우저에서 신청·취소한 변경분). 비로그인은 빈 목록. */
export async function getMyApplications(): Promise<DemoApplication[]> {
  const persona = await getDemoPersona();
  if (!persona.viewer) return [];
  if (isLiveData()) return persona.applications ?? [];
  const changes = parseApplicationStore((await cookies()).get(DEMO_APPLICATIONS_COOKIE)?.value)[persona.id] ?? [];
  return mergeApplications(persona.applications ?? [], changes);
}

/** 화면 표시용 이용자 정보 (닉네임 등). 생년월일은 포함하지 않는다. */
export async function getViewerProfile(): Promise<{ nickname: string } | null> {
  const persona = await getDemoPersona();
  return persona.nickname ? { nickname: persona.nickname } : null;
}

/**
 * 현재 이용자. 운영 데이터면 로그인 세션(api/live.ts), 시연 모드면 시연용 이용자(쿠키),
 * 둘 다 아니면 비로그인이다. 시연 쿠키는 시연 모드에서만 읽는다.
 */
export async function getDemoPersona(): Promise<DemoPersona> {
  if (isLiveData()) return loadLivePersona();
  if (!isDemoMode()) return DEFAULT_PERSONA;
  const store = await cookies();
  const persona = findPersona(store.get(DEMO_PERSONA_COOKIE)?.value);
  // 마이 > 프로필 편집에서 바꾼 닉네임·학적·생년월일 (판정에도 반영)
  return applyProfile(persona, parseProfileStore(store.get(DEMO_PROFILE_COOKIE)?.value, Date.now()));
}

/**
 * 내 신청·저장 기록에 필요한 행사 (종료·취소 포함). 목록·지도용 공개 조회와 달리 취소된 행사도 요약을 보여 준다.
 * DB 연동 후에는 본인 applications·saved_events에 연결된 events를 조회한다.
 */
export async function getMyRecordEvents(now: number): Promise<ParticipantEvent[]> {
  // 운영: 공개 행사 + 공개 조회에 없는 내 신청 행사(신청 응답의 요약, 기록 전용)
  if (isLiveData()) return loadLiveRecordEvents();
  return [...(await getPublicEvents(now)), buildCanceledDemoEvent(now)];
}

export async function getPublicEventById(id: string, now: number): Promise<ParticipantEvent | null> {
  if (isLiveData()) return loadLiveEvent(id);
  return (await getPublicEvents(now)).find((e) => e.id === id) ?? null;
}
