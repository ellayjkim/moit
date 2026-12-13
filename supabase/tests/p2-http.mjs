// Run against an isolated loopback Supabase only. Supply test keys via process environment.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(url) || !anonKey || !serviceKey) {
  throw new Error("Supply isolated loopback Supabase settings");
}
const settings = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, settings);
const guest = createClient(url, anonKey, settings);
const suffix = randomUUID().slice(0, 8);
const iso = (hours) => new Date(Date.now() + hours * 3600000).toISOString();

function ok({ data, error }) {
  assert.equal(error, null, error?.message);
  return data;
}
const p2 = (actor, operation, input = {}) => actor.rpc("p2_api", { operation, input });
const error = async (promise, expected) => assert.equal((await promise).error?.message, expected);

async function account(label, admin = false) {
  const email = `p2-${label}-${suffix}@example.com`;
  const password = randomUUID() + "!Aa2";
  const identity = ok(await service.auth.admin.createUser({ email, password, email_confirm: true }));
  const jar = new Map();
  const client = createServerClient(url, anonKey, {
    cookieOptions: { name: "moit-auth-session" },
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (values) => values.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  ok(await client.auth.signInWithPassword({ email, password }));
  ok(await client.rpc("g1_complete_profile", { nickname: label, birth_date: "2001-01-01" }));
  if (admin) ok(await service.from("profiles").update({ role: "admin" }).eq("id", identity.user.id));
  return { client, cookie: [...jar].map(([name, value]) => name + "=" + value).join("; ") };
}

test("P2 live-only API against real Supabase and Next.js", { timeout: 90000 }, async (t) => {
  const [author, reader, admin, third] = await Promise.all([
    account("author"), account("reader"), account("admin", true), account("third"),
  ]);
  const a = author.client;
  const b = reader.client;
  const c = third.client;
  const operator = admin.client;
  const { id: post } = ok(await p2(a, "create_post", {
    category: "planning", title: "P2 integration " + suffix, body: "body",
    poll: { question: "Choose one", closes_at: iso(24), options: ["One", "Two"] },
  }));
  const query = { category: "planning", sort: "new" };
  const detail = ok(await p2(guest, "post", { id: post }));
  const { id: poll, options } = detail.poll;
  const first = options[0].id;
  const second = options[1].id;
  await t.test("anonymous read only, paginated feed, ownership and private raw tables", async () => {
    assert.equal(detail.data_scope, "live");
    assert.equal(detail.author.mine, false);
    assert.equal("author_id" in detail, false);
    assert.equal(ok(await p2(guest, "posts", { ...query, limit: 1 })).items.length, 1);
    await error(p2(guest, "create_post", query), "UNAUTHENTICATED");
    await error(p2(b, "update_post", { id: post, title: "forbidden" }), "FORBIDDEN");
    assert.ok((await b.schema("moit_private").from("p2_reports").select("*")).error);
  });
  await t.test("concurrent votes, change, cancel, lifetime lock and closure", async () => {
    const cast = await Promise.all([p2(b, "poll_vote", { id: poll, option_id: first }), p2(b, "poll_vote", { id: poll, option_id: second })]);
    cast.forEach(ok);
    const responses = ok(await p2(a, "poll_responses", { id: poll }));
    assert.equal(responses.length, 1);
    assert.equal("user_id" in responses[0], false);
    await error(p2(b, "poll_responses", { id: poll }), "FORBIDDEN");
    ok(await p2(b, "poll_vote", { id: poll, option_id: first }));
    const canceled = ok(await p2(b, "poll_vote", { id: poll, option_id: null }));
    assert.equal(canceled.total_votes, 0);
    assert.equal(canceled.locked, true);
    await error(p2(a, "update_post", { id: post, poll: null }), "POLL_LOCKED");
    assert.equal(ok(await p2(a, "poll_close", { id: poll })).open, false);
    await error(p2(b, "poll_vote", { id: poll, option_id: first }), "POLL_CLOSED");
  });
  await t.test("comment cursor, edits, deleted and reported bodies, block and report restrictions", async () => {
    const comment = ok(await p2(b, "add_comment", { id: post, body: "original" }));
    const thirdComment = ok(await p2(c, "add_comment", { id: post, body: "second" }));
    const page = ok(await p2(a, "comments", { id: post, limit: 1 }));
    assert.equal(page.items.length, 1);
    assert.ok(page.next_cursor);
    assert.equal(ok(await p2(a, "comments", { id: post, cursor: page.next_cursor })).items.length, 1);
    await error(p2(a, "update_comment", { id: comment.id, body: "unauthorized" }), "FORBIDDEN");
    assert.equal(ok(await p2(b, "update_comment", { id: comment.id, body: "edited" })).body, "edited");
    await error(p2(b, "add_comment", { id: post, body: "rapid" }), "RATE_LIMITED");
    const input = { id: comment.id, target_type: "community_comment", reason: "other" };
    await error(p2(a, "report", { ...input, detail: "a".repeat(501) }), "VALIDATION_ERROR");
    const duplicateReceipts = await Promise.all([p2(a, "report", input), p2(a, "report", input)]);
    const receipt = ok(duplicateReceipts[0]);
    assert.equal(ok(duplicateReceipts[1]).id, receipt.id);
    await error(p2(a, "report", { ...input, id: thirdComment.id }), "RATE_LIMITED");
    assert.equal(ok(await p2(a, "comments", { id: post })).items.find(x => x.id === comment.id).body, null);
    assert.equal(ok(await p2(b, "comments", { id: post })).items.find(x => x.id === comment.id).body, "edited");
    await error(p2(a, "admin_reports"), "FORBIDDEN");
    assert.ok(ok(await p2(operator, "admin_reports")).some(x => x.id === receipt.id && x.evidence.body === "edited"));
    assert.ok(ok(await p2(b, "my_activity")).comments.some(x => x.id === comment.id));
    assert.ok(ok(await p2(a, "my_activity")).posts.some(x => x.id === post));
    const blocked = ok(await p2(b, "block_author", { id: post, target_type: "community_post" }));
    await error(p2(b, "post", { id: post }), "NOT_FOUND");
    await error(p2(b, "add_comment", { id: post, body: "blocked" }), "NOT_FOUND");
    assert.deepEqual(ok(await p2(a, "blocks")), []);
    ok(await p2(b, "unblock", { id: blocked.blocked_user_id }));
    assert.equal(ok(await p2(b, "post", { id: post })).id, post);
    ok(await p2(c, "delete_comment", { id: thirdComment.id }));
    assert.equal(ok(await p2(a, "comments", { id: post })).items.find(x => x.id === thirdComment.id).body, null);
  });

  await t.test("my voted posts are scoped, ordered, and filtered on deletion, block and cancellation", async () => {
    const make = async (client, title) => {
      const { id } = ok(await p2(client, "create_post", {
        category: "planning", title, body: "fixture",
        poll: { question: "Choose", options: ["One", "Two"], closes_at: iso(2) },
      }));
      return ok(await p2(client, "post", { id }));
    };
    const firstPost = await make(b, "First activity " + suffix);
    const secondPost = await make(c, "Second activity " + suffix);
    const voterActivity = async (client) => ok(await client.rpc("p2_my_community_activity")).voted_posts;
    const cast = (item, index) => p2(a, "poll_vote", { id: item.poll.id, option_id: item.poll.options[index].id });
    ok(await cast(firstPost, 0));
    ok(await cast(secondPost, 0));
    assert.deepEqual((await voterActivity(a)).map(item => item.id), [secondPost.id, firstPost.id]);
    ok(await cast(firstPost, 1));
    const updated = await voterActivity(a);
    assert.deepEqual(updated.map(item => item.id), [firstPost.id, secondPost.id]);
    assert.deepEqual(updated[0].poll, { open: true, total_votes: 1, my_option_id: firstPost.poll.options[1].id });
    assert.deepEqual(await voterActivity(b), []);
    ok(await p2(b, "poll_close", { id: firstPost.poll.id }));
    assert.equal((await voterActivity(a))[0].poll.open, false);
    const block = ok(await p2(a, "block_author", { id: firstPost.id, target_type: "community_post" }));
    assert.deepEqual((await voterActivity(a)).map(item => item.id), [secondPost.id]);
    ok(await p2(a, "unblock", { id: block.blocked_user_id }));
    ok(await p2(a, "poll_vote", { id: secondPost.poll.id, option_id: null }));
    assert.deepEqual((await voterActivity(a)).map(item => item.id), [firstPost.id]);
    ok(await p2(b, "delete_post", { id: firstPost.id }));
    assert.deepEqual(await voterActivity(a), []);
    assert.ok((await guest.rpc("p2_my_community_activity")).error);
  });

  const transition = async (client, id, action) => ok(await client.rpc("g1_transition_event", { event_id: id, action }));
  async function published(start, end) {
    const id = ok(await a.rpc("g1_save_event_draft", { event_id: null, patch: {
      title: "P2 isolated " + suffix, category: "exhibition", description: "Fixture",
      organizer_name: "P2 QA", venue: "Fixture", source_note: "Isolated",
      start_at: iso(start), end_at: iso(end), end_schedule_type: "scheduled",
      eligibility: "public", age_policy: "unrestricted", fee: 0, application_method: "walk_in", application_channel: "none",
    } }));
    await transition(a, id, "submit_review");
    await transition(operator, id, "approve");
    await transition(a, id, "publish");
    return id;
  }
  const event = await published(-1, 48);
  await t.test("chat authenticated history, compound cursor, ownership and attendance", async () => {
    await error(p2(guest, "messages", { id: event }), "UNAUTHENTICATED");
    assert.ok((await b.from("p2_chat_signal").select("*")).error);
    const expired = await published(-2, 48);
    ok(await service.from("events").update({end_at: iso(-1)}).eq("id", expired));
    await error(p2(b, "send_message", { id: expired, body: "past planned end" }), "CHAT_READ_ONLY");
    assert.equal(ok(await p2(b, "messages", { id: expired })).access.reason, "scheduled_end_unconfirmed");
    await transition(a, expired, "cancel");
    await error(p2(b, "messages", { id: expired }), "NOT_FOUND");
    await error(p2(b, "set_attendance", { id: event, attended: true }), "NOT_FOUND");
    const message = ok(await p2(a, "send_message", { id: event, body: "First" }));
    const initial = ok(await p2(b, "messages", { id: event }));
    assert.deepEqual(initial.resume_cursor, { created_at: message.created_at, id: message.id });
    assert.equal(ok(await p2(b, "messages", { id: event, cursor: initial.resume_cursor })).messages.length, 0);
    await error(p2(b, "delete_message", { id: message.id }), "FORBIDDEN");
    ok(await p2(a, "delete_message", { id: message.id }));
    assert.equal(ok(await p2(b, "messages", { id: event })).messages[0].body, null);
    const ended = await published(-2, 48);
    await transition(a, ended, "end");
    const nowAttended = await Promise.all([p2(b, "set_attendance", { id: ended, attended: true }), p2(b, "set_attendance", { id: ended, attended: true })]);
    nowAttended.forEach(ok);
    assert.equal(ok(await p2(b, "attendances")).filter(x => x.event_id === ended).length, 1);
    assert.equal(ok(await p2(c, "attendances")).some(x => x.event_id === ended), false);
    ok(await p2(b, "set_attendance", { id: ended, attended: false }));
    assert.equal(ok(await p2(b, "attendances")).some(x => x.event_id === ended), false);
    ok(await service.from("events").update({ended_at: iso(-25)}).eq("id", ended));
    assert.equal(ok(await p2(b, "messages", { id: ended })).access.reason, "ended");
    ok(await service.from("events").update({ended_at: iso(-31*24)}).eq("id", ended));
    await error(p2(b, "messages", { id: ended }), "NOT_FOUND");
  });
  await t.test("actual Next SSE change notification and access revocation", { timeout: 40000 }, async () => {
    const origin = "http://127.0.0.1:39196";
    const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "39196"], {
      env: { ...process.env, MOIT_AUTH_ORIGIN: origin, MOIT_DEMO_MODE: "false", MOIT_INTERNAL_DATA: "false" },
      stdio: "ignore",
    });
    const streamAbort = new AbortController();
    try {
      for (let attempt = 0; attempt < 40; attempt++) {
        if (child.exitCode !== null) throw new Error("Next exited");
        try { if ((await fetch(origin + "/api/shared/session", { signal: AbortSignal.timeout(5000) })).ok) break; } catch { /* wait for startup */ }
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      const path = origin + "/api/shared/p2/events/" + event + "/stream";
      assert.equal((await fetch(path, { signal: AbortSignal.timeout(10000) })).status, 401);
      const response = await fetch(path, { headers: { cookie: reader.cookie }, signal: streamAbort.signal });
      assert.equal(response.status, 200);
      const stream = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      async function wait(kind) {
        while (!buffer.includes("event: " + kind + "\n")) {
          const part = await stream.read().catch((cause) => {
            throw new Error("Stream interrupted before " + kind + " (" + [...buffer.matchAll(/^event: ([a-z]+)$/gm)].map((match) => match[1]).join(",") + ")", { cause });
          });
          if (part.done) throw new Error("Stream closed before " + kind + " (" + [...buffer.matchAll(/^event: ([a-z]+)$/gm)].map(match => match[1]).join(",") + ")");
          buffer += decoder.decode(part.value, { stream: true });
        }
      }
      const timeout = setTimeout(() => streamAbort.abort(), 14000);
      try {
        await wait("ready");
        ok(await p2(c, "send_message", { id: event, body: "Realtime fixture body" }));
        await wait("change");
        assert.equal(buffer.includes("Realtime fixture body"), false);
        await transition(a, event, "unpublish");
        await wait("revoked");
        await error(p2(b, "messages", { id: event }), "NOT_FOUND");
      } finally { clearTimeout(timeout); streamAbort.abort(); }
    } finally { child.kill("SIGTERM"); }
  });
});
