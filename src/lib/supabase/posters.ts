import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import type { Result } from "@/types/g1-contract";
import { createG1Client } from "./server";

const originalBucket = "event-poster-originals";
const approvedBucket = "event-poster-approved";
const maxBytes = 10 * 1024 * 1024;
const formats = new Map([["jpeg", "jpg"], ["png", "png"], ["webp", "webp"]]);

function storageService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Storage service unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function inspectPoster(file: File) {
  if (file.size < 1 || file.size > maxBytes) throw new Error("Invalid image");
  const buffer = Buffer.from(await file.arrayBuffer());
  const image = sharp(buffer, { limitInputPixels: 25_000_000 });
  const metadata = await image.metadata();
  const extension = formats.get(metadata.format ?? "");
  if (!extension || (metadata.pages ?? 1) !== 1) throw new Error("Invalid image");
  return { buffer, extension, mime: "image/" + metadata.format, image };
}

export async function uploadOriginalPoster(eventId: string, file: File): Promise<Result<string>> {
  try {
    const client = await createG1Client(true);
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) return { error: { code: "UNAUTHENTICATED", message: "로그인이 필요해요." } };
    const { buffer, mime, extension } = await inspectPoster(file);
    const path = eventId + "/" + randomUUID() + "." + extension;
    const upload = await client.storage.from(originalBucket).upload(path, buffer, { contentType: mime });
    if (!upload.error) {
      const binding = await client.rpc("g1_bind_original", { event_id: eventId, object_name: path });
      if (!binding.error) return { data: eventId };
      // Only clean up the immutable path just uploaded by this action.
      try { await storageService().storage.from(originalBucket).remove([path]); } catch { /* no secret in logs */ }
    }
  } catch { /* generic response */ }
  return { error: { code: "VALIDATION_ERROR", message: "포스터를 등록하지 못했어요." } };
}

export async function generateApprovedPoster(eventId: string, review: {
  path: string | null; version: string; actor_id: string; approved: boolean;
}): Promise<boolean> {
  try {
    if (!review.path || review.approved) return true;
    const service = storageService();
    const original = await service.storage.from(originalBucket).download(review.path);
    if (original.error || !original.data || original.data.size > maxBytes) return false;
    const image = sharp(Buffer.from(await original.data.arrayBuffer()), { limitInputPixels: 25_000_000 });
    const metadata = await image.metadata();
    if (!formats.has(metadata.format ?? "") || (metadata.pages ?? 1) !== 1) return false;
    const derivative = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside",
      withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const path = eventId + "/" + randomUUID() + ".webp";
    const upload = await service.storage.from(approvedBucket).upload(path, derivative, { contentType: "image/webp" });
    if (upload.error) return false;
    const bound = await service.rpc("g1_bind_approved_poster", {
      event_id: eventId, actor_id: review.actor_id, original: review.path, derivative: path,
      expected_version: review.version,
    });
    if (!bound.error) return true;
    await service.storage.from(approvedBucket).remove([path]);
  } catch { /* generic response */ }
  return false;
}

export async function signApprovedPoster(eventId: string): Promise<string | null> {
  try {
    const service = storageService();
    const { data: path, error } = await service.rpc("g1_approved_poster", { event_id: eventId });
    if (error || typeof path !== "string" || !path.startsWith(eventId + "/")) return null;
    const signed = await service.storage.from(approvedBucket).createSignedUrl(path, 60);
    return signed.data?.signedUrl ?? null;
  } catch { return null; }
}

export async function signReviewPoster(eventId: string): Promise<string | null> {
  try {
    const client = await createG1Client();
    const { data, error } = await client.rpc("g1_review_poster", { event_id: eventId });
    if (error || typeof data?.path !== "string" || !data.path.startsWith(eventId + "/")) return null;
    const signed = await storageService().storage.from(originalBucket).createSignedUrl(data.path, 60);
    return signed.data?.signedUrl ?? null;
  } catch { return null; }
}
