export type DmSendOpenPayload = {
  thread_id?: string | null;
  message?: { thread_id?: string | null } | null;
  request?: { id?: string; status?: string; thread_id?: string | null } | null;
};

export type DmSendOpenResult = {
  threadId: string;
  requestId?: string;
  canCompose: boolean;
  status?: string;
};

/** First-DM POST may echo thread_id on the root, seed message, or request row. */
export function dmThreadFromSendResponse(data: DmSendOpenPayload): DmSendOpenResult | null {
  const threadId = (
    data.thread_id ||
    data.message?.thread_id ||
    data.request?.thread_id ||
    ""
  ).trim();
  if (!threadId) return null;
  const status = (data.request?.status || "").trim();
  const requestId = (data.request?.id || "").trim();
  return {
    threadId,
    requestId: requestId || undefined,
    canCompose: !data.request || status === "accepted",
    status: status || undefined,
  };
}
