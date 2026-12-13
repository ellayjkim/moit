import { afterEach, expect, it, vi } from "vitest";
import { subscribeEventMessages } from "./p2-subscribe";

afterEach(() => vi.unstubAllGlobals());

it("refreshes only on invalidation and closes when access is revoked", () => {
  class EventSourceStub extends EventTarget {
    static CLOSED = 2;
    static readonly instances: EventSourceStub[] = [];
    readyState = 1;
    close = vi.fn();
    constructor(readonly url: string) {
      super();
      EventSourceStub.instances.push(this);
    }
  }
  vi.stubGlobal("EventSource", EventSourceStub);
  const onChange = vi.fn();
  const onStatus = vi.fn();
  const dispose = subscribeEventMessages("local-event", { onChange, onStatus });
  const [connection] = EventSourceStub.instances;
  expect(connection?.url).toBe("/api/shared/p2/events/local-event/stream");
  connection?.dispatchEvent(new Event("ready"));
  connection?.dispatchEvent(new Event("change"));
  expect(onChange).toHaveBeenCalledTimes(2);
  connection?.dispatchEvent(new Event("revoked"));
  connection?.dispatchEvent(new Event("change"));
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onStatus.mock.calls).toEqual([["SUBSCRIBED"], ["ACCESS_REVOKED"]]);
  dispose();
  expect(connection?.close).toHaveBeenCalledTimes(1);
});
