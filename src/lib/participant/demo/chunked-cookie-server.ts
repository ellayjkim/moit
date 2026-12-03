// 시연 쿠키 조각 읽기·쓰기 (서버 전용). 쓰기는 Server Action 안에서만 부른다.
import { cookies } from "next/headers";
import { unpackChunks } from "./chunked-cookie";

const COOKIE_OPTIONS = { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 7 } as const;
/** 예전에 더 많이 나눠 담았던 조각도 지우기 위한 상한 */
const CLEANUP_UP_TO = 4;

const chunkName = (name: string, i: number) => `${name}_${i}`;

export async function readChunkedCookie(name: string, count: number): Promise<unknown> {
  const store = await cookies();
  return unpackChunks(Array.from({ length: count }, (_, i) => store.get(chunkName(name, i))?.value));
}

export async function writeChunkedCookie(name: string, chunks: readonly string[]): Promise<void> {
  const store = await cookies();
  for (let i = 0; i < Math.max(CLEANUP_UP_TO, chunks.length); i++) {
    if (chunks[i]) store.set(chunkName(name, i), chunks[i], COOKIE_OPTIONS);
    else if (store.has(chunkName(name, i))) store.delete(chunkName(name, i));
  }
}
