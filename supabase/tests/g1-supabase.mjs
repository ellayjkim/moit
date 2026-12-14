// Full-stack integration tests. This script deliberately accepts only this
// worktree's local stack and never prints credentials or response bodies.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const cli = process.env.MOIT_SUPABASE_CLI;
if (!cli) throw new Error("Set MOIT_SUPABASE_CLI to the local CLI executable.");
const status = JSON.parse(execFileSync(cli, ["status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
assert.equal(status.API_URL, "http://127.0.0.1:54321");
const dbUrl = new URL(status.DB_URL);
assert.equal(dbUrl.hostname, "127.0.0.1");
assert.equal(dbUrl.port, "54322");
assert.equal(process.cwd().endsWith("/moit-g1-prep"), true);
const base = "http://127.0.0.1:39180";
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  MOIT_AUTH_ORIGIN: base, NEXT_TELEMETRY_DISABLED: "1" };
env.GEMINI_API_KEY = "";
env.GEMINI_MODEL = "";
const opts = { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url ?? input.href);
  assert.equal(url.origin, status.API_URL);
  return fetch(input, init);
} } };
const anon = createClient(status.API_URL, status.ANON_KEY, opts);
const service = createClient(status.API_URL, status.SERVICE_ROLE_KEY, opts);
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "39180"],
  { env, stdio: "ignore" });
let count = 0;
const ok = ({ data, error }) => {
  assert.equal(Boolean(error), false, error ? "Supabase request failed: " + (error.code ?? error.status ?? error.name) : "");
  return data;
};
function cookie(session, forceRefresh = false) {
  const value = forceRefresh ? { ...session, expires_at: 1 } : session;
  const encoded = "base64-" + Buffer.from(JSON.stringify(value)).toString("base64url");
  const chunks = encoded.match(/.{1,2800}/g) ?? [];
  return chunks.map((chunk, i) => "moit-auth-session" + (chunks.length > 1 ? "." + i : "") + "=" + chunk).join("; ");
}
async function request(path, want, options = {}) {
  const headers = { Origin: base };
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.json !== undefined) headers["Content-Type"] = "application/json";
  const r = await fetch(base + path, {
    method: options.method ?? "GET", headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.form,
    redirect: "manual", signal: AbortSignal.timeout(10_000),
  });
  assert.equal(r.status, want, path + " HTTP status");
  return r;
}
async function test(label, run) {
  await run();
  count++;
  console.log("PASS", label);
}
async function fixture(label, complete = true) {
  const email = randomUUID() + "@fixture.example";
  const password = "!A9-" + randomUUID();
  const created = ok(await service.auth.admin.createUser({ email, password, email_confirm: true }));
  const client = createClient(status.API_URL, status.ANON_KEY, opts);
  const auth = ok(await client.auth.signInWithPassword({ email, password }));
  assert.equal(auth.session.user.id, created.user.id);
  if (complete) ok(await client.rpc("g1_complete_profile", { nickname: label, birth_date: "2000-01-01" }));
  return { id: created.user.id, client, session: auth.session, email, password };
}
const appExit = new Promise((resolve) => app.once("exit", resolve));

try {
  for (let attempt = 0; ; attempt++) {
    try { await request("/auth/login", 200); break; }
    catch (e) {
      if (attempt === 30) throw e;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  const owner = await fixture("Fixture owner");
  const applicant = await fixture("Fixture applicant");
  const outsider = await fixture("Fixture other");
  const admin = await fixture("Fixture admin");
  assert.match(admin.id, /^[a-f0-9-]+$/);
  execFileSync("docker", ["exec", "-i", "supabase_db_moit-g1-prep", "psql", "-U", "postgres", "-d", "postgres",
    "-v", "ON_ERROR_STOP=1", "-c", "update public.profiles set role='admin' where id='" + admin.id + "'"], { stdio: "ignore" });

  await test("real JWT first profile completion, secure correction and no demo cookie auth", async () => {
    const newUser = await fixture("Fixture new", false);
    const jar = cookie(newUser.session);
    const before = await (await request("/api/shared/session", 200, { cookie: jar })).json();
    assert.equal(before.data.profile_complete, false);
    const formPage = await request("/auth/complete", 200, { cookie: jar });
    const formHtml = await formPage.text();
    assert.match(formHtml, /name="nickname"/);
    assert.match(formHtml, /name="birth_date"/);
    const anonymousForm = await request("/auth/complete", 200);
    assert.doesNotMatch(await anonymousForm.text(), /name="birth_date"/);
    await request("/api/shared/profile/me/complete", 200, {
      method: "POST", cookie: jar, json: { nickname: "Fixture new", birth_date: "2002-01-02" },
    });
    const after = await (await request("/api/shared/session", 200, { cookie: jar })).json();
    assert.equal(after.data.profile_complete, true);
    const profile = await (await request("/api/shared/profile/me", 200, { cookie: jar })).json();
    assert.equal(profile.data.nickname, "Fixture new");
    const savedDate = await (await request("/api/shared/profile/me/birth-date", 200, { cookie: jar })).json();
    assert.equal(savedDate.data.birth_date, "2002-01-02");
    await request("/api/shared/profile/me/birth-date", 200, { method: "PATCH", cookie: jar, json: { birth_date: "2002-03-04" } });
    const corrected = await (await request("/api/shared/profile/me/birth-date", 200, { cookie: jar })).json();
    assert.equal(corrected.data.birth_date, "2002-03-04");
    const noAuth = await (await request("/api/shared/session", 200, { cookie: "moit_demo_persona=yonsei" })).json();
    assert.equal(noAuth.data, null);
    await request("/api/shared/favorites", 401, { cookie: "moit_demo_persona=yonsei" });
    const logout = await request("/auth/logout", 303, { method: "POST", cookie: jar });
    assert.equal(new URL(logout.headers.get("location"), base).pathname, "/auth/login");
    assert.ok(logout.headers.getSetCookie().some((header) =>
      header.startsWith("moit-auth-session") && /Max-Age=0/i.test(header),
    ));
    assert.equal((await (await request("/api/shared/session", 200)).json()).data, null);
    const again = ok(await newUser.client.auth.signInWithPassword({
      email: newUser.email, password: newUser.password,
    }));
    const signedInAgain = await (await request("/api/shared/session", 200, { cookie: cookie(again.session) })).json();
    assert.equal(signedInAgain.data.user_id, newUser.id);
    assert.equal(signedInAgain.data.profile_complete, true);
  });
  await test("Auth SSR refresh writes replacement cookies with a real refresh token", async () => {
    const r = await request("/api/shared/session", 200, { cookie: cookie(applicant.session, true) });
    assert.equal((await r.json()).data.user_id, applicant.id);
    const replacement = r.headers.getSetCookie().filter((c) => c.startsWith("moit-auth-session"));
    assert.ok(replacement.some((c) => c.includes("base64-")));
    const newCookie = replacement.map((c) => c.split(";")[0]).join("; ");
    assert.equal((await (await request("/api/shared/session", 200, { cookie: newCookie })).json()).data.user_id, applicant.id);
    // Refresh rotation invalidates the stale fixture session stored above.
    applicant.session = ok(await applicant.client.auth.signInWithPassword({ email: applicant.email, password: applicant.password })).session;
  });
  const draft = {
    title: "Local fixture", category: "performance", organizer_name: "Fixture owner",
    end_schedule_type: "scheduled", start_at: "2099-01-01T18:00:00+09:00",
    end_at: "2099-01-01T20:00:00+09:00", venue: "Fixture", source_note: "Synthetic local fixture",
    age_policy: "unrestricted", region_code: "sinchon", latitude: 37.56, longitude: 126.93,
    application_method: "advance", application_channel: "internal", application_open_confirmed: true,
    application_deadline: "2099-01-01T12:00:00+09:00", capacity_limit: 1,
  };
  const eventId = ok(await owner.client.rpc("g1_save_event_draft", { event_id: null, patch: draft }));
  await test("organizer pages render, and an owner can edit a manual draft", async () => {
    const headers = { cookie: cookie(owner.session) };
    assert.match(await (await request("/organizer", 200, headers)).text(), /주최자 대시보드/);
    assert.match(await (await request("/organizer/events/new", 200, headers)).text(), /name="title"/);
    ok(await owner.client.rpc("g1_save_event_draft", { event_id: eventId, patch: { ...draft, title: "Local fixture revised" } }));
    const detail = await (await request("/organizer/events/" + eventId, 200, headers)).text();
    assert.match(detail, /Local fixture revised/);
  });
  const poster = await sharp({ create: { width: 12, height: 12, channels: 3, background: "#d9f900" } }).png().toBuffer();

  await test("PostgREST RLS, owner isolation and no authenticated F4 bypass", async () => {
    assert.ok((await anon.from("events").select("id")).error);
    assert.ok((await applicant.client.from("profiles").select("id")).error);
    assert.deepEqual(ok(await outsider.client.rpc("g1_organizer_events", { event_id: eventId })), []);
    assert.ok((await owner.client.rpc("g1_admin_review_queue")).error);
    assert.ok((await applicant.client.rpc("g1_insert_application", {
      event_id: eventId, applicant_id: applicant.id, expected_event_version: null,
      expected_profile_version: null, expected_birth_version: null, checked_age: "none", acknowledged: false,
    })).error);
    assert.equal(ok(await service.from("applications").select("id").eq("event_id", eventId)).length, 0);
    await request("/api/shared/events/" + eventId + "/applications", 404, {
      method: "POST", cookie: cookie(applicant.session), json: { age_notice_acknowledged: false },
    });
    await request("/api/shared/events/" + eventId + "/candidate", 404);
  });
  await test("Storage HTTP: owner uploads, unrelated user denied, original remains private", async () => {
    assert.ok((await outsider.client.storage.from("event-poster-originals")
      .upload(eventId + "/wrong.png", poster, { contentType: "image/png" })).error);
    const form = new FormData();
    form.set("poster", new Blob([poster], { type: "image/png" }), "fixture.png");
    await request("/api/organizer/events/" + eventId + "/poster", 201, {
      method: "POST", cookie: cookie(owner.session), form,
    });
    const row = ok(await service.from("events").select("poster_path").eq("id", eventId).single());
    assert.ok(row.poster_path);
    const original = status.API_URL + "/storage/v1/object/public/event-poster-originals/" + row.poster_path;
    assert.ok(!(await fetch(original)).ok);
    assert.ok((await owner.client.storage.from("event-poster-originals").download(row.poster_path)).error);
  });
  await test("admin review generates a derivative; only publication grants signed image access", async () => {
    ok(await owner.client.rpc("g1_transition_event", { event_id: eventId, action: "submit_review" }));
    const queue = await request("/admin/reviews", 200, { cookie: cookie(admin.session) });
    assert.match(await queue.text(), /Local fixture revised/);
    await request("/api/admin/events/" + eventId + "/review", 403, {
      method: "POST", cookie: cookie(outsider.session), json: { decision: "approve" },
    });
    await request("/api/admin/events/" + eventId + "/review", 200, {
      method: "POST", cookie: cookie(admin.session), json: { decision: "approve", reason: "Fixture review" },
    });
    await request("/api/shared/events/" + eventId + "/candidate", 404);
    ok(await owner.client.rpc("g1_transition_event", { event_id: eventId, action: "publish" }));
    const { data } = await (await request("/api/shared/events/" + eventId + "/candidate", 200)).json();
    assert.equal("poster_path" in data, false);
    assert.equal("review_note" in data, false);
    const url = new URL(data.poster_url);
    assert.equal(url.origin, status.API_URL);
    assert.ok(url.pathname.includes("/object/sign/event-poster-approved/"));
    const signed = await fetch(url);
    assert.equal(signed.status, 200);
    assert.equal(signed.headers.get("content-type"), "image/webp");
    await request("/api/shared/events/candidates?region=sinchon&date_from=2099-01-01&date_to=2099-01-01&bounds=126,37,127,38", 200);
    const privateResult = await request("/organizer/events/" + eventId, 200, { cookie: cookie(owner.session) });
    assert.ok((await privateResult.text()).includes("Local fixture"));
    await request("/api/shared/applications/me", 200, { cookie: cookie(applicant.session) });

  });
  await test("trusted DB reservation concurrency and accepted-only payment over HTTP", async () => {
    const version = ok(await service.from("events").select("updated_at").eq("id", eventId).single()).updated_at;
    async function insert(user) {
      const profile = ok(await service.from("profiles").select("updated_at").eq("id",user.id).single());
      assert.match(user.id,/^[a-f0-9-]+$/);
      const birthVersion = execFileSync("docker", ["exec","-i","supabase_db_moit-g1-prep","psql","-U","postgres",
        "-d","postgres","-At","-c","select updated_at from moit_private.profile_birth_dates where profile_id='"+user.id+"'"],
        { encoding:"utf8", stdio:["ignore","pipe","ignore"] }).trim();
      return service.rpc("g1_insert_application", {
        event_id:eventId, applicant_id:user.id, expected_event_version:version,
        expected_profile_version:profile.updated_at, expected_birth_version:birthVersion,
        checked_age:"none", acknowledged:false,
      });
    }
    const results = await Promise.all([insert(applicant),insert(outsider)]);
    assert.equal(results.filter((r)=>!r.error).length,1);
    assert.equal(results.find((r)=>r.error)?.error?.message,"CAPACITY_FULL");
    const winner = results[0].error ? outsider : applicant;
    const loser = results[0].error ? applicant : outsider;
    const application = results.find((r)=>!r.error).data;
    ok(await service.from("event_payment_details").insert({event_id:eventId,payment_instructions:"Local fixture only"}));
    const payment = "/api/shared/events/"+eventId+"/payment-details";
    await request(payment,404,{cookie:cookie(winner.session)});
    ok(await owner.client.rpc("g1_manage_application",{application_id:application.id,action:"accept"}));
    await request(payment,200,{cookie:cookie(winner.session)});
    const applicants = await request("/organizer/events/" + eventId, 200, { cookie: cookie(owner.session) });
    const applicantHtml = await applicants.text();
    assert.ok(applicantHtml.includes("참가 신청 현황"), "owner sees application section");
    assert.ok(/Fixture applicant|Fixture other/.test(applicantHtml), "owner sees the accepted fixture applicant");
    await request(payment,404,{cookie:cookie(loser.session)});
    const result = await (await request("/api/shared/applications/me",200,{cookie:cookie(winner.session)})).json();
    assert.equal(result.data[0].id,application.id);
    assert.equal("applicant_id" in result.data[0],false);
    ok(await owner.client.rpc("g1_transition_event", { event_id: eventId, action: "unpublish" }));
    await request("/api/shared/events/"+eventId+"/candidate",404);
    await request(payment,404,{cookie:cookie(winner.session)});
  });
  await test("catalog relations, live/demo/internal boundary and unavailable AI fallback", async () => {
    const { data: catalog } = await (await request("/api/shared/catalog", 200)).json();
    assert.equal(catalog.regions.length, 9);
    assert.equal(catalog.universities.find((u) => u.code === "myongji_natural").parent_code, "myongji");
    assert.equal(catalog.universities.filter((u) => !u.parent_code).length, 31);
    for (const data_scope of ["demo", "internal"]) {
      const hidden = ok(await service.from("events").insert({ ...draft, organizer_id: owner.id, data_scope,
        published_at: new Date().toISOString(), review_status: "approved" }).select("id").single());
      await request("/api/shared/events/" + hidden.id + "/candidate", 404);
    }
    await request("/api/ai/poster", 503, { method: "POST", cookie: cookie(owner.session), json: {} });
  });
  console.log("Full local Supabase scenarios:", count, "PASS");
} finally {
  app.kill("SIGTERM");
  await appExit;
}
