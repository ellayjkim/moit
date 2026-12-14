// Runs against a fresh loopback PostgreSQL cluster. The Auth/Storage tables
// below model the Supabase SQL boundary for this suite; no external credentials.
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomBytes } from "node:crypto";

const modulePath = process.env.MOIT_EMBEDDED_POSTGRES_MODULE;
if (!modulePath) throw new Error("Set MOIT_EMBEDDED_POSTGRES_MODULE to the installed entry point.");
const { default: EmbeddedPostgres } = await import(pathToFileURL(resolve(modulePath)).href);
const base = await mkdtemp(join(tmpdir(), "moit-g1-sql-"));
const pg = new EmbeddedPostgres({
  databaseDir: join(base, "db"), user: "postgres", password: randomBytes(24).toString("hex"),
  port: 39173, postgresFlags: ["-h", "127.0.0.1"], initdbFlags: ["--locale=C", "--encoding=UTF8"],
  persistent: false, onLog: () => {},
});
const users = Array.from({ length: 5 }, (_, i) => "00000000-0000-4000-8000-00000000000" + (i + 1));
const [owner, applicant, competitor, otherOwner, admin] = users;
const clients = [];
let started = false;
let count = 0;
async function connect() {
  const client = pg.getPgClient();
  await client.connect();
  clients.push(client);
  const target = await client.query("select inet_server_addr()::text as host, inet_server_port() as port");
  assert.deepEqual(target.rows[0], { host: "127.0.0.1/32", port: 39173 });
  return client;
}
async function test(label, run) {
  await run();
  count += 1;
  console.log("PASS", label);
}
async function asRole(client, role, uid, sql, args = []) {
  assert(["anon", "authenticated", "service_role"].includes(role));
  await client.query("begin");
  try {
    await client.query("set local role " + role);
    await client.query("select set_config('request.jwt.claim.sub',$1,true)", [uid ?? ""]);
    const r = await client.query(sql, args);
    await client.query("commit");
    return r;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
const expectCode = (code) => (e) => e.code === code;

try {
  await pg.initialise();
  await pg.start();
  started = true;
  const db = await connect();
  const c1 = await connect();
  const c2 = await connect();
  await db.query(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    create schema storage;
    create table storage.buckets(id text primary key,name text not null,public boolean not null,
      file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated,anon;
    grant select,insert,update,delete on storage.objects to authenticated,anon;
    create policy test_other_policy on storage.objects for select to authenticated using (true);
  `);
  for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.query(await readFile(join("supabase/migrations", file), "utf8"));
    console.log("SQL", file, "PASS");
  }
  const auth = (uid, q, params) => asRole(c1, "authenticated", uid, q, params);
  const anon = (q, params) => asRole(c1, "anon", null, q, params);
  for (const uid of users) {
    await db.query("insert into auth.users values($1)", [uid]);
    await auth(uid, "select g1_complete_profile($1,date '2000-01-01')", ["Fixture"]);
  }
  await db.query("update profiles set role='admin' where id=$1", [admin]);
  const draft = {
    title: "Fixture live", category: "performance", organizer_name: "Fixture team",
    end_schedule_type: "scheduled", start_at: "2099-01-02T10:00:00+09:00",
    end_at: "2099-01-02T12:00:00+09:00", venue: "Fixture venue", source_note: "Synthetic",
    region_code: "sinchon", latitude: 37.55, longitude: 126.93, age_policy: "unrestricted",
    application_method: "advance", application_channel: "internal", application_open_confirmed: true,
    application_deadline: "2099-01-02T00:00:00+09:00", capacity_limit: 1,
  };
  const event = (await auth(owner, "select g1_save_event_draft(null,$1::jsonb) as id", [draft])).rows[0].id;
  const candidate = (id) => anon("select g1_get_event_candidate($1)", [id]);
  await test("anon raw table and private RPC denied; draft and pending not public", async () => {
    await assert.rejects(anon("select * from events"), expectCode("42501"));
    await assert.rejects(anon("select g1_get_birth_date()"), expectCode("42501"));
    await assert.rejects(candidate(event), expectCode("PT404"));
    await auth(owner, "select g1_transition_event($1,'submit_review')", [event]);
    await assert.rejects(candidate(event), expectCode("PT404"));
  });
  await test("only admin approves; approval alone does not publish; only owner publishes", async () => {
    await assert.rejects(auth(owner,"select g1_transition_event($1,'approve')",[event]),expectCode("PT403"));
    await auth(admin,"select g1_transition_event($1,'approve')",[event]);
    await assert.rejects(candidate(event),expectCode("PT404"));
    await assert.rejects(auth(otherOwner,"select g1_transition_event($1,'publish')",[event]),expectCode("PT404"));
    await auth(owner,"select g1_transition_event($1,'publish')",[event]);
    const dto=(await candidate(event)).rows[0].g1_get_event_candidate;
    assert.equal(dto.title,draft.title);
    for (const k of ["poster_path","review_note","birth_date"]) assert.equal(k in dto,false);
  });
  await test("KST date, region, map bounds and live/demo/internal isolation", async () => {
    for (const scope of ["demo","internal"]) {
      const r=await db.query(`insert into events(organizer_id,title,category,organizer_name,end_schedule_type,
        data_scope,review_status,published_at) values($1,$2,'other','fixture','ongoing',$3,'approved',now()) returning id`,
      [owner,scope,scope]);
      await assert.rejects(candidate(r.rows[0].id),expectCode("PT404"));
    }
    const r=await anon("select g1_list_event_candidates(date '2099-01-02',date '2099-01-02',null,array['sinchon'],null,array[126.9,37.5,127,37.6]::float8[])");
    assert.deepEqual(r.rows[0].g1_list_event_candidates.items.map((e)=>e.id),[event]);
    const off=await anon("select g1_list_event_candidates(date '2099-01-03',date '2099-01-03')");
    assert.deepEqual(off.rows[0].g1_list_event_candidates.items,[]);
    await assert.rejects(anon("select g1_list_event_candidates(bounds=>array[0,0,1,null]::float8[])"),expectCode("PT400"));
  });
  await test("birth date self only, profile role protected and correction recorded", async () => {
    await assert.rejects(auth(applicant,"select * from moit_private.profile_birth_dates"),expectCode("42501"));
    await assert.rejects(auth(admin,"select * from moit_private.profile_birth_dates"),expectCode("42501"));
    await assert.rejects(auth(applicant,"select g1_update_profile('{\"role\":\"admin\"}')"),expectCode("PT400"));
    await auth(applicant,"select g1_correct_birth_date(date '2001-02-03')");
    assert.equal((await auth(applicant,"select g1_get_birth_date()")).rows[0].g1_get_birth_date.birth_date,"2001-02-03");
    assert.equal((await auth(competitor,"select g1_get_birth_date()")).rows[0].g1_get_birth_date.birth_date,"2000-01-01");
    assert.equal((await db.query("select count(*)::int as n from moit_private.birth_date_changes")).rows[0].n,1);
  });
  await test("favorites are idempotent and private; missing JWT cannot gain a profile", async () => {
    await assert.rejects(auth(null,"select g1_get_birth_date()"),expectCode("PT401"));
    for (let i=0;i<2;i++) await auth(applicant,"select g1_set_favorite($1,true)",[event]);
    assert.equal((await auth(applicant,"select g1_list_favorites()")).rows[0].g1_list_favorites.length,1);
    assert.deepEqual((await auth(competitor,"select g1_list_favorites()")).rows[0].g1_list_favorites,[]);
  });
  await test("only owner can insert an original; raw poster read blocked even by permissive policy", async () => {
    const d=(await auth(owner,"select g1_save_event_draft(null,$1::jsonb) as id",[draft])).rows[0].id;
    const name=d+"/original.jpg";
    const sql="insert into storage.objects (bucket_id,name) values ('event-poster-originals',$1)";
    await assert.rejects(auth(otherOwner,sql,[name]),expectCode("42501"));
    await auth(owner,sql,[name]);
    assert.equal((await auth(owner,"select * from storage.objects where name=$1",[name])).rowCount,0);
    assert.equal((await db.query("select bool_and(not public) as private from storage.buckets")).rows[0].private,true);
  });
  const insertSql="select g1_insert_application($1,$2,$3,$4,$5,'none',false)";
  async function args(uid,id=event) {
    const row=(await db.query(`select e.updated_at::text as ev,p.updated_at::text as pv,b.updated_at::text as bv
    from events e cross join profiles p join moit_private.profile_birth_dates b on b.profile_id=p.id
    where e.id=$1 and p.id=$2`,[id,uid])).rows[0];
    return [id,uid,row.ev,row.pv,row.bv];
  }
  await test("last seat atomic via two connections, duplicate and permission guards", async () => {
    const aa=await args(applicant), bb=await args(competitor);
    await assert.rejects(auth(applicant,insertSql,aa),expectCode("42501"));
    const outcome=await Promise.allSettled([
      asRole(c1,"service_role",null,insertSql,aa),asRole(c2,"service_role",null,insertSql,bb)
    ]);
    assert.equal(outcome.filter((x)=>x.status==="fulfilled").length,1);
    assert.equal(outcome.find((x)=>x.status==="rejected").reason.message,"CAPACITY_FULL");
    const winner=outcome[0].status==="fulfilled"?aa:bb;
    await assert.rejects(asRole(c1,"service_role",null,insertSql,winner),(e)=>e.message==="DUPLICATE_APPLICATION");
    assert.equal((await db.query("select count(*)::int as n from applications where event_id=$1",[event])).rows[0].n,1);
  });
  await test("manual closure precedes full; applicant lists and accepted payment restricted", async () => {
    await auth(owner,"select g1_set_application_closure($1,true)",[event]);
    await assert.rejects(asRole(c1,"service_role",null,insertSql,await args(competitor)),e=>e.message==="MANUALLY_CLOSED");
    const winner=(await db.query("select applicant_id from applications where event_id=$1",[event])).rows[0].applicant_id;
    const loser=winner===applicant?competitor:applicant;
    await db.query("insert into event_payment_details(event_id,payment_instructions) values($1,'Fixture')",[event]);
    await assert.rejects(auth(winner,"select g1_get_payment_details($1)",[event]),expectCode("PT404"));
    const app=(await db.query("select id from applications where event_id=$1",[event])).rows[0].id;
    await assert.rejects(auth(otherOwner,"select g1_manage_application($1,'accept')",[app]),expectCode("PT404"));
    await auth(owner,"select g1_manage_application($1,'accept')",[app]);
    assert.equal((await auth(winner,"select g1_get_payment_details($1)",[event])).rows[0].g1_get_payment_details.payment_instructions,"Fixture");
    await assert.rejects(auth(loser,"select g1_get_payment_details($1)",[event]),expectCode("PT404"));
    await assert.rejects(auth(otherOwner,"select g1_list_organizer_applicants($1)",[event]),expectCode("PT404"));
    const list=(await auth(owner,"select g1_list_organizer_applicants($1)",[event])).rows[0].g1_list_organizer_applicants;
    assert.deepEqual(Object.keys(list[0]).sort(),["age_check_requirement","created_at","id","nickname","status"]);
    assert.deepEqual((await auth(loser,"select g1_list_applications()")).rows[0].g1_list_applications,[]);
  });
  await test("scheduled end without actual closure is read-only and re-review hides event", async () => {
    await db.query("update events set start_at=now()-interval '2 days',end_at=now()-interval '1 hour' where id=$1",[event]);
    assert.equal((await auth(applicant,"select g1_chat_access($1)",[event])).rows[0].g1_chat_access.state,"read_only");
    await auth(owner,"select g1_save_event_draft($1,'{\"description\":\"Updated description\"}')",[event]);
    assert.equal((await db.query("select review_status from events where id=$1",[event])).rows[0].review_status,"approved");
    await auth(owner,"select g1_save_event_draft($1,'{\"title\":\"Updated\"}')",[event]);
    await assert.rejects(candidate(event),expectCode("PT404"));
    const row=(await db.query("select review_status,published_at from events where id=$1",[event])).rows[0];
    assert.deepEqual(row,{review_status:"pending",published_at:null});
  });
  await test("catalog root/campus relationship and region groups", async () => {
    const { universities, regions }=(await anon("select g1_catalog()")).rows[0].g1_catalog;
    assert.equal(universities.find((u)=>u.code==="myongji_natural").parent_code,"myongji");
    assert.equal(universities.find((u)=>u.code==="yonsei").parent_code,null);
    assert.equal(regions.length,9);
    await assert.rejects(auth(applicant,"select g1_update_profile($1)",[{preferred_regions:["sinchon_area"]}]),expectCode("PT400"));
  });
  console.log("G1 PostgreSQL tests:", count, "PASS");
} finally {
  for (const c of clients) await c.end();
  if (started) await pg.stop();
  await rm(base,{recursive:true,force:true});
}
