import "server-only";
import { failed, getPendingReviewPoster, transitionEvent } from "@/lib/supabase/g1";
import { generateApprovedPoster } from "@/lib/supabase/posters";

export async function reviewEvent(eventId: string, decision: "approve" | "reject", reason: string) {
  if (decision === "reject" && !reason.trim()) return failed("VALIDATION_ERROR");
  if (decision === "approve") {
    const review = await getPendingReviewPoster(eventId, true);
    if ("error" in review) return review;
    if (!await generateApprovedPoster(eventId, review.data)) return failed("CONDITION_UNKNOWN");
  }
  return transitionEvent(eventId, decision, reason.trim() || undefined, true);
}
