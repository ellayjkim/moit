#!/usr/bin/env node
// 팀 수집 시트(구글 스프레드시트) → 내부 확인용 행사 원문(JSON) + 포스터(비공개 폴더) 가져오기.
//
// 사용: MOIT_SHEET_ID=<시트 ID> node src/lib/participant/internal-data/import-sheet.mjs
// - 시트는 '링크가 있는 사용자 보기 가능'이어야 한다. 첫 번째 시트(gid=0)만 읽는다. 시트 ID는 저장소에 적지 않는다.
// - 결과(원문 문자열 그대로, 해석은 sheet-events.ts):
//   - 실제 행 → private/sheet-events.json, 포스터 → private/posters/<id>.jpg (.gitignore, 저장소·배포 제외 #24)
//   - 가상 행 → sheet-demo-events.json (시연용, 저장소에 둔다. 포스터 없음)
// - 포스터는 서버 설정 MOIT_INTERNAL_DATA=true인 확인된 비운영 환경에서만 API로 내보낸다.
// - 실행할 때마다 추가·삭제·변경된 행을 출력한다.
//
// 의존 패키지 없이 Node 22 내장 fetch와 시스템 unzip(+ macOS sips가 있으면 포스터 축소)을 쓴다.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SHEET_ID = process.env.MOIT_SHEET_ID;
const HERE = dirname(fileURLToPath(import.meta.url));
const PRIVATE_DIR = join(HERE, "private");
const OUT_JSON = join(PRIVATE_DIR, "sheet-events.json");
const DEMO_JSON = join(HERE, "sheet-demo-events.json");
const POSTER_DIR = join(PRIVATE_DIR, "posters");
const isDemoRow = (e) => (e.scope ?? "").trim().startsWith("가상");

/** 따옴표를 지원하는 CSV 파서 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function download(url, path) {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`시트를 내려받지 못했어요 (${res.status}). 공유 설정을 확인해 주세요: ${url}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
}

/** xlsx 그림(셀 위에 띄운 이미지)의 행 번호(0부터) → 이미지 파일 경로 */
function extractPosterImages(xlsxPath, workDir) {
  const dir = join(workDir, "x");
  execFileSync("unzip", ["-q", "-o", xlsxPath, "xl/drawings/*", "xl/media/*", "-d", dir], { stdio: "ignore" });
  const byRow = new Map();
  const drawingsDir = join(dir, "xl", "drawings");
  if (!existsSync(drawingsDir)) return byRow;
  for (const name of readdirSync(drawingsDir).filter((n) => n.endsWith(".xml"))) {
    const xml = readFileSync(join(drawingsDir, name), "utf8");
    const relsPath = join(drawingsDir, "_rels", `${name}.rels`);
    if (!existsSync(relsPath)) continue;
    const rels = readFileSync(relsPath, "utf8");
    const target = new Map([...rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], m[2]]));
    for (const anchor of xml.matchAll(/<xdr:from>.*?<xdr:row>(\d+)<\/xdr:row>.*?r:embed="([^"]+)"/gs)) {
      const media = target.get(anchor[2]);
      if (media) byRow.set(Number(anchor[1]), join(drawingsDir, media));
    }
  }
  return byRow;
}

function savePoster(src, id) {
  const dest = join(POSTER_DIR, `${id}.jpg`);
  try {
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "80", "-Z", "900", src, "--out", dest], { stdio: "ignore" });
  } catch {
    copyFileSync(src, dest); // sips가 없는 환경: 원본 그대로 (확장자만 .jpg)
  }
  return `${id}.jpg`;
}

async function main() {
  if (!SHEET_ID) {
    console.error("MOIT_SHEET_ID 환경 변수에 시트 ID를 넣어 실행해 주세요 (저장소에 적지 않음).");
    process.exitCode = 1;
    return;
  }
  const work = mkdtempSync(join(tmpdir(), "moit-sheet-"));
  try {
    const base = `https://docs.google.com/spreadsheets/d/${SHEET_ID}`;
    await download(`${base}/export?format=csv&gid=0`, join(work, "s.csv"));
    await download(`${base}/export?format=xlsx`, join(work, "s.xlsx"));

    const rows = parseCsv(readFileSync(join(work, "s.csv"), "utf8"));
    const headerIndex = rows.findIndex((r) => r.includes("행사명"));
    if (headerIndex < 0) throw new Error("'행사명' 머리글을 찾지 못했어요.");
    const header = rows[headerIndex].map((h) => h.trim());
    const col = (label) => header.findIndex((h) => h.startsWith(label));
    const c = {
      title: col("행사명"),
      category: col("카테고리"),
      organizer: col("주최"),
      schedule: col("일정"),
      venue: col("장소"),
      fee: col("참가비"),
      source: col("출처"),
      target: col("참여 대상"),
      method: col("참여 방식"),
      // 구분 열(실제·내부 조사 / 실제·참고 후보 / 가상·demo)은 머리글이 비어 있어 값으로 찾는다
      scope: header.findIndex((_, i) => rows.slice(headerIndex + 1).some((r) => /^(실제|가상)·/.test((r[i] ?? "").trim()))),
    };
    const posters = extractPosterImages(join(work, "s.xlsx"), work);

    mkdirSync(POSTER_DIR, { recursive: true });
    const events = [];
    rows.forEach((r, rowIndex) => {
      if (rowIndex <= headerIndex) return;
      const get = (i) => (i >= 0 ? (r[i] ?? "").trim() : "");
      const title = get(c.title);
      if (!title) return;
      const schedule = get(c.schedule);
      const venue = get(c.venue);
      const id = `sheet-${createHash("sha1").update(`${title}|${schedule}|${venue}`).digest("hex").slice(0, 10)}`;
      const image = posters.get(rowIndex);
      events.push({
        id,
        row: rowIndex + 1,
        title,
        category: get(c.category),
        organizer: get(c.organizer),
        schedule,
        venue,
        fee: get(c.fee),
        source_url: get(c.source) || null,
        target: get(c.target),
        method: get(c.method),
        scope: get(c.scope),
        // 가상 행은 포스터를 쓰지 않는다(시연용 블록 포스터)
        poster_file: image && !/^가상/.test(get(c.scope)) ? savePoster(image, id) : null,
      });
    });

    // 시트에서 사라진 행의 포스터 정리
    const keep = new Set(events.map((e) => e.poster_file).filter(Boolean));
    for (const f of readdirSync(POSTER_DIR)) if (!keep.has(f)) rmSync(join(POSTER_DIR, f));

    const readEvents = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")).events : []);
    const before = [...readEvents(OUT_JSON), ...readEvents(DEMO_JSON)];
    const key = (e) => JSON.stringify({ ...e, row: undefined });
    const prev = new Map(before.map((e) => [e.id, key(e)]));
    const added = events.filter((e) => !prev.has(e.id));
    const changed = events.filter((e) => prev.has(e.id) && prev.get(e.id) !== key(e));
    const removed = before.filter((e) => !events.some((x) => x.id === e.id));

    const real = events.filter((e) => !isDemoRow(e));
    const demo = events.filter(isDemoRow).map((e) => ({ ...e, poster_file: null }));
    writeFileSync(OUT_JSON, `${JSON.stringify({ sheet_id: SHEET_ID, events: real }, null, 2)}\n`);
    writeFileSync(DEMO_JSON, `${JSON.stringify({ events: demo }, null, 2)}\n`);
    console.log(`행사 ${events.length}건 (포스터 ${keep.size}장) — 추가 ${added.length}, 변경 ${changed.length}, 삭제 ${removed.length}`);
    for (const e of added) console.log(`  + ${e.title} (${e.schedule})`);
    for (const e of changed) console.log(`  ~ ${e.title} (${e.schedule})`);
    for (const e of removed) console.log(`  - ${e.title} (${e.schedule})`);

    // 지도 좌표가 없는 장소 안내 (venue-places.json에 주소를 넣고 geocode-venues.mjs 실행)
    const places = JSON.parse(readFileSync(join(HERE, "venue-places.json"), "utf8")).places;
    const missing = [...new Set(events.map((e) => e.venue).filter((v) => v && !(v in places)))];
    for (const v of missing) console.log(`  ? 지도 주소 필요: ${v} → venue-places.json`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
