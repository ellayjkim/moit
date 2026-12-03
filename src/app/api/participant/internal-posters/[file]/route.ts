// 내부 확인용 실제 행사 포스터 (팀 합의 2026-12-02).
// - 원본은 public/이 아닌 src/lib/participant/internal-data/posters/에 있다.
// - 서버 설정 MOIT_INTERNAL_DATA=true인 배포(로그인 보호된 미리보기)에서만 내보내고, 그 밖에는 404.
//   Vercel Production에서는 값과 관계없이 404 (isInternalData).
// - 브라우저·공유 캐시 어디에도 저장하지 않는다(no-store).
// - 배포 파일에 포함되도록 next.config.ts outputFileTracingIncludes에 폴더를 등록했다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { isInternalData } from "@/lib/participant/internal-data/sheet-events";

const POSTER_DIR = path.join(process.cwd(), "src", "lib", "participant", "internal-data", "posters");
const FILE_NAME = /^sheet-[a-f0-9]{10}\.jpg$/;

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/participant/internal-posters/[file]">) {
  const { file } = await ctx.params;
  if (!isInternalData() || !FILE_NAME.test(file)) {
    return new Response("Not Found", { status: 404 });
  }
  try {
    const body = await readFile(path.join(POSTER_DIR, file));
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/jpeg",
        // 공유 캐시(CDN)·브라우저 캐시에 남기지 않는다
        "Cache-Control": "private, no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
