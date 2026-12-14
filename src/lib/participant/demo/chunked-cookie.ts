// 시연 쿠키 압축·분할 (순수 함수). 쿠키 한 개는 4KB 안팎이라 JSON을 deflate → base64url로 줄이고 조각으로 나눈다.
// 요청 헤더 전체(로컬 Node 기본 16KB)를 넘지 않도록 저장소마다 조각 수를 작게 잡는다.
import { deflateRawSync, inflateRawSync } from "node:zlib";

export const CHUNK_SIZE = 3600;

export function packValue(value: unknown): string {
  return deflateRawSync(Buffer.from(JSON.stringify(value), "utf8")).toString("base64url");
}

export function splitChunks(packed: string, size: number = CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < packed.length; i += size) chunks.push(packed.slice(i, i + size));
  return chunks;
}

/** 조각을 이어 풀어낸다. 비었거나 깨졌으면 null */
export function unpackChunks(chunks: ReadonlyArray<string | undefined>): unknown {
  const raw = chunks.filter((c): c is string => typeof c === "string").join("");
  if (!raw) return null;
  try {
    return JSON.parse(inflateRawSync(Buffer.from(raw, "base64url")).toString("utf8"));
  } catch {
    return null;
  }
}

/**
 * 한도에 맞을 때까지 trim으로 줄여 가며 담는다. trim이 더 줄일 수 없으면(null) 빈 값을 담는다.
 * 반환: 쿠키 조각과 실제로 담긴 값
 */
export function packWithin<T>(value: T, maxChunks: number, trim: (v: T) => T | null): { chunks: string[]; value: T | null } {
  let current: T | null = value;
  while (current !== null) {
    const packed = packValue(current);
    if (packed.length <= CHUNK_SIZE * maxChunks) return { chunks: splitChunks(packed), value: current };
    current = trim(current);
  }
  return { chunks: [], value: null };
}
