import { analyzePoster } from "@/lib/gemini/poster";
import { configuredAuthOrigin, createG1Client } from "@/lib/supabase/server";
import { inspectPoster } from "@/lib/supabase/posters";

function failure(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}
export async function POST(request: Request) {
  const unavailable = () => failure(503, "POSTER_UNAVAILABLE", "포스터를 분석하지 못했어요. 직접 입력할 수 있어요.");
  try {
    if (request.headers.get("origin") !== configuredAuthOrigin()) return failure(403, "FORBIDDEN", "허용되지 않은 요청이에요.");
    const client = await createG1Client(true);
    const { data } = await client.auth.getUser();
    if (!data.user) return failure(401, "UNAUTHENTICATED", "로그인이 필요해요.");
    const key = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL;
    if (!key || !model) return unavailable();
    const size = Number(request.headers.get("content-length"));
    if (!size || size > 11 * 1024 * 1024) return failure(413, "VALIDATION_ERROR", "10MB 이하의 이미지를 선택해 주세요.");
    const file = (await request.formData()).get("poster");
    if (!(file instanceof File)) return failure(400, "VALIDATION_ERROR", "포스터를 선택해 주세요.");
    const image = await inspectPoster(file).catch(() => null);
    if (!image) return failure(400, "VALIDATION_ERROR", "지원하는 이미지 형식을 확인해 주세요.");
    const quota = await client.rpc("g1_claim_poster_analysis");
    if (quota.error) return failure(403, "FORBIDDEN", "프로필을 먼저 완성해 주세요.");
    if (quota.data !== true) return failure(429, "RATE_LIMITED", "잠시 후 다시 분석해 주세요.");
    const result = await analyzePoster(image.buffer, image.mime, key, model);
    return result ? Response.json({ data: result }) : unavailable();
  } catch { return unavailable(); }
}
