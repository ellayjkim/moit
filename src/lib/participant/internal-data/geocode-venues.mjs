#!/usr/bin/env node
// venue-places.json의 주소 → 좌표(NAVER Geocoding). 좌표가 이미 있으면 건너뛴다.
//
// 사용: node --env-file=.env.local src/lib/participant/internal-data/geocode-venues.mjs
// - 서버 전용 키(NEXT_PUBLIC_NAVER_MAP_CLIENT_ID + NAVER_MAP_CLIENT_SECRET)를 쓴다. 키 값은 파일에 남기지 않는다.
// - 시트에 새 장소가 생기면 import-sheet.mjs가 알려 준다 → 카카오·네이버 지도에서 주소를 찾아
//   venue-places.json에 { "address": "...", "place": "..." }로 넣고 이 스크립트를 실행한다.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "venue-places.json");
const id = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID;
const secret = process.env.NAVER_MAP_CLIENT_SECRET;
if (!id || !secret) {
  console.error("NEXT_PUBLIC_NAVER_MAP_CLIENT_ID, NAVER_MAP_CLIENT_SECRET가 필요해요 (--env-file=.env.local).");
  process.exit(1);
}

const data = JSON.parse(readFileSync(FILE, "utf8"));
for (const [venue, p] of Object.entries(data.places)) {
  if (!p.address || (typeof p.lat === "number" && typeof p.lng === "number")) continue;
  const url = `https://maps.apigw.ntruss.com/map-geocode/v2/geocode?query=${encodeURIComponent(p.address)}`;
  const res = await fetch(url, { headers: { "x-ncp-apigw-api-key-id": id, "x-ncp-apigw-api-key": secret } });
  const hit = res.ok ? (await res.json()).addresses?.[0] : null;
  if (!hit) {
    console.log(`  ! 좌표를 찾지 못했어요: ${venue} (${p.address})`);
    continue;
  }
  p.lat = Math.round(Number(hit.y) * 1e6) / 1e6;
  p.lng = Math.round(Number(hit.x) * 1e6) / 1e6;
  console.log(`  ✓ ${venue} → ${p.lat}, ${p.lng}`);
}
writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
