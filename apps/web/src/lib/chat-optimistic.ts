import type { QueryClient } from "@tanstack/react-query";
import type { DMMessage } from "../hooks/query/useDMsQuery";
import type { GameChatMessage, GameChatPayload } from "../hooks/query/useGameChatQuery";

/** Client-only id prefix - never collide with server UUIDs. */
export function newChatClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `local-${crypto.randomUUID()}`;
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isLocalChatId(id: string): boolean {
  return id.startsWith("local-");
}

type DmInfiniteData = {
  pages: Array<{
    messages?: DMMessage[];
    threadId?: string;
    meta?: unknown;
  }>;
  pageParams: unknown[];
};

function sortByCreatedAt<T extends { created_at: string }>(rows: T[]): T[] {
  return [...rows]
    .filter((row) => Boolean(row))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

/** Query cache token: same string `useGameChatQuery` stores (`token ?? ""`). */
function gameChatCacheTokens(token: string): string[] {
  const raw = token ?? "";
  const trimmed = raw.trim();
  if (!trimmed) return [];
  return raw === trimmed ? [raw] : [raw, trimmed];
}

function findGameChatCacheToken(qc: QueryClient, gameId: string, token: string): string | null {
  const gid = gameId.trim();
  if (!gid) return null;
  for (const cacheToken of gameChatCacheTokens(token)) {
    if (qc.getQueryData(["game-chat", gid, cacheToken])) return cacheToken;
  }
  return null;
}

/** Painted query token when present; otherwise the same key `useGameChatQuery` uses. */
export function gameChatWriteToken(qc: QueryClient, gameId: string, token: string): string {
  return findGameChatCacheToken(qc, gameId, token) ?? token ?? "";
}

/** Append / upsert an optimistic DM into every matching infinite-messages cache. */
export function upsertOptimisticDmMessage(qc: QueryClient, threadId: string, msg: DMMessage): void {
  const tid = threadId.trim();
  if (!tid || !msg.id) return;
  qc.setQueriesData<DmInfiniteData>({ queryKey: ["dms", "messages", "infinite", tid] }, (old) => {
    if (!old?.pages?.length) {
      return {
        pages: [{ messages: [msg], threadId: tid }],
        pageParams: [0],
      };
    }
    const pages = old.pages.map((page, index) => {
      const rest = (page.messages ?? []).filter((m) => m.id !== msg.id);
      if (index === 0) {
        return { ...page, messages: [...rest, msg] };
      }
      return { ...page, messages: rest };
    });
    return { ...old, pages };
  });
}

/** Replace a local optimistic row with the server message (dedupe by server id). */
export function commitOptimisticDmMessage(
  qc: QueryClient,
  threadId: string,
  clientId: string,
  serverMsg: DMMessage,
): void {
  const tid = threadId.trim();
  if (!tid || !clientId || !serverMsg?.id) return;
  qc.setQueriesData<DmInfiniteData>({ queryKey: ["dms", "messages", "infinite", tid] }, (old) => {
    if (!old?.pages?.length) {
      return {
        pages: [{ messages: [serverMsg], threadId: tid }],
        pageParams: [0],
      };
    }
    const pages = old.pages.map((page, index) => {
      const rest = (page.messages ?? []).filter((m) => m.id !== clientId && m.id !== serverMsg.id);
      if (index === 0) {
        return { ...page, messages: [...rest, serverMsg] };
      }
      return { ...page, messages: rest };
    });
    return { ...old, pages };
  });
}

/** Mark a local DM row failed (keep bubble; do not wipe siblings). */
export function failOptimisticDmMessage(qc: QueryClient, threadId: string, clientId: string): void {
  const tid = threadId.trim();
  if (!tid || !clientId) return;
  qc.setQueriesData<DmInfiniteData>({ queryKey: ["dms", "messages", "infinite", tid] }, (old) => {
    if (!old?.pages?.length) return old;
    const pages = old.pages.map((page) => ({
      ...page,
      messages: (page.messages ?? []).map((m) =>
        m.id === clientId
          ? { ...m, receipt: "failed" as const, local_status: "failed" as const }
          : m,
      ),
    }));
    return { ...old, pages };
  });
}

/** Invalidate DM list/request queries without refetching open thread messages. */
export function invalidateDmListsOnly(qc: QueryClient): void {
  void qc.invalidateQueries({
    predicate: (q) => {
      const key = q.queryKey;
      if (key[0] !== "dms") return false;
      return key[1] !== "messages";
    },
  });
}

export function upsertOptimisticGameChatMessage(
  qc: QueryClient,
  gameId: string,
  token: string,
  msg: GameChatMessage,
): void {
  const gid = gameId.trim();
  if (!gid || !msg.id) return;
  const cacheToken = gameChatWriteToken(qc, gid, token);
  qc.setQueryData<GameChatPayload>(["game-chat", gid, cacheToken], (old) => {
    if (!old) {
      return {
        enabled: true,
        can_toggle: false,
        can_post: true,
        unread_count: 0,
        messages: [msg],
      };
    }
    const prev = Array.isArray(old.messages) ? old.messages : [];
    const rest = prev.filter((m) => m?.id && m.id !== msg.id);
    return { ...old, messages: sortByCreatedAt([...rest, msg]) };
  });
}

/** Merge a live WS / POST message into the open game-chat cache without a refetch race. */
export function applyIncomingGameChatMessage(
  qc: QueryClient,
  gameId: string,
  token: string,
  msg: GameChatMessage,
  myUserId?: string | null,
): boolean {
  const gid = gameId.trim();
  const cacheToken = findGameChatCacheToken(qc, gid, token);
  if (!gid || !cacheToken || !msg?.id) return false;
  let applied = false;
  qc.setQueryData<GameChatPayload>(["game-chat", gid, cacheToken], (old) => {
    if (!old) return old;
    applied = true;
    const prev = Array.isArray(old.messages) ? old.messages : [];
    const clientId = (msg.client_id || "").trim();
    const rest = prev.filter(
      (m) =>
        Boolean(m?.id) &&
        m.id !== msg.id &&
        (!clientId || (m.id !== clientId && m.client_id !== clientId)),
    );
    const mine = Boolean(myUserId) && msg.user_id === myUserId;
    const already = prev.some(
      (m) =>
        Boolean(m?.id) &&
        (m.id === msg.id || (clientId && (m.id === clientId || m.client_id === clientId))),
    );
    const unread =
      mine || already
        ? old.unread_count
        : (typeof old.unread_count === "number" ? old.unread_count : 0) + 1;
    const prevHit = prev.find(
      (m) =>
        Boolean(m?.id) &&
        (m.id === msg.id || (clientId && (m.id === clientId || m.client_id === clientId))),
    );
    // Live message payloads can omit receipt counts. Keep the painted seen
    // badge until the debounced read refresh replaces it with server counts.
    const incomingSeen = typeof msg.seen_count === "number" ? msg.seen_count : 0;
    const prevSeen = typeof prevHit?.seen_count === "number" ? prevHit.seen_count : 0;
    const incomingTotal = typeof msg.seen_total === "number" ? msg.seen_total : 0;
    const prevTotal = typeof prevHit?.seen_total === "number" ? prevHit.seen_total : 0;
    return {
      ...old,
      unread_count: unread,
      messages: sortByCreatedAt([
        ...rest,
        {
          ...msg,
          local_status: null,
          seen_count: incomingSeen > 0 ? incomingSeen : prevSeen,
          seen_total: incomingTotal > 0 ? incomingTotal : prevTotal,
        },
      ]),
    };
  });
  return applied;
}

/** True when the open game-chat query already has a painted payload. */
export function hasGameChatCache(qc: QueryClient, gameId: string, token: string): boolean {
  return Boolean(findGameChatCacheToken(qc, gameId, token));
}

const gameChatSeenRefreshTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Read receipts must refresh seen counts on the open thread.
 * Debounce so a mark-read burst cannot storm GET /chat or wipe an in-flight send.
 */
export function scheduleGameChatSeenRefresh(qc: QueryClient, gameId: string) {
  const gid = gameId.trim();
  if (!gid) return;
  const prev = gameChatSeenRefreshTimers.get(gid);
  if (prev) clearTimeout(prev);
  gameChatSeenRefreshTimers.set(
    gid,
    setTimeout(() => {
      gameChatSeenRefreshTimers.delete(gid);
      void qc.invalidateQueries({ queryKey: ["game-chat", gid] });
    }, 200),
  );
}

export function commitOptimisticGameChatMessage(
  qc: QueryClient,
  gameId: string,
  token: string,
  clientId: string,
  serverMsg: GameChatMessage,
): void {
  const gid = gameId.trim();
  if (!gid || !clientId || !serverMsg?.id) return;
  const cacheToken = gameChatWriteToken(qc, gid, token);
  qc.setQueryData<GameChatPayload>(["game-chat", gid, cacheToken], (old) => {
    if (!old) {
      return {
        enabled: true,
        can_toggle: false,
        can_post: true,
        unread_count: 0,
        messages: [serverMsg],
      };
    }
    const prev = Array.isArray(old.messages) ? old.messages : [];
    const prevHit = prev.find((m) => m?.id && (m.id === clientId || m.id === serverMsg.id));
    const rest = prev.filter((m) => m?.id && m.id !== clientId && m.id !== serverMsg.id);
    const incomingSeen = typeof serverMsg.seen_count === "number" ? serverMsg.seen_count : 0;
    const prevSeen = typeof prevHit?.seen_count === "number" ? prevHit.seen_count : 0;
    const incomingTotal = typeof serverMsg.seen_total === "number" ? serverMsg.seen_total : 0;
    const prevTotal = typeof prevHit?.seen_total === "number" ? prevHit.seen_total : 0;
    return {
      ...old,
      messages: sortByCreatedAt([
        ...rest,
        {
          ...serverMsg,
          seen_count: incomingSeen > 0 ? incomingSeen : prevSeen,
          seen_total: incomingTotal > 0 ? incomingTotal : prevTotal,
        },
      ]),
    };
  });
}

export function failOptimisticGameChatMessage(
  qc: QueryClient,
  gameId: string,
  token: string,
  clientId: string,
): void {
  const gid = gameId.trim();
  if (!gid || !clientId) return;
  const cacheToken = gameChatWriteToken(qc, gid, token);
  qc.setQueryData<GameChatPayload>(["game-chat", gid, cacheToken], (old) => {
    if (!old) return old;
    const prev = Array.isArray(old.messages) ? old.messages : [];
    return {
      ...old,
      messages: prev.map((m) =>
        m?.id === clientId ? { ...m, local_status: "failed" as const } : m,
      ),
    };
  });
}
