// 내부 확인용 실제 행사 포스터 (팀 합의 2026-12-02).
// - 원본은 public/이 아닌 internal-data/private/posters/(.gitignore)에만 있다. 저장소·배포 산출물에 넣지 않는다(#24).
//   그래서 배포 환경에서는 파일이 없어 항상 404이고, 원본을 가진 팀원 PC의 확인된 비운영 환경에서만 보인다.
// - 서버 설정 MOIT_INTERNAL_DATA=true + 확인된 비운영 환경(isInternalData)에서만 내보내고, 그 밖에는 404.
// - 브라우저·공유 캐시 어디에도 저장하지 않는다(no-store).
// - 요청별 로그인·내부 권한 검사: Codex 세션 도우미가 main에 들어오면 여기서 내부 권한 이용자만 통과시킨다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { isInternalData, PRIVATE_DIR } from "@/lib/participant/internal-data/sheet-events";

const POSTER_DIR = path.join(PRIVATE_DIR, "posters");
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
