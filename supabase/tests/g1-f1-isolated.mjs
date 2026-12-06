// Runs only from the disposable source prepared by run-g1-f1-isolated.sh.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const cli = process.env.MOIT_SUPABASE_CLI;
if (!cli) throw new Error("Set MOIT_SUPABASE_CLI to the local CLI executable.");
const status = JSON.parse(execFileSync(cli, ["status", "-o", "json"], { cwd: "/tmp/moit-f1-local-stack", encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
assert.equal(status.API_URL, "http://127.0.0.1:55321");
const dbUrl = new URL(status.DB_URL);
assert.equal(dbUrl.hostname, "127.0.0.1");
assert.equal(dbUrl.port, "55322");
assert.equal(process.cwd().includes("/moit-f1-http."), true);
const base = "http://127.0.0.1:39181";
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
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "39181"],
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

try {
  for (let i=0;;i++) {
    try { await request("/auth/login",200); break; }
    catch(e) { if(i===40)throw e; await new Promise(r=>setTimeout(r,250)); }
  }
  const owner=await fixture("Integration owner");
  const adult=await fixture("Integration adult");
  const minor=await fixture("Integration minor");
  const other=await fixture("Integration other");
  const unknown=await fixture("Integration incomplete",false);
  const admin=await fixture("Integration admin");
  execFileSync("docker", ["exec","supabase_db_moit-f1-isolated","psql","-Xq","-U","postgres","-c",
    "update public.profiles set role='admin' where id='"+admin.id+"'"],{stdio:"ignore"});
  ok(await minor.client.rpc("g1_correct_birth_date",{new_date:"2015-01-01"}));
  const start=new Date(Date.now()+86400000).toISOString();
  const end=new Date(Date.now()+172800000).toISOString();
  const deadline=new Date(Date.now()+43200000).toISOString();
  const draft={ title:"Integration fixture", category:"performance", organizer_name:"Owner", end_schedule_type:"scheduled",
    start_at:start,end_at:end,venue:"Fixture venue",source_note:"Local synthetic",eligibility:"public",
    age_policy:"unrestricted",application_method:"advance",application_channel:"internal",
    application_open_confirmed:true,application_deadline:deadline,capacity_limit:1 };
  const make=async(patch={})=>ok(await owner.client.rpc("g1_save_event_draft",{event_id:null,patch:{...draft,...patch}}));
  const transition=async(id,action,who=owner)=>ok(await who.client.rpc("g1_transition_event",{event_id:id,action}));
  const publish=async(id)=>{await transition(id,"submit_review");await transition(id,"approve",admin);await transition(id,"publish");};
  const details=(id,want,who)=>request("/api/shared/events/"+id,want,{cookie:who&&cookie(who.session)});
  const submit=(id,who)=>fetch(base+"/api/shared/applications",{method:"POST",headers:{
    Origin:base,Cookie:cookie(who.session),"Content-Type":"application/json"},
    body:JSON.stringify({event_id:id,age_notice_acknowledged:true}),signal:AbortSignal.timeout(10000)});
  await test("real HTTP session and profile",async()=>{
    const h={cookie:cookie(adult.session)};
    assert.equal((await (await request("/api/shared/session",200,h)).json()).data.profile_complete,true);
    assert.equal((await (await request("/api/shared/profile/me",200,h)).json()).data.nickname,"Integration adult");
  });
  const event=await make();
  await test("draft, pending and canceled are hidden; approved public list and detail",async()=>{
    await details(event,404,adult);
    await transition(event,"submit_review");
    await details(event,404,adult);
    await transition(event,"approve",admin);
    await details(event,404,adult);
    await transition(event,"publish");
    await details(event,200,adult);
    const page=await (await request("/api/shared/events",200)).json();
    assert.ok(page.data.items.some(e=>e.id===event));
    const canceled=await make();
    await publish(canceled);
    await transition(canceled,"cancel");
    await details(canceled,404,adult);
  });
  await test("F1 alcohol adult, minor and unknown boundaries; raw RPC denied",async()=>{
    const id=await make({category:"one_day_pub",age_policy:"restricted",alcohol_age_rule_applies:true});
    await publish(id);
    await details(id,404,minor);
    const adultResult=await (await details(id,200,adult)).json();
    assert.equal(adultResult.data.eligibility_result,"eligible");
    assert.equal("birth_date" in adultResult.data,false);
    const unknownResult=await (await details(id,200,unknown)).json();
    assert.equal(unknownResult.data.eligibility_result,"unknown");
    assert.ok(unknownResult.data.eligibility_reasons.includes("BIRTH_DATE_REQUIRED"));
    assert.equal(unknownResult.data.promotion,null);
    assert.ok((await anon.rpc("g1_f1_list")).error);
    assert.ok((await minor.client.rpc("g1_f1_detail",{event_id:id})).error);
    assert.ok((await minor.client.rpc("g1_insert_application",{event_id:id,applicant_id:minor.id,expected_event_version:null,
      expected_profile_version:null,expected_birth_version:null,checked_age:"none",acknowledged:true})).error);
  });
  await test("last seat, duplicate, cancellation, reapplication and owner approval",async()=>{
    const results=await Promise.all([submit(event,adult),submit(event,other)]);
    const codes=results.map(r=>r.status).sort();
    assert.deepEqual(codes,[200,409]);
    const winner=results[0].ok?adult:other;
    const success=results.find(r=>r.ok);
    const id=(await success.json()).data.id;
    const duplicateEvent=await make({capacity_limit:2});
    await publish(duplicateEvent);
    assert.equal((await submit(duplicateEvent,winner)).status,200);
    const duplicate=await submit(duplicateEvent,winner);
    assert.equal(duplicate.status,409);
    assert.equal((await duplicate.json()).error.code,"DUPLICATE_APPLICATION");
    await request("/api/shared/applications/"+id+"/cancel",200,{method:"POST",cookie:cookie(winner.session)});
    const again=await submit(event,winner);
    assert.equal(again.status,200);
    const applicants=ok(await owner.client.rpc("g1_list_organizer_applicants",{event_id:event}));
    assert.ok(applicants.some(a=>a.id===id&&a.status==="submitted"));
    assert.equal(ok(await owner.client.rpc("g1_manage_application",{application_id:id,action:"accept"})).status,"accepted");
  });
  await test("withdrawal and submission serialize on the event",async()=>{
    const id=await make();
    await publish(id);
    const [r]=await Promise.all([submit(id,adult),transition(id,"unpublish")]);
    assert.ok([200,404].includes(r.status));
    await details(id,404,adult);
    const stored = ok(await service.from("applications").select("status").eq("event_id",id));
    assert.equal(stored.length,r.ok?1:0);
    assert.equal((await submit(id,other)).status,404);
  });
  await test("promotion ownership, pause, resume and extension",async()=>{
    const id=await make();
    await publish(id);
    assert.ok((await adult.client.rpc("g1_request_promotion",{event_id:id,product_days:3,acknowledged:true})).error);
    const promote=days=>owner.client.rpc("g1_request_promotion",{event_id:id,product_days:days,acknowledged:true});
    const promo=ok(await promote(3));
    assert.equal(ok(await promote(7)),promo);
    const state=async()=>ok(await owner.client.rpc("g1_my_promotions")).find(p=>p.id===promo);
    assert.equal((await state()).allocated_seconds,864000);
    await transition(id,"unpublish");
    assert.equal((await state()).pause_reason,"unpublished");
    await transition(id,"publish");
    assert.equal((await state()).status,"active");
    ok(await admin.client.rpc("g1_platform_pause_promotion",{event_id:id,paused:true}));
    assert.equal((await state()).pause_reason,"platform");
    ok(await admin.client.rpc("g1_platform_pause_promotion",{event_id:id,paused:false}));
    assert.equal((await state()).status,"active");
    ok(await owner.client.rpc("g1_set_application_closure",{event_id:id,closed:true}));
    assert.equal((await state()).pause_reason,"manually_closed");
    ok(await owner.client.rpc("g1_set_application_closure",{event_id:id,closed:false}));
    const submitted=await submit(id,adult);
    assert.equal(submitted.status,200);
    assert.equal((await state()).pause_reason,"full");
    const application=(await submitted.json()).data;
    await request("/api/shared/applications/"+application.id+"/cancel",200,{method:"POST",cookie:cookie(adult.session)});
    assert.equal((await state()).status,"active");
    assert.equal((await (await details(id,200,adult)).json()).data.promotion.active,true);
    ok(await owner.client.rpc("g1_save_event_draft",{event_id:id,patch:{title:"Promotion revised"}}));
    assert.equal((await state()).pause_reason,"review");
    await transition(id,"approve",admin);
    assert.equal((await state()).pause_reason,"unpublished");
    await transition(id,"publish");
    assert.equal((await state()).status,"active");
    await transition(id,"cancel");
    assert.equal((await state()).status,"canceled");
    await request("/organizer/promotions",200,{cookie:cookie(owner.session)});
    assert.match(await (await request("/organizer/calendar?view=week",200,{cookie:cookie(owner.session)})).text(),/주최자 캘린더/);
  });
  await test("rendered owner forms, calendar views and operator authorization",async()=>{
    const own={cookie:cookie(owner.session)};
    const form=await (await request("/organizer/events/new",200,own)).text();
    for (const label of ["AI 포스터 등록","직접 입력","주소 검색","검수를 요청하려면"]) {
      assert.ok(form.includes(label));
    }
    await request("/api/organizer/geocode",403,{method:"POST",json:{query:"가상 주소"}});
    await request("/api/organizer/geocode",400,{...own,method:"POST",json:{query:""}});
    for (const [view,label] of [["month","이전 달"],["week","이전 주"]]) {
      const calendar=await (await request("/organizer/calendar?view="+view,200,own)).text();
      assert.ok(calendar.replaceAll("<!-- -->", "").includes(label));
    }
    assert.ok((await owner.client.rpc("g1_admin_promotions")).error);
    const adminHtml=await (await request("/admin/promotions",200,{cookie:cookie(admin.session)})).text();
    assert.ok(adminHtml.includes("행사 홍보 운영") && adminHtml.includes("브랜드 광고"));
  });
  await test("promotion exhaustion and event-end cutoffs stop disclosure",async()=>{
    const id=await make();
    await publish(id);
    const promo=ok(await owner.client.rpc("g1_request_promotion",{event_id:id,product_days:3,acknowledged:true}));
    // Seed elapsed time without waiting days. Only the isolated service credential can do this.
    const past=new Date(Date.now()-4*86400000).toISOString();
    ok(await service.from("promotions").update({active_since:past}).eq("id",promo));
    ok(await service.from("promotion_intervals").update({started_at:past}).eq("promotion_id",promo));
    assert.equal((await (await details(id,200,adult)).json()).data.promotion,null);
    const final=ok(await owner.client.rpc("g1_my_promotions")).find(p=>p.id===promo);
    assert.equal(final.status,"exhausted");
    assert.equal(Number(final.used_seconds),259200);
    const ended=await make({start_at:new Date(Date.now()-60000).toISOString()});
    await publish(ended);
    const endedPromo=ok(await owner.client.rpc("g1_request_promotion",{event_id:ended,product_days:3,acknowledged:true}));
    await transition(ended,"end");
    const endedRecord=ok(await owner.client.rpc("g1_my_promotions")).find(p=>p.id===endedPromo);
    assert.equal(endedRecord.status,"ended");
    assert.equal(endedRecord.end_reason,"event_ended");
    await details(ended,404,adult);
  });
  await test("ad admin and private Storage boundary",async()=>{
    assert.ok((await owner.client.rpc("g1_admin_ads")).error);
    assert.ok((await anon.rpc("g1_active_ads")).error);
    assert.ok((await (await request("/admin/ads",200,{cookie:cookie(admin.session)})).text()).includes("광고 등록"));
    assert.ok((await (await request("/admin/ads",200,{cookie:cookie(owner.session)})).text()).includes("관리자 계정으로 접속"));
    const now=Date.now();
    const imagePath=randomUUID()+".webp";
    const image=await sharp({create:{width:2,height:2,channels:3,background:"purple"}}).webp().toBuffer();
    ok(await service.storage.from("brand-ads").upload(imagePath,image,{contentType:"image/webp"}));
    assert.ok((await owner.client.storage.from("brand-ads").download(imagePath)).error);
    const payload={ad_id:null,ad_title:"Synthetic banner",ad_target:"https://example.org",ad_start:new Date(now-5000).toISOString(),ad_end:new Date(now+3600000).toISOString(),ad_active:true,ad_image:imagePath};
    assert.ok((await owner.client.rpc("g1_save_ad",payload)).error);
    ok(await admin.client.rpc("g1_save_ad",payload));
    const ads=(await (await request("/api/shared/ads",200)).json()).data;
    const ad=ads.find(row=>row.title===payload.ad_title && row.ends_at===new Date(now+3600000).toISOString().replace("Z","+00:00"));
    const banner=ad ?? ads.find(row=>row.title===payload.ad_title);
    assert.ok(banner);
    assert.equal((await fetch(banner.image_url)).status,200);
    ok(await admin.client.rpc("g1_save_ad",{...payload,ad_id:banner.id,ad_active:false,ad_image:null}));
    assert.ok(!(await (await request("/api/shared/ads",200)).json()).data.some(row=>row.id===banner.id));
  });
  console.log("Isolated HTTP scenarios:",count);
} finally { app.kill(); }
