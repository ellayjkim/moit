"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDemoPersona, getMyApplications, getMyRecordEvents } from "@/lib/participant/events/source";
import { loadEventDetail } from "@/lib/participant/events/load-detail";
import type { DemoApplication } from "@/lib/participant/demo/personas";
import { canCancelApplication, DEMO_APPLICATIONS_COOKIE, isActive, parseApplicationStore, upsert } from "./store";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;
const ID = /^[a-z0-9-]{1,80}$/;

async function writeChange(personaId: string, fn: (changes: DemoApplication[]) => DemoApplication[]) {
  const store = await cookies();
  const all = parseApplicationStore(store.get(DEMO_APPLICATIONS_COOKIE)?.value);
  all[personaId] = fn(all[personaId] ?? []);
  store.set(DEMO_APPLICATIONS_COOKIE, JSON.stringify(all), COOKIE_OPTIONS);
}

/**
 * 참가 신청 (Server Action, 시연용). 화면과 같은 F1 판정으로 다시 확인한다.
 * 연동 후에는 Codex 신청 API(F4, 서버 재검증·정원 반영)로 바꾼다.
 */
export async function submitApplication(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  if (!ID.test(eventId)) redirect("/home");
  const [persona, view, mine] = await Promise.all([getDemoPersona(), loadEventDetail(eventId), getMyApplications()]);
  if (!persona.viewer || !view) redirect(`/events/${eventId}`);
  const action = view.action;
  const allowed = action.kind === "apply" || (action.kind === "conditional_apply" && formData.get("ack") === "on");
  if (allowed && !isActive(mine.find((a) => a.event_id === eventId))) {
    await writeChange(persona.id, (changes) =>
      upsert(changes, { event_id: eventId, status: "submitted", applied_at: new Date().toISOString() }),
    );
    redirect(`/events/${eventId}?applied=1`);
  }
  redirect(`/events/${eventId}`);
}

/** 신청 취소 (마이 > 참가 신청 내역). 시작 전 행사의 승인 대기·승인 신청만. */
export async function cancelApplication(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const now = Date.now();
  const [persona, mine, events] = await Promise.all([getDemoPersona(), getMyApplications(), getMyRecordEvents(now)]);
  const app = mine.find((a) => a.event_id === eventId);
  const event = events.find((e) => e.id === eventId);
  if (persona.viewer && app && event && canCancelApplication(app, event, now)) {
    await writeChange(persona.id, (changes) => upsert(changes, { ...app, status: "canceled" }));
  }
  redirect("/me");
}
