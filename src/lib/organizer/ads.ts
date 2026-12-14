import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createG1Client } from "@/lib/supabase/server";
import { inspectPoster } from "@/lib/supabase/posters";

export type AdSummary = {
  id: string; title: string; image_url: string; target_url: string; ends_at: string;
};
type AdRow = Omit<AdSummary, "image_url"> & {
  image_path: string; starts_at: string; is_active: boolean;
};

function storage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error("Ad storage unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function listAdminAds() {
  const client = await createG1Client();
  const { data, error } = await client.rpc("g1_admin_ads");
  return error ? null : data as AdRow[];
}

export async function listActiveAds(): Promise<AdSummary[]> {
  const client = storage();
  const { data, error } = await client.rpc("g1_active_ads");
  if (error) throw error;
  const rows = await Promise.all((data as AdRow[]).map(async ({ id, title, image_path, target_url, ends_at }) => {
    const seconds = Math.min(60, Math.floor((Date.parse(ends_at) - Date.now()) / 1000));
    if (seconds < 1) return null;
    const signed = await client.storage.from("brand-ads").createSignedUrl(image_path, seconds);
    return signed.data ? { id, title, image_url: signed.data.signedUrl, target_url, ends_at } : null;
  }));
  return rows.filter((row): row is AdSummary => row !== null);
}

export async function saveAd(id: string | null, form: FormData): Promise<boolean> {
  const client = await createG1Client(true);
  if ((await client.rpc("g1_admin_ads")).error) return false;
  const title = String(form.get("title") ?? "").trim();
  const starts = String(form.get("starts_at") ?? "");
  const ends = String(form.get("ends_at") ?? "");
  const kst = (x: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x) ? x + ":00+09:00" : "";
  const start = kst(starts);
  const end = kst(ends);
  const image = form.get("image");
  let target: URL;
  try { target = new URL(String(form.get("target_url"))); } catch { return false; }
  if (target.protocol !== "https:" || target.username || target.password || target.href.length > 2048 ||
    !title || title.length > 120 || !start || !end || !(Date.parse(start) < Date.parse(end))) return false;

  const bucket = storage().storage.from("brand-ads");
  let path: string | null = null;
  if (image instanceof File && image.size > 0) {
    const inspected = await inspectPoster(image).catch(() => null);
    if (!inspected) return false;
    const webp = await inspected.image.rotate().resize({ width: 1600, withoutEnlargement: true }).webp().toBuffer();
    path = randomUUID() + ".webp";
    if ((await bucket.upload(path, webp, { contentType: "image/webp" })).error) return false;
  } else if (!id) return false;

  const { data, error } = await client.rpc("g1_save_ad", {
    ad_id: id, ad_title: title, ad_target: target.href, ad_start: start,
    ad_end: end, ad_active: form.get("is_active") === "on", ad_image: path,
  });
  if (error && path) await bucket.remove([path]);
  if (!error && typeof data === "string") await bucket.remove([data]);
  return !error;
}
