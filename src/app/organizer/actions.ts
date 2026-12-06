"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { failed, manageApplication, saveEventDraft, setApplicationClosure, transitionEvent } from "@/lib/supabase/g1";
import { eventFormIssues, readEventForm } from "@/lib/organizer/event-form";

export async function saveDraftAction(id: string | null, form: FormData) {
  const issues = eventFormIssues(form);
  if (Object.keys(issues).length) return { ...failed("VALIDATION_ERROR"), issues };
  try {
    const result = await saveEventDraft(id, readEventForm(form), true);
    if ("data" in result) revalidatePath("/organizer");
    return result;
  } catch { return failed("VALIDATION_ERROR"); }
}

export async function eventAction(id: string, action: "submit_review" | "publish" | "unpublish" | "cancel" | "end") {
  const result = await transitionEvent(id, action, undefined, true);
  revalidatePath("/organizer");
  const query = "error" in result ? "?error=" + result.error.code
    : action === "submit_review" ? "?submitted=1" : "";
  redirect("/organizer/events/" + id + query);
}

export async function applicantAction(eventId: string, applicationId: string, action: "accept" | "reject") {
  const result = await manageApplication(applicationId, action, true);
  revalidatePath("/organizer");
  redirect("/organizer/events/" + eventId + ("error" in result ? "?error=" + result.error.code : ""));
}

export async function closureAction(eventId: string, closed: boolean) {
  const result = await setApplicationClosure(eventId, closed, true);
  revalidatePath("/organizer");
  redirect("/organizer/events/" + eventId + ("error" in result ? "?error=" + result.error.code : ""));
}
