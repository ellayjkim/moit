import { listActiveAds } from "@/lib/organizer/ads";
import { failed, g1Response } from "@/lib/supabase/g1";

export async function GET() {
  try { return g1Response({ data: await listActiveAds() }); }
  catch { return g1Response(failed("INTERNAL_ERROR")); }
}
