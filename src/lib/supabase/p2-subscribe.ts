"use client";

import type { SubscribeEventMessages } from "@/types/p2-contract";

export const subscribeEventMessages: SubscribeEventMessages = (eventId, handlers) => {
  const url = "/api/shared/p2/events/" + encodeURIComponent(eventId) + "/stream";
  const stream = new EventSource(url);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    stream.close();
  };
  const onError = () => {
    if (closed) return;
    if (stream.readyState === EventSource.CLOSED) {
      close();
      handlers.onStatus("CLOSED");
    } else {
      handlers.onStatus("CHANNEL_ERROR");
    }
  };
  stream.addEventListener("ready", () => {
    if (closed) return;
    handlers.onStatus("SUBSCRIBED");
    handlers.onChange();
  });
  stream.addEventListener("change", () => { if (!closed) handlers.onChange(); });
  stream.addEventListener("revoked", () => { close(); handlers.onStatus("ACCESS_REVOKED"); });
  stream.addEventListener("failed", () => { if (!closed) handlers.onStatus("CHANNEL_ERROR"); });
  stream.onerror = onError;
  return close;
};
