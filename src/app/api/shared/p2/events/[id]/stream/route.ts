import { createClient } from "@supabase/supabase-js";
import { failed, g1Response, getChatAccess } from "@/lib/supabase/g1";
import { createG1Client } from "@/lib/supabase/server";

export const maxDuration = 30;

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteContext<"/api/shared/p2/events/[id]/stream">) {
  const { id } = await params;
  if (!uuid.test(id)) return g1Response(failed("NOT_FOUND"));
  if (request.headers.get("sec-fetch-site") === "cross-site") return g1Response(failed("FORBIDDEN"));

  const access = await getChatAccess(id, true);
  const checkAccess = await accessClient(id);
  if ("error" in access) return g1Response(access);
  if (!checkAccess) return g1Response(failed("FORBIDDEN"));

  const allowed = checkAccess;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return g1Response(failed("INTERNAL_ERROR"));

  const service = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const channel = service.channel("p2-event:" + id, { config: { private: true } });
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let checking = false;
      let pending: "ready" | "change" | "heartbeat" | null = null;
      const emit = (kind: string) => controller.enqueue(encoder.encode("event: " + kind + "\ndata: {}\n\n"));
      const end = (reason?: string) => {
        if (closed) return;
        closed = true;
        if (reason) emit(reason);
        clearInterval(heartbeat);
        clearTimeout(rotate);
        request.signal.removeEventListener("abort", cleanup);
        void service.removeChannel(channel).finally(() => service.realtime.disconnect());
        controller.close();
      };
      async function check(kind: "ready" | "change" | "heartbeat") {
        if (closed) return;
        if (checking) {
          if (!pending || kind === "change") pending = kind;
          return;
        }
        checking = true;
        do {
          pending = null;
          const permitted = await allowed();
          if (closed) return;
          if (!permitted) { end("revoked"); return; }
          emit(kind);
          if (pending) kind = pending;
        } while (pending);
        checking = false;
      }
      const heartbeat = setInterval(() => { void check("heartbeat"); }, 3000);
      const rotate = setTimeout(() => end(), 22000);
      cleanup = () => end();
      request.signal.addEventListener("abort", cleanup, { once: true });
      if (request.signal.aborted) { end(); return; }
      channel.on("postgres_changes", {
        event: "*", schema: "public", table: "p2_chat_signal", filter: "event_id=eq." + id,
      }, () => { void check("change"); }).subscribe((status) => {
        if (status === "SUBSCRIBED") void check("ready");
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") end("failed");
      });
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}

async function accessClient(id: string) {
  try {
    const client = await createG1Client();
    const check = async () => {
      try {
        const { data, error } = await client.auth.getUser();
        if (error || !data.user) return false;
        const result = await client.rpc("g1_chat_access", { event_id: id });
        return !result.error;
      } catch { return false; }
    };
    return await check() ? check : null;
  } catch { return null; }
}
