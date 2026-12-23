import { describe, expect, it } from "vitest";
import { dmThreadFromSendResponse } from "./dm-send-open";

describe("dmThreadFromSendResponse", () => {
  it("reads thread_id from the first-DM root payload", () => {
    expect(
      dmThreadFromSendResponse({
        thread_id: "thread-1",
        request: { id: "req-1", status: "pending", thread_id: "thread-1" },
      }),
    ).toEqual({
      threadId: "thread-1",
      requestId: "req-1",
      canCompose: false,
      status: "pending",
    });
  });

  it("falls back to request.thread_id when the root field is empty", () => {
    expect(
      dmThreadFromSendResponse({
        thread_id: null,
        request: { id: "req-2", status: "accepted", thread_id: "thread-2" },
      }),
    ).toEqual({
      threadId: "thread-2",
      requestId: "req-2",
      canCompose: true,
      status: "accepted",
    });
  });

  it("returns null when no thread id is present", () => {
    expect(dmThreadFromSendResponse({ request: { id: "req-3", status: "pending" } })).toBeNull();
  });
});
