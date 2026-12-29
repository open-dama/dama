"use client";

import { InMatchAdOverlay } from "@/components/ads/InMatchAdOverlay";
import { SignInLink } from "@/components/auth/SignInLink";
import { CupCampaignMatchNote } from "@/components/campaign/CupCampaignMatchNote";
import { GameChatPanel } from "@/components/chat/GameChatPanel";
import { MatchIntroOverlay } from "@/components/chat/MatchIntroOverlay";
import { MatchResultOverlay } from "@/components/chat/MatchResultOverlay";
import { GameMoveHistory } from "@/components/game/GameMoveHistory";
import { MatchScoreLine } from "@/components/game/MatchScoreLine";
import { OnlineStatusDot } from "@/components/play-rail/OnlineStatusDot";
import { PlayBoardSizeField } from "@/components/play-rail/PlayBoardSizeField";
import { PlayRailAside } from "@/components/play-rail/PlayRailAside";
import { PlayRailScrollPort } from "@/components/play-rail/PlayRailScrollPort";
import type { RailPlayer } from "@/components/play-rail/PlayerListRow";
import { BoardSeatBar } from "@/components/play/BoardSeatBar";
import { MatchPauseOverlay } from "@/components/play/MatchPauseOverlay";
import { OfficialPauseActivityStrip } from "@/components/play/OfficialPauseActivityStrip";
import { OfficialPauseBanner } from "@/components/play/OfficialPauseBanner";
import { PlayBoardColumn } from "@/components/play/PlayBoardColumn";
import { PlayPauseStopActions } from "@/components/play/PlayPauseStopActions";
import { SmartBoardHost } from "@/components/play/SmartBoardHost";
import { useServerMatchClocks } from "@/components/player/MatchClock";
import { DamaUserAvatar } from "@/components/ui/DamaUserAvatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FetchProgressBar } from "@/components/ui/fetch-progress";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BoardAreaSkeleton,
  BoardColumnSkeleton,
  FormCardSkeleton,
  PlayHubSkeleton,
  ShimmerBlock,
} from "@/components/ui/shimmer-skeletons";
import { useAbandonGameMutation } from "@/hooks/mutation/useAbandonGameMutation";
import { usePauseGameMutation } from "@/hooks/mutation/usePauseGameMutation";
import { useResumeGameMutation } from "@/hooks/mutation/useResumeGameMutation";
import { useStartGameMutation } from "@/hooks/mutation/useStartGameMutation";
import { useBoardRulesQuery } from "@/hooks/query/useBoardRulesQuery";
import {
  type GameChatMessage,
  applyIncomingGameChatMessage,
  scheduleGameChatSeenRefresh,
  useGameChatQuery,
} from "@/hooks/query/useGameChatQuery";
import { gameStateQueryKey, useGameStateQuery } from "@/hooks/query/useGameStateQuery";
import { refreshPlayerNotifications } from "@/hooks/query/useNotificationsQuery";
import { useOfficialPauseChromeQuery } from "@/hooks/query/useOfficialPauseChromeQuery";
import { usePlayChromeQuery } from "@/hooks/query/usePlayChromeQuery";
import { usePlayRailChromeQuery } from "@/hooks/query/usePlayRailChromeQuery";
import { useProgressionQuery } from "@/hooks/query/useProgressionQuery";
import { usePublicPlayerQuery } from "@/hooks/query/usePublicPlayerQuery";
import { useRestFeatureFlagsQuery } from "@/hooks/query/useRestFeatureFlagsQuery";
import { releaseBodyPointerEvents } from "@/hooks/use-deferred-dialog-selection";
import { authHeaders, resolveWsUrl, restClient } from "@/lib/api";
import { isApiClientError } from "@/lib/api-client-error";
import { applyOptimisticDraughtsMove } from "@/lib/applyOptimisticDraughtsMove";
import {
  armAudioGestureResume,
  playGameNotify,
  resumeGameAudio,
  unlockGameAudio,
} from "@/lib/audio-notify";
import { patchAvatarEverywhere } from "@/lib/avatar-cache-patch";
import { pieceSeatNames, usePiecePalette } from "@/lib/board-palette";
import { allowedBoardSizes, boardSizeChromeLabel } from "@/lib/board-size-choice";
import {
  PLY_IDLE_FAIL_OPEN_MS,
  PLY_SYNC_IDLE_GRACE_MS,
  runWhenPlyIdle,
  useBoardViewMode,
} from "@/lib/board-view";
import { notifyIncomingChatMessage } from "@/lib/chat-message-notify";
import { CountryFlag } from "@/lib/country-flag";
import { formatDmUnreadBadge } from "@/lib/dm-unread-badge";
import { getMatchCaptureScores } from "@/lib/game-board-stats";
import { fireGameDefeatPulse, fireGameVictoryCelebration } from "@/lib/game-victory";
import {
  mergeBoardStateAfterPlayerMove,
  mergeBoardStateAfterReconnect,
  mergeRemoteBoardState,
} from "@/lib/gameBoardStateMerge";
import {
  activeClockPlayer,
  boardsEqual,
  isBoardPlySynced,
  isGameClosedPayload,
  isStopClosedPayload,
  isTerminalBoardSynced,
  lastBoardAfter,
  syncTerminalBoard,
  withResolvedOutcome,
} from "@/lib/gameOutcome";
import {
  invalidateAvatarSurfaces,
  invalidateFeatureFlags,
  invalidateMe,
  invalidatePublicPlayer,
} from "@/lib/invalidate";
import {
  applyOfficialPauseFmt,
  buildOfficialPausedBannerLines,
  buildPauseOverlayCopy,
  isOfficialPause,
  officialPauseRoleLabel,
} from "@/lib/official-pause-display";
import { isOtpSessionVerified, subscribeOtpSession } from "@/lib/otp-session";
import {
  getActivePlayBoardGameId,
  isLeavePauseSilentError,
  isPauseInflight,
  markManualResume,
  pauseFailureLabel,
  pauseGameOnLeave,
  setActivePlayBoardGameId,
  takeManualResume,
} from "@/lib/pause-active-game";
import { formatPlayerNameDisplay } from "@/lib/play-rail-display";
import {
  clearStoredPlaySession,
  isPlayerPlaySurface,
  patchStoredPlayPaused,
  readStoredPlaySession,
  storePlaySession,
} from "@/lib/play-session-storage";
import {
  mobilePlayBoardColumnClass,
  mobilePlayBoardMaxHeightClass,
  mobilePlayBoardShimmerHeightClass,
  mobilePlayBoardStandaloneHeightClass,
  playHubDesktopHeightClass,
  playHubFillHeightClass,
  playRailInnerListScrollClass,
  playRailStickyMainClass,
  playRailStickySubClass,
} from "@/lib/player-shell-ui";
import { ensurePracticeToken } from "@/lib/practice-token";
import { cn } from "@/lib/utils";
import { useAuthHydrated, useAuthStore } from "@/store/auth";
import { useShellChromeStore } from "@/store/shell-chrome";
import type { BoardCell, GamePayload, GameWsMessage } from "@/types/game";
import { isOfficialPauseChromeReady } from "@/types/official-pause-chrome";
import { isPlayChromeReady } from "@/types/play-chrome";
import { isPlayRailChromeReady } from "@/types/play-rail-chrome";
import { useQueryClient } from "@tanstack/react-query";
import { Box, Check, Layers, RefreshCw, Share2, Timer } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";

// No loading skeleton: remount/keep-alive must not flash BoardAreaSkeleton (lists/tables parity).
const DraughtsScene3D = dynamic(() => import("@/components/game/DraughtsScene3D"), {
  ssr: false,
  loading: () => null,
});
const DraughtsBoard2D = dynamic(() => import("@/components/game/DraughtsBoard2D"), {
  ssr: false,
  loading: () => null,
});

/** DB `id_truncate_chars` + `id_truncate_suffix` - never invent a fixed slice length. */
function formatGameIdDisplay(id: string, charsRaw: string, suffix: string): string {
  const n = Number.parseInt(charsRaw.trim(), 10);
  if (!Number.isFinite(n) || n <= 0) return id;
  if (id.length <= n) return id;
  return `${id.slice(0, n)}${suffix}`;
}

function countSidePieces(board: BoardCell[][], player: number): number {
  let n = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell && cell.p === player) n += 1;
    }
  }
  return n;
}

/** Turn chrome beside the seat title: `Name (Your turn)`. */
function seatTurnParen(hint?: string): string {
  const inner = (hint || "").trim().replace(/^\(+/, "").replace(/\)+$/, "").trim();
  return inner;
}

function LiveSeatBar({
  label,
  hint,
  clock,
  tone,
  captures,
  pieceSide = "light",
  online,
  playing,
  layout = "side",
  avatarThumbUrl,
  countryCode,
}: {
  label: string;
  hint?: string;
  clock?: ReactNode;
  tone: "muted" | "strong";
  captures?: number;
  /** Tracks live piece palette (`--dama-piece-light` / `--dama-piece-dark`). */
  pieceSide?: "light" | "dark";
  online?: boolean;
  playing?: boolean;
  layout?: "bar" | "side";
  avatarThumbUrl?: string | null;
  countryCode?: string | null;
}) {
  const turn = seatTurnParen(hint);
  const showPresence = online != null || playing != null;
  const a11y = [label, turn ? `(${turn})` : ""].filter(Boolean).join(" ");
  const thumb = (avatarThumbUrl || "").trim();
  const avatar = (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full font-semibold",
        layout === "side"
          ? "h-8 w-8 text-[11px] sm:h-9 sm:w-9 sm:text-xs"
          : "h-8 w-8 text-xs sm:h-9 sm:w-9 sm:text-sm",
      )}
      style={
        thumb
          ? undefined
          : {
              background:
                pieceSide === "light" ? "var(--dama-piece-light)" : "var(--dama-piece-dark)",
            }
      }
      aria-hidden
    >
      <DamaUserAvatar
        src={avatarThumbUrl}
        pieceSide={pieceSide}
        showMarkPlate={Boolean(thumb)}
        className="absolute inset-0 h-full w-full rounded-full"
      />
      {showPresence ? (
        <OnlineStatusDot
          online={online}
          playing={playing}
          className="shadow-[0_0_0_2px_var(--dama-surface)]"
        />
      ) : null}
    </span>
  );

  if (layout === "side") {
    return (
      <div
        className={cn(
          "flex w-full flex-col items-center gap-1 rounded-md px-0.5 py-1 text-center",
          tone === "strong" ? "bg-[var(--dama-surface)]" : "bg-[var(--dama-surface)]/60",
        )}
        title={a11y}
        aria-label={a11y}
      >
        {avatar}
        {clock ? (
          <div className="max-w-full shrink-0 [&_*]:text-[10px] sm:[&_*]:text-[11px]">{clock}</div>
        ) : null}
        {typeof captures === "number" ? (
          <span className="rounded bg-[var(--dama-panel)] px-1 py-px text-[9px] font-semibold tabular-nums text-[var(--dama-muted)]">
            {captures}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-w-0 max-w-[14rem] items-center justify-between gap-2 rounded-md px-2.5 py-1.5 sm:max-w-[16rem]",
        tone === "strong" ? "bg-[var(--dama-surface)]" : "bg-[var(--dama-surface)]/60",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {avatar}
        <p className="flex min-w-0 items-center gap-1 text-sm font-medium text-[var(--dama-text)]">
          <span className="min-w-0 truncate">{label}</span>
          {turn ? (
            <span className="shrink-0 text-[11px] font-normal text-[var(--dama-muted)]">
              ({turn})
            </span>
          ) : null}
          <CountryFlag code={countryCode} />
        </p>
        {typeof captures === "number" ? (
          <span className="shrink-0 rounded-md bg-[var(--dama-panel)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--dama-muted)]">
            {captures}
          </span>
        ) : null}
      </div>
      {clock ? <div className="shrink-0">{clock}</div> : null}
    </div>
  );
}

export type LivePlayEmbedApi = {
  phase: "menu" | "playing" | "finished";
  game: GamePayload | null;
  busy: boolean;
  bootstrapping: boolean;
  /** True while the board plane is still a skeleton (full-column shimmer required). */
  boardHydrating?: boolean;
  /** False while 3D WebGL has not painted - keep full-column host height (not 52svh stamp). */
  boardPlaneReady?: boolean;
  yourName: string;
  opponentName: string;
  /** Seat hover card player (avatar+name); null when no public id (e.g. AI). */
  yourHoverPlayer?: RailPlayer | null;
  opponentHoverPlayer?: RailPlayer | null;
  yourAvatarThumbUrl?: string | null;
  opponentAvatarThumbUrl?: string | null;
  yourCountryCode?: string | null;
  opponentCountryCode?: string | null;
  yourRating?: number | null;
  opponentRating?: number | null;
  yourTurnHint: string;
  oppTurnHint?: string;
  /** Whose clock should be white (Chess.com active timer; follows animating ply). */
  isYourTurn?: boolean;
  /** Visual clock seat - true while your clock is lit (may lag server turn during ply anim). */
  yourClockActive?: boolean;
  yourCaptures: number;
  opponentCaptures: number;
  /** 1 = light (bottom default), 2 = dark (flipped seat). */
  yourPlayer: 1 | 2 | null;
  /** Presence from GET /players (undefined = hide dot; AI opponent omits). */
  yourOnline?: boolean;
  yourPlaying?: boolean;
  opponentOnline?: boolean;
  opponentPlaying?: boolean;
  /** Your seat clock label (authoritative + interpolated). */
  seatClock: ReactNode;
  /** Opponent seat clock label (authoritative + interpolated). */
  opponentSeatClock?: ReactNode;
  boardNode: ReactNode;
  /** Intro/result covering full seat+board column (not board-square only). */
  boardCoverOverlay?: ReactNode;
  /** Flip + share + 2D/3D (same toolbar as standalone LivePlayHub). */
  boardControls: ReactNode;
  /** Scrollable move list for the right rail (not under the board). */
  historyNode: ReactNode;
  metaNode: ReactNode;
  resultNode: ReactNode;
  openStopConfirm?: () => void;
  paused?: boolean;
  pauseLabel?: string;
  pausePending?: boolean;
  pausePendingLabel?: string;
  onPause?: () => void;
  resumeLabel?: string;
  resumePending?: boolean;
  resumePendingLabel?: string;
  onResume?: () => void;
  pausedBlurb?: string;
  pauseRemainingMs?: number;
  pauseExpiresAtUnixMs?: number;
  pauseRemainingFmt?: string;
  /** Official pause notice lines (DB chrome); empty when not official. */
  officialPauseBannerLines?: string[];
  endLocalSession: () => void;
  restartAi: () => void;
  stopLabel: string;
  stopPending: boolean;
  stopPendingLabel: string;
  practiceBlurb: string;
};

export type LivePlayHubProps = {
  /** Start AI in-place on `/` without changing the URL. */
  embed?: {
    mode: "ai" | "practice";
    depth: number | null;
    /** Required for AI start - match_clock.presets seconds (Challenge parity). */
    timeControlSeconds?: number;
    /** Selected FMJD board size for this AI game only. */
    boardSize?: number;
  };
  onExitToLobby?: () => void;
  /** Keep HomePlayHub chrome; only inject board + live rail bits. */
  renderEmbedded?: (api: LivePlayEmbedApi) => ReactNode;
  /** When true (marketing `/` shell), fill parent height instead of 100dvh calc. */
  fillHeight?: boolean;
  /**
   * Keep-alive resume id when the URL dropped `gameId` (e.g. navigated to spectate).
   * HomePlayHub hides this hub instead of unmounting so the board does not re-shimmer.
   */
  forceGameId?: string | null;
  /** False while keep-alive hub is hidden off the play surface. */
  surfaceActive?: boolean;
};

/** Live AI/PvP - full layout, or embedded into HomePlayHub via renderEmbedded. */
export function LivePlayHub({
  embed,
  onExitToLobby,
  renderEmbedded,
  fillHeight = false,
  forceGameId = null,
  surfaceActive = true,
}: LivePlayHubProps = {}) {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const onPlaySurface = surfaceActive && isPlayerPlaySurface(pathname, searchParams);
  const token = useAuthStore((s) => s.token);
  const userId = useAuthStore((s) => s.user?.id);
  const [piecePalette] = usePiecePalette();
  const qc = useQueryClient();
  const gameEndFxRef = useRef(false);
  const gameIdParam =
    (forceGameId || "").trim() || searchParams.get("gameId") || searchParams.get("game_id");
  const modeParam = embed?.mode ?? searchParams.get("mode");
  const depthParam = embed?.depth != null ? String(embed.depth) : searchParams.get("depth");
  const tcParam =
    embed?.timeControlSeconds != null && embed.timeControlSeconds > 0
      ? String(embed.timeControlSeconds)
      : searchParams.get("tc") || searchParams.get("time");
  // Resume with gameId: honor explicit mode only (never invent AI for PvP history).
  // New practice without gameId: default AI when mode omitted.
  const isAiMode = gameIdParam
    ? (modeParam || "").toLowerCase() === "ai"
    : (modeParam || "ai").toLowerCase() !== "pvp";
  const embedded = Boolean(embed);
  const [practiceToken, setPracticeToken] = useState<string | null>(null);
  const effectiveToken = token || practiceToken;
  /** Real account (not guest practice JWT). */
  const isAccount = Boolean(token);

  const chromeQuery = usePlayChromeQuery(true);
  const chrome = isPlayChromeReady(chromeQuery.data) ? chromeQuery.data : undefined;
  const officialPauseChromeQuery = useOfficialPauseChromeQuery(true);
  const officialPauseChrome = isOfficialPauseChromeReady(officialPauseChromeQuery.data)
    ? officialPauseChromeQuery.data
    : undefined;
  const railChromeQuery = usePlayRailChromeQuery(true);
  const railChrome = isPlayRailChromeReady(railChromeQuery.data) ? railChromeQuery.data : undefined;

  const flagsQuery = useRestFeatureFlagsQuery();
  const progressionQuery = useProgressionQuery();
  const boardRulesQuery = useBoardRulesQuery();
  const [boardView, setBoardView] = useBoardViewMode();
  /** 3D WebGL first paint - false keeps full-column host (never 52svh plane shimmer stamp). */
  const [boardPlaneReady, setBoardPlaneReady] = useState(boardView === "2d");
  /** Manual flip overrides seat-based orientation (Chess.com flip control). */
  const [flipManual, setFlipManual] = useState<boolean | null>(null);
  /** Painted orientation - sticky while pick→put (seatFlip/auth must not remap mid-fly). */
  const [flipBoard, setFlipBoard] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [resumeBanner, setResumeBanner] = useState("");
  const [watchTab, setWatchTab] = useState<"moves" | "chat" | "info">("moves");
  const gameChatBadgeQuery = useGameChatQuery(gameIdParam, isAccount && Boolean(gameIdParam));
  const chatUnread = gameChatBadgeQuery.data?.unread_count ?? 0;
  const setImmersiveChat = useShellChromeStore((s) => s.setImmersiveChat);
  const requestRailCompose = useShellChromeStore((s) => s.requestRailCompose);
  const setRailComposeSheet = useShellChromeStore((s) => s.setRailComposeSheet);
  const railComposeSheet = useShellChromeStore((s) => s.railComposeSheet);
  // Hide bottom nav on chat; max-lg aside stays the scrollport (do not freeze overflow).
  useEffect(() => {
    setImmersiveChat(watchTab === "chat");
    return () => setImmersiveChat(false);
  }, [watchTab, setImmersiveChat]);
  useEffect(() => {
    if (surfaceActive === false) return;
    return () => setRailComposeSheet(false);
  }, [surfaceActive, setRailComposeSheet]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset paint gate on view/game flip
  useEffect(() => {
    setBoardPlaneReady(boardView === "2d");
  }, [boardView, gameIdParam]);

  /** Latch true only - ignore false so SmartBoardHost remounts cannot infinite-loop hydrate. */
  const onBoardPlanePaintReady = useCallback((ready: boolean) => {
    if (ready) setBoardPlaneReady(true);
  }, []);

  const [matchIntroActive, setMatchIntroActive] = useState(false);
  const [matchResultActive, setMatchResultActive] = useState(false);
  const [matchResultDismissed, setMatchResultDismissed] = useState(false);
  const matchResultDismissedRef = useRef(false);
  /** Result blur waits until the board plane has painted, so refresh cannot sample an empty plane. */
  const [boardCoverPainted, setBoardCoverPainted] = useState(false);
  const boardCoverPaintedRef = useRef(false);
  const matchIntroSeenRef = useRef<string | null>(null);
  const resumeQuery = useGameStateQuery(gameIdParam, hydrated && Boolean(gameIdParam));
  const startGameMutation = useStartGameMutation(effectiveToken);
  const abandonGameMutation = useAbandonGameMutation(effectiveToken);
  const pauseGameMutation = usePauseGameMutation(effectiveToken);
  const resumeGameMutation = useResumeGameMutation(effectiveToken);

  // Free VS-AI: mint ephemeral guest JWT when the player is not signed in.
  useEffect(() => {
    if (!hydrated || token) return;
    if (!isAiMode && !gameIdParam) return;
    let cancelled = false;
    void ensurePracticeToken().then((t) => {
      if (cancelled) return;
      if (t) {
        setPracticeToken(t);
        return;
      }
      const msg = (chrome?.toast_start_failed || "").trim();
      if (msg) toast.error(msg);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, token, isAiMode, gameIdParam, chrome?.toast_start_failed]);

  // Seed from React Query so leave→back (resume URL / tournament / PvP) paints without skeleton flash.
  const cachedResumeGame = gameIdParam
    ? (qc.getQueryData<GamePayload>(gameStateQueryKey(gameIdParam)) ?? null)
    : null;
  const [phase, setPhase] = useState<"menu" | "playing" | "finished">(() => {
    if (!cachedResumeGame) return "menu";
    if (isGameClosedPayload(cachedResumeGame)) return "finished";
    return "playing";
  });
  const [game, setGame] = useState<GamePayload | null>(() => cachedResumeGame);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [depth, setDepth] = useState<number | null>(null);
  const [clockSeconds, setClockSeconds] = useState(0);
  const [boardSize, setBoardSize] = useState<number | null>(
    typeof embed?.boardSize === "number" ? embed.boardSize : null,
  );
  const [busy, setBusy] = useState(false);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const [practiceBootstrapping, setPracticeBootstrapping] = useState(false);
  const [gameStartedAtMs, setGameStartedAtMs] = useState<number | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [illegalShakeKey, setIllegalShakeKey] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const gameRef = useRef<GamePayload | null>(null);
  /** Sticky arm: do not clear/recreate the 2.5s timer on every game identity churn (freeze hole). */
  const plySyncSafetyTimerRef = useRef<number | null>(null);
  /** Keep-alive id swap: drop stale land from the previous board's unmount forceRecover. */
  const suppressPlyLandRef = useRef(false);
  const initialBoardRef = useRef<BoardCell[][] | null>(null);
  const initialBoardGameIdRef = useRef<string | null>(null);
  const autoStartedRef = useRef(false);
  /** Re-renders when SessionSecurity marks OTP verified (unblocks AI auto-start). */
  const otpSessionOk = useSyncExternalStore(
    subscribeOtpSession,
    () => isOtpSessionVerified(userId),
    () => false,
  );
  const pendingLocalMoveRef = useRef(false);
  /** Sync lock (smart-menu moveLockRef): blocks stale-closure double REST /move. */
  const moveSubmitLockRef = useRef(false);
  /** smart-menu refreshStateInFlightRef: coalesce overlapping GET /state polls. */
  const hardResyncInFlightRef = useRef(false);
  /**
   * Consecutive await-reply polls that saw a shorter server tip. Used only to
   * fail-open a permanent freeze when Redis rewound under the optimistic ply
   * (production log: /move then endless /state with no unlock).
   */
  const awaitLowerPlyStrikesRef = useRef(0);
  const moveWaitRef = useRef<{
    resolve: (g: GamePayload) => void;
    reject: (e: Error) => void;
  } | null>(null);
  const effectiveTokenRef = useRef(effectiveToken);
  effectiveTokenRef.current = effectiveToken;

  /**
   * Poll/reconnect board sync. Stale GET /state must never rewind a newer local
   * ply (mid pick→put / after AI WS) - that snapped pieces backward after a
   * forward move. `force` is only for failed-submit recovery.
   */
  const hardResyncGameState = useCallback(
    async (gameId?: string | null, opts?: { force?: boolean; rewindGhost?: boolean }) => {
      const gid = (gameId || gameRef.current?.id || gameIdParam || "").trim();
      const tok = (effectiveTokenRef.current || "").trim();
      if (!gid || !tok) return;
      // smart-menu AI poll does NOT skip refresh while moveLock is held - only
      // single-flight. Blocking on pendingLocalMove/moveSubmitLock here meant
      // await-reply GET /state never ran during the whole /move RTT (~1s+), so a
      // half-open WSS left the board on the AI seat until abandon. Ply guards
      // below already reject tip rewind; do not gate the poll itself.
      // smart-menu refreshStateInFlightRef: overlapping 500ms polls used to race
      // (stale tip applied after a newer unlock → felt frozen again).
      if (hardResyncInFlightRef.current && !opts?.rewindGhost) {
        return;
      }
      hardResyncInFlightRef.current = true;
      const localPlyBefore =
        gameRef.current?.move_count ?? gameRef.current?.move_history?.length ?? 0;
      // Only failed-submit recovery may rewind. WS reconnect force alone used to
      // treat moveSubmitLock as "ghost" and snap optimistic plies back while
      // REST /move (~1s) was still in flight - classic mid-game snap-back.
      let rewindGhost = Boolean(opts?.rewindGhost);
      try {
        const { data } = await restClient.get<GamePayload>(`/games/${gid}/state`, {
          headers: authHeaders(tok),
        });
        if (!data?.id) return;
        const incomingPly = data.move_count ?? data.move_history?.length ?? 0;
        const livePly = gameRef.current?.move_count ?? gameRef.current?.move_history?.length ?? 0;
        const tip = Math.max(localPlyBefore, livePly);
        const plyInflight =
          typeof document !== "undefined" &&
          Boolean(document.querySelector("[data-dama-ply-inflight]"));
        // Stale GET behind a newer local tip: never rewind unless explicit ghost recovery
        // OR await-reply has seen a shorter tip repeatedly (server tip rewind race left
        // the board on the AI/opponent seat forever - match production /state storm).
        if (incomingPly < tip && !rewindGhost) {
          const live = gameRef.current;
          const awaitingReply =
            live != null &&
            live.outcome == null &&
            !live.draw &&
            !live.paused &&
            (pendingLocalMoveRef.current ||
              (live.mode === "ai" &&
                typeof live.ai_player === "number" &&
                live.turn === live.ai_player));
          if (awaitingReply) {
            awaitLowerPlyStrikesRef.current += 1;
            if (awaitLowerPlyStrikesRef.current < 8) {
              return;
            }
            awaitLowerPlyStrikesRef.current = 0;
            rewindGhost = true;
          } else {
            awaitLowerPlyStrikesRef.current = 0;
            return;
          }
        } else {
          awaitLowerPlyStrikesRef.current = 0;
        }
        // Mid pick→put: same-ply /state must not churn parent board (2D resting remount).
        // Even force reconnect must not remount resting pieces under an active fly.
        // Exception: turn/legal may still advance (AI→human unlock) without board replace.
        if (incomingPly <= livePly && plyInflight && !rewindGhost) {
          const prevTurn = gameRef.current?.turn;
          if (
            incomingPly === livePly &&
            data.turn != null &&
            prevTurn != null &&
            data.turn !== prevTurn
          ) {
            setGame((prev) => {
              if (!prev) return prev;
              const merged = withResolvedOutcome({
                ...prev,
                turn: data.turn,
                legal_moves: data.legal_moves ?? prev.legal_moves,
                must_continue: data.must_continue ?? prev.must_continue,
                outcome: data.outcome ?? prev.outcome,
                draw: data.draw || prev.draw,
              });
              gameRef.current = merged;
              if (merged.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
              return merged;
            });
          }
          return;
        }
        if (!opts?.force) {
          const aiSeat = data.ai_player;
          const thinking =
            data.mode === "ai" &&
            typeof aiSeat === "number" &&
            data.turn === aiSeat &&
            data.outcome == null &&
            !data.draw &&
            !data.paused;
          setAiThinking((prev) => (prev === thinking ? prev : thinking));
        } else {
          setAiThinking(false);
          // Do not clear pending on plain reconnect - that drops optimistic protection
          // while REST /move is still open. Only failed-submit rewind clears it.
          if (rewindGhost) pendingLocalMoveRef.current = false;
        }
        setGame((prev) => {
          const prevPly = prev?.move_count ?? prev?.move_history?.length ?? 0;
          let merged: GamePayload;
          if (rewindGhost) {
            // Failed submit: server tip wins when shorter.
            merged = mergeBoardStateAfterReconnect(prev, data);
          } else if (incomingPly < prevPly) {
            // Stale poll - keep the forward board (never snap backward).
            return prev;
          } else {
            merged = mergeRemoteBoardState(prev, data);
          }
          gameRef.current = merged;
          if (merged.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
          return merged;
        });
        // Stop does not move pieces. Finish both seats on the same poll tick as the payload.
        if (isStopClosedPayload(gameRef.current) && !matchResultDismissedRef.current) {
          setMatchIntroActive(false);
          setPhase("finished");
          setMatchResultActive(true);
        }
        if (rewindGhost) setSelected(null);
      } catch {
        /* keep painted; sticky ply-safety still applies */
      } finally {
        hardResyncInFlightRef.current = false;
      }
    },
    [gameIdParam, qc],
  );

  /** Apply server ack after local optimistic (WS move_ack or REST /move). */
  const applyMoveServerAck = useCallback(
    (incoming: GamePayload) => {
      // Deferred AI: human /move ack can still leave the computer seat on turn.
      const aiSeat = incoming.ai_player;
      const thinking =
        incoming.mode === "ai" &&
        typeof aiSeat === "number" &&
        incoming.turn === aiSeat &&
        incoming.outcome == null &&
        !incoming.draw &&
        !incoming.paused;
      setAiThinking(thinking);
      pendingLocalMoveRef.current = false;
      setGame((prev) => {
        const merged = mergeBoardStateAfterPlayerMove(prev, incoming);
        gameRef.current = merged;
        if (merged.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
        return merged;
      });
      setSelected(null);
    },
    [qc],
  );

  /**
   * REST `/games/:id/move` when WSS is down or half-open (primary ingress is WSS).
   * Without this, dead sockets leave optimistic AI/opponent turns forever.
   */
  const submitMoveViaRest = useCallback(
    async (gameId: string, from: [number, number], to: [number, number]) => {
      const tok = (effectiveTokenRef.current || "").trim();
      if (!tok) throw new Error("auth required");
      const { data } = await restClient.post<GamePayload>(
        `/games/${gameId}/move`,
        { from, to },
        {
          headers: authHeaders(tok),
          // VS-AI ApplyMoveCore waits for the computer ply; do not hang forever.
          timeout: 45_000,
        },
      );
      if (!data?.id) throw new Error("empty move response");
      applyMoveServerAck(data);
    },
    [applyMoveServerAck],
  );

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  // Sticky orientation: never remapping mid pick→put (teleports the flying piece).
  const flipDesired = flipManual ?? Boolean(userId && game?.player2_id === userId);
  useEffect(() => {
    if (flipBoard === flipDesired) return;
    if (!document.querySelector("[data-dama-ply-inflight]")) {
      setFlipBoard(flipDesired);
      return;
    }
    // Stuck ply attr must not defer flip forever (wrong seat + feels frozen).
    // Cap covers multi-capture chains (3s remounted mid-chain → pick→put flicker).
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      if (
        document.querySelector("[data-dama-ply-inflight]") &&
        Date.now() - startedAt < PLY_IDLE_FAIL_OPEN_MS
      ) {
        return;
      }
      window.clearInterval(id);
      setFlipBoard(flipDesired);
    }, 32);
    return () => window.clearInterval(id);
  }, [flipDesired, flipBoard]);

  useEffect(() => {
    if (!game?.id || !game.board?.length) return;
    if (initialBoardGameIdRef.current === game.id) return;
    initialBoardGameIdRef.current = game.id;
    // Opening snapshot: empty history ⇒ current board is the start position.
    if (!game.move_history?.length) {
      initialBoardRef.current = game.board.map((row) =>
        row.map((cell) => (cell ? { ...cell } : null)),
      );
    }
  }, [game?.id, game?.board, game?.move_history?.length]);

  const vsAiEnabled = flagsQuery.data?.vs_ai_enabled === true;
  const aiDepths = useMemo(
    () => (flagsQuery.data?.ai_depths?.length ? flagsQuery.data.ai_depths : []),
    [flagsQuery.data?.ai_depths],
  );
  const timeControlPresets = useMemo(() => {
    const raw = progressionQuery.data?.match_clock?.presets;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (p): p is { seconds: number; label: string } =>
        typeof p?.seconds === "number" &&
        p.seconds > 0 &&
        typeof p?.label === "string" &&
        p.label.trim().length > 0,
    );
  }, [progressionQuery.data?.match_clock?.presets]);
  const defaultClockSeconds =
    progressionQuery.data?.match_clock?.enabled &&
    typeof progressionQuery.data.match_clock.initial_seconds === "number" &&
    progressionQuery.data.match_clock.initial_seconds > 0
      ? progressionQuery.data.match_clock.initial_seconds
      : 0;

  // Enter finished only after the last ply board is visible (or after a chain-safe grace).
  // Avoids killing the land animation / hiding the result card on a stale grid.
  // 2200ms snapped tip under multi-capture fly (~0.82s×5) → pick→put flicker.
  const terminalGameId = game?.id ?? "";
  const terminalOutcome = game?.outcome ?? null;
  const terminalDraw = Boolean(game?.draw);
  const terminalAborted = isGameClosedPayload(game) && game?.outcome == null && !game?.draw;
  const terminalBoardSynced = Boolean(game && isTerminalBoardSynced(game));
  useEffect(() => {
    if (!terminalGameId || (terminalOutcome == null && !terminalDraw && !terminalAborted)) return;
    const plyInflight =
      typeof document !== "undefined" &&
      Boolean(document.querySelector("[data-dama-ply-inflight]"));
    // Clock / poll identity churn must not restart the 5.5s grace. Finish as soon
    // as the terminal board is painted or no ply is in flight.
    if (terminalBoardSynced) {
      setPhase("finished");
      return;
    }
    if (!plyInflight) {
      setGame((prev) => {
        if (!prev) return prev;
        const next = syncTerminalBoard(withResolvedOutcome(prev));
        gameRef.current = next;
        if (next.id) qc.setQueryData(gameStateQueryKey(next.id), next);
        return next;
      });
      setPhase("finished");
      return;
    }
    const armedAt = Date.now();
    let grace: number | null = null;
    const arm = () => {
      grace = window.setTimeout(() => {
        grace = null;
        // Still airborne (long capture chain) - wait; hard-cap so stuck gate cannot
        // delay game-over forever (sticky ply-safety parity).
        if (
          typeof document !== "undefined" &&
          document.querySelector("[data-dama-ply-inflight]") &&
          Date.now() - armedAt < PLY_IDLE_FAIL_OPEN_MS * 2
        ) {
          arm();
          return;
        }
        setGame((prev) => {
          if (!prev) return prev;
          const next = syncTerminalBoard(withResolvedOutcome(prev));
          gameRef.current = next;
          // Persist painted terminal board so remount is not stuck behind board_after.
          if (next.id) qc.setQueryData(gameStateQueryKey(next.id), next);
          return next;
        });
        setPhase("finished");
      }, PLY_IDLE_FAIL_OPEN_MS);
    };
    arm();
    return () => {
      if (grace != null) window.clearTimeout(grace);
    };
  }, [terminalGameId, terminalOutcome, terminalDraw, terminalAborted, terminalBoardSynced, qc]);

  // Cup lobby cache stays warm for 60s. Mark scores stale as soon as the board ends
  // so reopening the lobby does not wait for the 8s lobby poll.
  const finishRefreshGameRef = useRef("");
  useEffect(() => {
    if (!game?.id) return;
    if (!isGameClosedPayload(game)) return;
    if (finishRefreshGameRef.current !== game.id) {
      finishRefreshGameRef.current = game.id;
      void refreshPlayerNotifications(qc);
      void invalidatePublicPlayer(qc);
      if (token) {
        void invalidateMe(qc, token);
        void qc.invalidateQueries({ queryKey: ["matches", "me"] });
      }
    }
    // Finalize writes career + cup points after the board is terminal. Retry so a
    // late goroutine still updates rating/XP/inbox without waiting for the 60s poll.
    const retrySoon = window.setTimeout(() => {
      void refreshPlayerNotifications(qc);
      void invalidatePublicPlayer(qc);
      if (token) void invalidateMe(qc, token);
    }, 1200);
    const retryLate = window.setTimeout(() => {
      void refreshPlayerNotifications(qc);
      void invalidatePublicPlayer(qc);
      if (token) void invalidateMe(qc, token);
    }, 3500);
    return () => {
      window.clearTimeout(retrySoon);
      window.clearTimeout(retryLate);
    };
  }, [game, qc, token]);

  // Keep resume cache terminal without writing from setState updaters (that
  // re-enters hydrate and can hit Maximum update depth). Session staleTime is 60s,
  // so a non-terminal cache would otherwise hide the result until the next GET.
  useEffect(() => {
    if (!game?.id) return;
    if (!isGameClosedPayload(game)) return;
    const key = gameStateQueryKey(game.id);
    const cached = qc.getQueryData<GamePayload>(key);
    if (cached && isGameClosedPayload(cached)) return;
    qc.setQueryData(key, game);
  }, [game, qc]);

  const clockFlagToastGameRef = useRef<string | null>(null);

  useEffect(() => {
    if (!game?.id) return;
    // Authoritative terminal: never keep session in "playing" (leave-pause would 400).
    if (isGameClosedPayload(game) || phase === "finished") {
      storePlaySession({
        gameId: game.id,
        mode: game.mode,
        phase: "finished",
        updatedAt: new Date().toISOString(),
      });
      return;
    }
    if (phase === "playing") {
      const serverPaused = Boolean(game.paused) || isPauseInflight(game.id);
      const expires = Number(game.pause_expires_at_unix_ms) || 0;
      // LeaveBoardPauseHost may pause while this hub is still mounted with stale
      // game.paused=false (WS not merged yet). Never clobber that session write
      // unless this screen still claims the active board seat.
      if (!serverPaused) {
        const onBoard = getActivePlayBoardGameId() === game.id;
        if (!onBoard) {
          const existing = readStoredPlaySession();
          if (existing?.gameId === game.id && existing.paused) return;
        }
      }
      storePlaySession({
        gameId: game.id,
        mode: game.mode,
        phase: "playing",
        paused: serverPaused,
        pauseExpiresAtUnixMs: serverPaused && expires > 0 ? expires : undefined,
        pauseKind: serverPaused ? (game.pause_kind || "").trim() || undefined : undefined,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [
    game?.id,
    game?.mode,
    game?.paused,
    game?.pause_kind,
    game?.pause_expires_at_unix_ms,
    game,
    phase,
  ]);

  useEffect(() => {
    if (phase === "menu") clearStoredPlaySession();
  }, [phase]);

  // Lobby YouTube unmounts when live starts - reclaim AudioContext so put-downs are audible
  // (Lichess/Chess.com: no competing media beside the live board).
  useEffect(() => {
    if (phase !== "playing") return;
    void resumeGameAudio();
    armAudioGestureResume();
  }, [phase]);

  const leavePauseRef = useRef({
    shouldPause: false,
    gameId: "",
    token: "",
    mode: "",
  });
  const pauseToastRef = useRef(chrome);
  leavePauseRef.current = {
    shouldPause:
      phase === "playing" &&
      progressionQuery.data?.match_clock?.pause_enabled === true &&
      Boolean(game?.id) &&
      !game?.paused &&
      !isGameClosedPayload(game),
    gameId: game?.id || "",
    token: effectiveToken || "",
    mode: game?.mode || "",
  };
  pauseToastRef.current = chrome;

  useLayoutEffect(() => {
    const id = phase === "playing" ? (game?.id || "").trim() : "";
    // Keep-alive / late unmount must not claim the board while browsing off-surface
    // (otherwise FloatingResumeFab stays hidden after leave-pause).
    if (!id || !onPlaySurface) {
      if (id && getActivePlayBoardGameId() === id) setActivePlayBoardGameId(null);
      return undefined;
    }
    setActivePlayBoardGameId(id);
    return () => {
      if (getActivePlayBoardGameId() === id) setActivePlayBoardGameId(null);
    };
  }, [phase, game?.id, onPlaySurface]);

  useEffect(() => {
    return () => {
      const snap = leavePauseRef.current;
      window.setTimeout(() => {
        if (!snap.shouldPause || !snap.gameId || !snap.token) return;
        if (getActivePlayBoardGameId() === snap.gameId) return;
        void pauseGameOnLeave(snap.token, snap.gameId, snap.mode)
          .then((payload) => {
            if (!payload) return;
            const msg = (pauseToastRef.current?.toast_paused || "").trim();
            if (msg) toast.success(msg);
          })
          .catch((err: unknown) => {
            const key = isApiClientError(err) ? err.errorKey || "" : "";
            if (isLeavePauseSilentError(key)) return;
            const msg = pauseFailureLabel(pauseToastRef.current, key, "pause");
            if (msg) toast.error(msg);
          });
      }, 0);
    };
  }, []);

  const prevPauseRef = useRef<{
    id: string;
    paused: boolean;
    pauseKind?: string;
    actorRole?: string;
    actorName?: string;
  } | null>(null);
  useEffect(() => {
    if (!game?.id) return;
    const paused = Boolean(game.paused);
    const pauseKind = (game.pause_kind || "").trim() || undefined;
    const prev = prevPauseRef.current;
    prevPauseRef.current = {
      id: game.id,
      paused,
      pauseKind,
      actorRole: (game.pause_actor_role || "").trim() || undefined,
      actorName: (game.pause_actor_display_name || "").trim() || undefined,
    };
    if (!prev || prev.id !== game.id) return;
    if (prev.paused && !paused) {
      patchStoredPlayPaused(false);
      if (takeManualResume()) return;
      if (prev.pauseKind === "official") {
        const role = officialPauseRoleLabel(prev.actorRole, officialPauseChrome);
        const name = prev.actorName || "";
        if (role && name) {
          const banner = applyOfficialPauseFmt(officialPauseChrome?.banner_resumed_fmt, {
            role,
            name,
          });
          if (banner) setResumeBanner(banner);
          const toastMsg = applyOfficialPauseFmt(chrome?.official_resumed_toast_fmt, {
            role,
            name,
          });
          if (toastMsg) toast.message(toastMsg);
        }
        return;
      }
      const msg = (chrome?.toast_auto_resumed || "").trim();
      if (msg) toast.message(msg);
      return;
    }
    if (!prev.paused && paused) {
      const expires = Number(game.pause_expires_at_unix_ms) || 0;
      patchStoredPlayPaused(true, expires > 0 ? expires : undefined, pauseKind);
    }
  }, [
    chrome,
    officialPauseChrome,
    game?.id,
    game?.paused,
    game?.pause_kind,
    game?.pause_actor_role,
    game?.pause_actor_display_name,
    game?.pause_expires_at_unix_ms,
  ]);

  const handlePauseGame = useCallback(() => {
    const id = (game?.id || "").trim();
    if (!id || !chrome) return;
    if (isOfficialPause(game)) {
      const msg = (chrome.err_officially_paused || "").trim();
      if (msg) toast.error(msg);
      return;
    }
    pauseGameMutation.mutate(id, {
      onSuccess: (payload) => {
        // Merge so pause mid pick→put cannot snap board_after under a flying piece.
        setGame((prev) => {
          const merged = pendingLocalMoveRef.current
            ? mergeBoardStateAfterPlayerMove(prev, payload)
            : mergeRemoteBoardState(prev, payload);
          gameRef.current = merged;
          // Keep RQ on the same freeze-merged paint (mutation alone can diverge).
          if (merged?.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
          return merged;
        });
        const expires = Number(payload.pause_expires_at_unix_ms) || 0;
        patchStoredPlayPaused(
          true,
          expires > 0 ? expires : undefined,
          (payload.pause_kind || "").trim() || undefined,
        );
        const msg = (chrome.toast_paused || "").trim();
        if (msg) toast.success(msg);
      },
      onError: (err) => {
        const key = isApiClientError(err) ? err.errorKey || "" : "";
        const msg = pauseFailureLabel(chrome, key, "pause");
        if (msg) toast.error(msg);
      },
    });
  }, [chrome, game, pauseGameMutation, qc]);

  const handleResumeGame = useCallback(() => {
    const id = (game?.id || "").trim();
    if (!id || !chrome) return;
    if (isOfficialPause(game)) {
      const msg = (chrome.err_officially_paused || "").trim();
      if (msg) toast.error(msg);
      return;
    }
    markManualResume();
    resumeGameMutation.mutate(id, {
      onSuccess: (payload) => {
        // Merge so resume cannot snap board under an in-flight ply.
        setGame((prev) => {
          const merged = pendingLocalMoveRef.current
            ? mergeBoardStateAfterPlayerMove(prev, payload)
            : mergeRemoteBoardState(prev, payload);
          gameRef.current = merged;
          if (merged?.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
          return merged;
        });
        patchStoredPlayPaused(false);
        const msg = (chrome.toast_resumed || "").trim();
        if (msg) toast.success(msg);
      },
      onError: (err) => {
        takeManualResume();
        const key = isApiClientError(err) ? err.errorKey || "" : "";
        const msg = pauseFailureLabel(chrome, key, "resume");
        if (msg) toast.error(msg);
      },
    });
  }, [chrome, game, resumeGameMutation, qc]);

  useEffect(() => {
    if (phase === "playing" && gameStartedAtMs == null) {
      setGameStartedAtMs(Date.now());
    }
    if (phase !== "playing") {
      setGameStartedAtMs(null);
    }
  }, [phase, gameStartedAtMs]);

  useEffect(() => {
    if (aiDepths.length === 0) {
      setDepth(null);
      return;
    }
    const fromUrl = depthParam != null ? Number(depthParam) : Number.NaN;
    if (Number.isFinite(fromUrl) && aiDepths.includes(fromUrl)) {
      if (depth !== fromUrl) setDepth(fromUrl);
      return;
    }
    if (depth == null || !aiDepths.includes(depth)) {
      setDepth(aiDepths[0] ?? null);
    }
  }, [aiDepths, depth, depthParam]);

  useEffect(() => {
    if (timeControlPresets.length === 0) {
      setClockSeconds(0);
      return;
    }
    const fromParam = tcParam != null ? Number(tcParam) : Number.NaN;
    if (Number.isFinite(fromParam) && timeControlPresets.some((p) => p.seconds === fromParam)) {
      if (clockSeconds !== fromParam) setClockSeconds(fromParam);
      return;
    }
    if (!timeControlPresets.some((p) => p.seconds === clockSeconds)) {
      const def =
        defaultClockSeconds > 0 && timeControlPresets.some((p) => p.seconds === defaultClockSeconds)
          ? defaultClockSeconds
          : (timeControlPresets[0]?.seconds ?? 0);
      setClockSeconds(def);
    }
  }, [timeControlPresets, tcParam, clockSeconds, defaultClockSeconds]);

  const boardSizeOptions = allowedBoardSizes(boardRulesQuery.data);
  useEffect(() => {
    const fromEmbed = embed?.boardSize;
    if (typeof fromEmbed === "number" && boardSizeOptions.includes(fromEmbed)) {
      if (boardSize !== fromEmbed) setBoardSize(fromEmbed);
      return;
    }
    const def =
      typeof boardRulesQuery.data?.size === "number" &&
      boardSizeOptions.includes(boardRulesQuery.data.size)
        ? boardRulesQuery.data.size
        : null;
    if (def == null) return;
    if (boardSize != null && boardSizeOptions.includes(boardSize)) return;
    setBoardSize(def);
  }, [boardRulesQuery.data?.size, boardSize, boardSizeOptions, embed?.boardSize]);

  useEffect(() => {
    if (!chrome) return;
    if (!gameIdParam) return;
    if (resumeQuery.data) {
      const next = resumeQuery.data;
      // Never raw-replace same-match state from RQ. WS setQueryData + refetch used to
      // overwrite the freeze merge (board snapped to board_after mid pick→put and
      // boardPlySynced flipped early → flicker / interactive desync).
      setGame((prev) => {
        if (!prev || prev.id !== next.id) {
          // Remount keyed board will forceRecover old fly - ignore that land.
          suppressPlyLandRef.current = true;
          gameRef.current = next;
          return next;
        }
        if (prev === next) return prev;
        const merged = pendingLocalMoveRef.current
          ? mergeBoardStateAfterPlayerMove(prev, next)
          : mergeRemoteBoardState(prev, next);
        gameRef.current = merged;
        // Do not write the merged board back into React Query here. setQueryData
        // notifies useSyncExternalStore immediately, this effect re-enters before
        // setGame commits, merge returns a new object, and the board hits
        // "Maximum update depth exceeded" (production client-side Application error).
        // useGameStateQuery already freeze-merges refetch payloads into the cache.
        return merged;
      });
      // Clock-only resume ticks must not clear a square the player already picked.
      const plyChanged =
        (gameRef.current?.move_count ?? 0) !== (next.move_count ?? 0) ||
        gameRef.current?.turn !== next.turn;
      if (plyChanged) setSelected(null);
      const painted = gameRef.current;
      const paintedTerminal = painted?.id === next.id && isGameClosedPayload(painted);
      setPhase(isGameClosedPayload(next) || paintedTerminal ? "finished" : "playing");
      setBusy(false);
      return;
    }
    // Cache-seeded board already painted - do not flip busy/skeleton while RQ hydrates.
    if (resumeQuery.isLoading) {
      if (!gameRef.current) setBusy(true);
      return;
    }
    if (resumeQuery.error) {
      setBusy(false);
      toast.error(
        resumeQuery.error instanceof Error ? resumeQuery.error.message : chrome.toast_load_failed,
      );
    }
  }, [chrome, gameIdParam, resumeQuery.data, resumeQuery.isLoading, resumeQuery.error]);

  useEffect(() => {
    if (!chrome) return;
    const activeId = game?.id || gameIdParam;
    if (!hydrated || !activeId || !effectiveToken) return;
    const url = resolveWsUrl(activeId, effectiveToken);
    if (!url) return;

    let disposed = false;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const clearPing = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const bindSocket = (ws: WebSocket) => {
      wsRef.current = ws;
      ws.onopen = () => {
        const wasReconnect = attempt > 0;
        attempt = 0;
        clearPing();
        // Keepalive: Render/proxy idle kills ~2–3m silent sockets → mid-game Move failed.
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send("ping");
        }, 20000);
        // Proxy drops leave optimistic turn/history ahead of the server → interactive
        // stays false (AI turn ghost / boardPlySynced lag) until a hard resync.
        if (!wasReconnect || disposed) return;
        void hardResyncGameState(activeId, { force: true });
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as GameWsMessage;
          if (msg.type === "pong") return;
          if (msg.type === "notifications_refresh") {
            void refreshPlayerNotifications(qc);
            void invalidatePublicPlayer(qc);
            const sessionToken = useAuthStore.getState().token;
            if (sessionToken) void invalidateMe(qc, sessionToken);
            return;
          }
          if (msg.type === "feature_flags") {
            void invalidateFeatureFlags(qc);
            if (msg.flags?.vs_ai_enabled === false) {
              toast.message(chrome.toast_computer_unavailable);
            }
            return;
          }
          if (msg.type === "avatar_updated") {
            const uid = typeof msg.user_id === "string" ? msg.user_id.trim() : "";
            const thumbRaw = msg.avatar_thumb_url;
            const fullRaw = msg.avatar_full_url;
            const thumb =
              typeof thumbRaw === "string" ? thumbRaw.trim() : thumbRaw === null ? "" : undefined;
            const full =
              typeof fullRaw === "string" ? fullRaw.trim() : fullRaw === null ? "" : undefined;
            if (uid && (thumb !== undefined || full !== undefined)) {
              const nextThumb = thumb ?? "";
              const nextFull = full ?? "";
              const selfId = useAuthStore.getState().user?.id;
              const sessionToken = useAuthStore.getState().token;
              if (selfId && uid === selfId && sessionToken) {
                const cur = useAuthStore.getState().user;
                if (cur) {
                  useAuthStore.getState().setSession(sessionToken, {
                    ...cur,
                    avatarThumbUrl: nextThumb || null,
                    avatarFullUrl: nextFull || null,
                  });
                }
              }
              patchAvatarEverywhere(qc, uid, nextThumb || null, nextFull || null);
            }
            void invalidateAvatarSurfaces(qc, uid || null);
            return;
          }
          if (msg.type === "ai_thinking") {
            setAiThinking(Boolean(msg.thinking));
            return;
          }
          if (msg.type === "error") {
            const key = String((msg as { error_key?: string }).error_key || "").trim();
            // Fail closed: WS pause rejects send error_key only (empty English).
            const pauseByKey = key === "err_officially_paused" || key === "err_game_paused";
            if (pauseByKey) {
              const official = key === "err_officially_paused";
              const label = (
                (official ? chrome.err_officially_paused : chrome.err_game_paused) || ""
              ).trim();
              // In-flight move: reject with chrome so catch toasts once (never sentinel English).
              if (moveWaitRef.current) {
                moveWaitRef.current.reject(new Error(label || chrome.toast_move_failed));
                moveWaitRef.current = null;
                return;
              }
              if (label) toast.error(label);
              return;
            }
            // Fail closed: never toast/reject with WS English body; chrome or error_key only.
            if (moveWaitRef.current) {
              moveWaitRef.current.reject(new Error((chrome.toast_move_failed || "").trim()));
              moveWaitRef.current = null;
              return;
            }
            if (
              key === "err_clock_still_running" ||
              key === "err_match_clock_inactive" ||
              key === "not_a_seat"
            ) {
              return;
            }
            if (
              key === "err_clock_flag" ||
              key === "err_clock_flag_failed" ||
              key === "clock_flag_failed"
            ) {
              const label = (chrome.toast_clock_flag_failed || "").trim();
              if (label) toast.error(label);
              return;
            }
          }
          if (
            msg.type === "game_chat_message" ||
            msg.type === "game_chat_toggle" ||
            msg.type === "game_chat_reaction" ||
            msg.type === "game_chat_read"
          ) {
            if (msg.type === "game_chat_message") {
              notifyIncomingChatMessage({
                myUserId: useAuthStore.getState().user?.id,
                payload: msg,
              });
            }
            const gid = (msg.game_id || activeId || "").trim();
            const chatToken = useAuthStore.getState().token ?? "";
            const incoming = (msg as { message?: GameChatMessage }).message;
            if (
              msg.type === "game_chat_message" &&
              gid &&
              chatToken.trim() &&
              incoming?.id &&
              applyIncomingGameChatMessage(
                qc,
                gid,
                chatToken,
                incoming,
                useAuthStore.getState().user?.id,
              )
            ) {
              return;
            }
            // Read receipts change seen counts. Refresh once after the burst
            // instead of ignoring the event until the next tab open or reload.
            if (msg.type === "game_chat_read" && gid) {
              scheduleGameChatSeenRefresh(qc, gid);
              return;
            }
            if (gid) void qc.invalidateQueries({ queryKey: ["game-chat", gid] });
            return;
          }
          if (
            msg.type === "dm_request" ||
            msg.type === "dm_message" ||
            msg.type === "dm_request_updated" ||
            msg.type === "dm_reaction" ||
            msg.type === "dm_read"
          ) {
            if (msg.type === "dm_message") {
              notifyIncomingChatMessage({
                myUserId: useAuthStore.getState().user?.id,
                payload: msg,
              });
            }
            void qc.invalidateQueries({ queryKey: ["dms"] });
            return;
          }
          if ((msg.type === "move_ack" || msg.type === "game_state") && msg.game) {
            // Only pending/wait mark a local human ply. Including moveSubmitLock
            // made deferred-AI game_state merge as "local" while REST /move was
            // still open (~1s) → wrong merge path / tip churn mid AI reply.
            const wasLocal = pendingLocalMoveRef.current || Boolean(moveWaitRef.current);
            const incoming = msg.game;
            // Keep ai_thinking true while the computer seat still owns the turn
            // (human game_state ack must not clear the indicator before AI lands).
            const aiSeat = incoming.ai_player;
            const thinking =
              incoming.mode === "ai" &&
              typeof aiSeat === "number" &&
              incoming.turn === aiSeat &&
              incoming.outcome == null &&
              !incoming.draw &&
              !incoming.paused;
            setAiThinking(thinking);
            const prevSnap = gameRef.current;
            const envRole =
              typeof (msg as { actor_role?: string }).actor_role === "string"
                ? String((msg as { actor_role?: string }).actor_role).trim()
                : "";
            const envName =
              typeof (msg as { actor_display_name?: string }).actor_display_name === "string"
                ? String((msg as { actor_display_name?: string }).actor_display_name).trim()
                : "";
            const wasOfficial =
              Boolean(prevSnap?.paused) && (prevSnap?.pause_kind || "").trim() === "official";
            // SpectateHub parity: envelope actor when resume game payload cleared pause fields.
            if (wasOfficial && !incoming.paused) {
              const role = officialPauseRoleLabel(
                envRole || prevSnap?.pause_actor_role,
                officialPauseChrome,
              );
              const name = envName || (prevSnap?.pause_actor_display_name || "").trim();
              if (role && name) {
                const banner = applyOfficialPauseFmt(officialPauseChrome?.banner_resumed_fmt, {
                  role,
                  name,
                });
                if (banner) setResumeBanner(banner);
              }
            }
            // Functional merge against latest React state (not lagging gameRef) so optimistic
            // history is not replayed as a second land animation / SFX.
            setGame((prev) => {
              const merged = wasLocal
                ? mergeBoardStateAfterPlayerMove(prev, incoming)
                : mergeRemoteBoardState(prev, incoming);
              gameRef.current = merged;
              return merged;
            });
            // Opponent Stop arrives as game_state. Finish immediately so the cover is not
            // waiting on the win/loss ply grace or the awaiting-reply poll.
            if (isStopClosedPayload(gameRef.current) && !matchResultDismissedRef.current) {
              setMatchIntroActive(false);
              setPhase("finished");
              setMatchResultActive(true);
            }
            if (moveWaitRef.current) {
              moveWaitRef.current.resolve(incoming);
              moveWaitRef.current = null;
            }
            pendingLocalMoveRef.current = false;
            setSelected(null);
          }
        } catch {
          // ignore non-JSON
        }
      };
      ws.onerror = () => {
        if (moveWaitRef.current) {
          moveWaitRef.current.reject(new Error(chrome.toast_live_error));
          moveWaitRef.current = null;
        }
        pendingLocalMoveRef.current = false;
        setAiThinking(false);
      };
      ws.onclose = () => {
        clearPing();
        // Drop pending move wait immediately - 12s timeout left the board feeling frozen
        // after proxy kill while optimistic history still gated interactive.
        if (moveWaitRef.current) {
          moveWaitRef.current.reject(new Error(chrome.toast_live_error));
          moveWaitRef.current = null;
        }
        pendingLocalMoveRef.current = false;
        setAiThinking(false);
        if (disposed) return;
        if (wsRef.current === ws) wsRef.current = null;
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        attempt += 1;
        reconnectTimer = setTimeout(() => {
          if (disposed) return;
          bindSocket(new WebSocket(url));
        }, delay);
      };
    };

    bindSocket(new WebSocket(url));
    return () => {
      disposed = true;
      clearPing();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const cur = wsRef.current;
      wsRef.current = null;
      cur?.close();
    };
  }, [
    chrome,
    officialPauseChrome,
    hydrated,
    game?.id,
    gameIdParam,
    effectiveToken,
    qc,
    hardResyncGameState,
  ]);

  const history = useMemo(() => game?.move_history ?? [], [game?.move_history]);
  const yourPlayer = useMemo(() => {
    if (!game) return null;
    if (userId && game.player1_id === userId) return 1;
    if (userId && game.player2_id === userId) return 2;
    // VS-AI / practice URL: human is seat 1 even if mode/player1_id briefly lag.
    if (game.mode === "ai" || isAiMode) return 1;
    return null;
  }, [game, userId, isAiMode]);

  // DB play_chrome toast when server ends on flag-fall / clock draw (once per game id).
  // Seated: seat-aware on-time result copy. Unseated: ambient toast_clock_flag.
  useEffect(() => {
    if (!chrome || !game?.id) return;
    if (game.end_reason !== "clock_flag" && game.end_reason !== "clock_draw") return;
    if (!isGameClosedPayload(game)) return;
    if (clockFlagToastGameRef.current === game.id) return;
    clockFlagToastGameRef.current = game.id;
    let label = "";
    if (yourPlayer != null) {
      // Seated: on-time result copy only (fail closed - no generic toast invent).
      if (game.end_reason === "clock_draw" || game.draw) {
        label = (chrome.you_drew_on_time_message || "").trim();
      } else if (game.outcome === yourPlayer) {
        label = (chrome.you_won_on_time_message || "").trim();
      } else if (game.outcome === 1 || game.outcome === 2) {
        label = (chrome.you_lost_on_time_message || "").trim();
      }
    } else {
      label = (chrome.toast_clock_flag || "").trim();
    }
    if (label) toast.message(label);
  }, [chrome, game, yourPlayer]);

  const displayBoard = useMemo(() => {
    if (!game) return null;
    if (replayIndex == null) return game.board;
    if (replayIndex <= 0) return initialBoardRef.current ?? game.board;
    const entry = history[replayIndex - 1];
    return entry?.board_after?.length ? entry.board_after : game.board;
  }, [game, history, replayIndex]);

  const resetSessionState = useCallback(() => {
    setStopConfirmOpen(false);
    setMatchIntroActive(false);
    setMatchResultActive(false);
    setMatchResultDismissed(false);
    matchResultDismissedRef.current = false;
    matchIntroSeenRef.current = null;
    setStopConfirmOpen(false);
    setGame(null);
    setSelected(null);
    setReplayIndex(null);
    setPhase("menu");
    setBusy(false);
    initialBoardRef.current = null;
    initialBoardGameIdRef.current = null;
    autoStartedRef.current = false;
    gameEndFxRef.current = false;
    clearStoredPlaySession();
  }, []);

  /** Leave live board → home Play lobby (stay on `/`, no ?mode= URL). */
  const endLocalSession = useCallback(() => {
    resetSessionState();
    if (onExitToLobby) {
      onExitToLobby();
      return;
    }
    if (!embedded) router.replace("/");
  }, [resetSessionState, router, onExitToLobby, embedded]);

  // After keep-alive game-id swap, allow land again once the new board session is mounted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-arm land gate on game-id swap
  useEffect(() => {
    suppressPlyLandRef.current = false;
    setMatchResultDismissed(false);
    matchResultDismissedRef.current = false;
  }, [game?.id]);

  // New match: wait until that plane has painted before the result blur samples it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset paint latch on game swap
  useEffect(() => {
    boardCoverPaintedRef.current = false;
    setBoardCoverPainted(false);
  }, [game?.id]);

  const displayBoardReady = Boolean(displayBoard && displayBoard.length > 0);
  useEffect(() => {
    if (boardCoverPaintedRef.current) return;
    const ready = Boolean(game?.id) && displayBoardReady && (boardView === "2d" || boardPlaneReady);
    if (!ready) return;
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => {
        boardCoverPaintedRef.current = true;
        setBoardCoverPainted(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(outer);
      if (inner) window.cancelAnimationFrame(inner);
    };
  }, [game?.id, displayBoardReady, boardView, boardPlaneReady]);

  const handlePlyAnimated = useCallback(
    (boardAfter: BoardCell[][]) => {
      if (!boardAfter?.length) return;
      // Stale land from previous keep-alive match must not paint onto the new game id.
      if (suppressPlyLandRef.current) return;
      setGame((prev) => {
        if (!prev) return prev;
        // Skip identity churn when land already synced (finish/empty-queue may re-notify).
        if (boardsEqual(prev.board, boardAfter)) return withResolvedOutcome(prev);
        const next = withResolvedOutcome({ ...prev, board: boardAfter });
        gameRef.current = next;
        // Persist painted board so leave→back / remount does not re-freeze until 2.5s safety.
        qc.setQueryData(gameStateQueryKey(next.id), next);
        return next;
      });
    },
    [qc],
  );

  const statusText = useMemo(() => {
    if (!chrome) return "";
    if (!game) {
      if (gameIdParam) return "";
      return chrome.choose_mode_hint;
    }
    if (game.aborted === true || (game.end_reason || "").trim() === "abort") {
      return (chrome.match_aborted_message || "").trim() || chrome.game_over_title;
    }
    if ((game.end_reason || "").trim() === "resign") {
      return (chrome.match_resign_status_message || "").trim();
    }
    // Clock endings (incl. pre-finished grace): seat-aware on-time DB copy only -
    // never generic White/Red wins / turn hints while end_reason is clock-owned.
    const onTime = game.end_reason === "clock_flag" || game.end_reason === "clock_draw";
    if (onTime) {
      if (game.draw || game.end_reason === "clock_draw") {
        return (chrome.you_drew_on_time_message || "").trim();
      }
      if (yourPlayer != null && game.outcome != null) {
        if (game.outcome === yourPlayer) {
          return (chrome.you_won_on_time_message || "").trim();
        }
        if (game.outcome === 1 || game.outcome === 2) {
          return (chrome.you_lost_on_time_message || "").trim();
        }
      }
      // Fail closed until ForcedOutcome arrives - do not invent status_*_wins / turn copy.
      return "";
    }
    if (game.draw) {
      const reason = (game.draw_reason || "").trim();
      // Fail closed: rematch abandon is ops terminal, not a labeled draw reason in chrome.
      if (reason === "rematch" || (game.end_reason || "").trim() === "rematch") {
        return chrome.status_draw;
      }
      return reason
        ? `${chrome.status_draw_reason_prefix}${chrome.status_draw_reason_open}${reason}${chrome.status_draw_reason_close}`
        : chrome.status_draw;
    }
    if (game.outcome === 1) return chrome.status_p1_wins;
    if (game.outcome === 2) return chrome.status_p2_wins;
    if (game.must_continue) return chrome.status_multi_capture;
    // Seat-relative: your/opponent (smart-menu), not white/black labels.
    if (yourPlayer != null) {
      return game.turn === yourPlayer ? chrome.status_your_turn : chrome.status_opponent_turn;
    }
    return game.turn === 1 ? chrome.status_white_to_move : chrome.status_black_to_move;
  }, [chrome, game, gameIdParam, yourPlayer]);

  const gameOfficiallyPaused = isOfficialPause(game);

  useEffect(() => {
    if (gameOfficiallyPaused) setStopConfirmOpen(false);
  }, [gameOfficiallyPaused]);
  const officialPauseBannerLines = useMemo(
    () => buildOfficialPausedBannerLines(game, chrome, officialPauseChrome),
    [chrome, game, officialPauseChrome],
  );
  const pauseOverlayCopy = useMemo(
    () => buildPauseOverlayCopy(game, chrome, officialPauseChrome),
    [chrome, game, officialPauseChrome],
  );
  const pauseActivityRefreshKey = [
    game?.id || "",
    game?.paused ? "1" : "0",
    (game?.pause_kind || "").trim(),
    (game?.pause_reason_key || "").trim(),
    (game?.pause_note || "").trim(),
    String(Number(game?.paused_at_unix_ms) || 0),
  ].join("|");
  const playerPauseControlsEnabled = phase === "playing" && Boolean(game) && !gameOfficiallyPaused;

  const { yourCaptures, opponentCaptures } = useMemo(() => {
    if (!game || yourPlayer == null) {
      return { yourCaptures: 0, opponentCaptures: 0 };
    }
    return getMatchCaptureScores(
      game,
      yourPlayer,
      replayIndex,
      boardRulesQuery.data?.pieces_per_side ?? null,
    );
  }, [boardRulesQuery.data?.pieces_per_side, game, replayIndex, yourPlayer]);

  // Clock-owned endings are not "your turn" even if ForcedOutcome is briefly delayed.
  const clockOwnedEnd = game?.end_reason === "clock_flag" || game?.end_reason === "clock_draw";
  const isYourTurn =
    Boolean(game) &&
    yourPlayer != null &&
    !isGameClosedPayload(game) &&
    !clockOwnedEnd &&
    game?.turn === yourPlayer;

  // Hide legal/must-continue/selection until the piece lands (same sync clocks use).
  // Otherwise server turn/legals flash onto a still-frozen pre-ply board.
  const boardPlySynced = useMemo(() => isBoardPlySynced(game), [game]);
  const showMoveHighlights = Boolean(isYourTurn && boardPlySynced);
  // Input must not wait on boardPlySynced - a missed land used to disable every
  // square until the 5.5s safety fired (mid-game freeze). Own-piece air lock in
  // DraughtsBoard2D / blockInputForAnimation still blocks mid pick→put. Highlights
  // stay gated on showMoveHighlights so legals do not flash onto a pre-ply grid.
  const boardInputEnabled = Boolean(
    phase === "playing" && !game?.paused && replayIndex == null && isYourTurn,
  );

  // Safety net: if land commit never reaches the parent (hitch / stall recover),
  // force-sync board to latest board_after so interactive play cannot freeze forever.
  // Idle uses PLY_SYNC_IDLE_GRACE_MS (not the full airborne budget) - a 5.5s idle
  // wait after a missed land locked input mid-match. While pick→put is airborne,
  // poll until land or hard-cap (multi-capture chain safe). Flutter `_plySyncWatch`.
  useEffect(() => {
    // Also arm during finished: wipe plies may still be landing after phase flip.
    if (!game || boardPlySynced || replayIndex != null) {
      if (plySyncSafetyTimerRef.current != null) {
        window.clearTimeout(plySyncSafetyTimerRef.current);
        plySyncSafetyTimerRef.current = null;
      }
      return;
    }
    if (phase !== "playing" && phase !== "finished") {
      if (plySyncSafetyTimerRef.current != null) {
        window.clearTimeout(plySyncSafetyTimerRef.current);
        plySyncSafetyTimerRef.current = null;
      }
      return;
    }
    const after = lastBoardAfter(game.move_history);
    if (!after?.length) {
      if (plySyncSafetyTimerRef.current != null) {
        window.clearTimeout(plySyncSafetyTimerRef.current);
        plySyncSafetyTimerRef.current = null;
      }
      return;
    }
    if (plySyncSafetyTimerRef.current != null) return;
    const armedAt = Date.now();
    const arm = (delayMs: number) => {
      plySyncSafetyTimerRef.current = window.setTimeout(() => {
        plySyncSafetyTimerRef.current = null;
        // Still airborne (long capture chain) - wait; hard-cap so orphan attr cannot
        // delay forever.
        if (
          document.querySelector("[data-dama-ply-inflight]") &&
          Date.now() - armedAt < PLY_IDLE_FAIL_OPEN_MS * 2
        ) {
          arm(PLY_SYNC_IDLE_GRACE_MS);
          return;
        }
        setGame((prev) => {
          if (!prev || isBoardPlySynced(prev)) return prev;
          const snap = lastBoardAfter(prev.move_history);
          if (!snap?.length) return prev;
          const next = withResolvedOutcome({ ...prev, board: snap });
          gameRef.current = next;
          // Persist so remount does not re-enter unsynced freeze.
          qc.setQueryData(gameStateQueryKey(next.id), next);
          return next;
        });
      }, delayMs);
    };
    arm(PLY_SYNC_IDLE_GRACE_MS);
  }, [game, boardPlySynced, phase, replayIndex, qc]);

  useEffect(() => {
    return () => {
      if (plySyncSafetyTimerRef.current != null) {
        window.clearTimeout(plySyncSafetyTimerRef.current);
        plySyncSafetyTimerRef.current = null;
      }
    };
  }, []);

  // AI/opponent replies arrive on WSS only. Half-open sockets never fire onclose, so
  // after our ply the board sits on their turn forever. Poll GET /state while waiting.
  // smart-menu: immediate refresh + ~500ms interval while AI thinks (API logs showed
  // /move then sparse /state → boards felt frozen until abandon).
  const pollGameId = (game?.id || "").trim();
  const pollGameClosed = isGameClosedPayload(game);
  const pollGamePaused = Boolean(game?.paused);
  useEffect(() => {
    if (phase !== "playing" || replayIndex != null) return;
    if (!pollGameId || !effectiveToken) return;
    if (pollGameClosed || pollGamePaused) return;
    if (isYourTurn) return;
    void hardResyncGameState(pollGameId);
    const interval = window.setInterval(() => {
      void hardResyncGameState(pollGameId);
    }, 500);
    return () => {
      window.clearInterval(interval);
    };
  }, [
    phase,
    replayIndex,
    pollGameId,
    pollGameClosed,
    pollGamePaused,
    isYourTurn,
    effectiveToken,
    hardResyncGameState,
  ]);

  // Clock color follows animating ply (not raw server turn) so AI/opponent slides
  // don't flash your timer white before the piece lands.
  const clockPlayer = useMemo(() => activeClockPlayer(game), [game]);
  const yourClockActive =
    phase === "playing" && !game?.paused && yourPlayer != null && clockPlayer === yourPlayer;
  const opponentClockActive =
    phase === "playing" &&
    !game?.paused &&
    clockPlayer != null &&
    yourPlayer != null &&
    clockPlayer !== yourPlayer;

  const youSeatId =
    yourPlayer === 1 ? game?.player1_id : yourPlayer === 2 ? game?.player2_id : null;
  const oppSeatId =
    yourPlayer === 1 ? game?.player2_id : yourPlayer === 2 ? game?.player1_id : null;
  const youPlayerQuery = usePublicPlayerQuery(youSeatId, Boolean(youSeatId));
  const oppPlayerQuery = usePublicPlayerQuery(
    oppSeatId,
    Boolean(oppSeatId && game?.mode === "pvp"),
  );

  // Clear piece selection when seat turn / forced capture chain changes (smart-menu).
  useEffect(() => {
    void game?.turn;
    void game?.must_continue?.[0];
    void game?.must_continue?.[1];
    void game?.id;
    setSelected(null);
  }, [game?.turn, game?.must_continue?.[0], game?.must_continue?.[1], game?.id]);

  const outcomeMessage = useMemo(() => {
    if (!chrome || !game || phase !== "finished") return null;
    if (game.aborted === true || (game.end_reason || "").trim() === "abort") {
      return (chrome.match_aborted_message || "").trim() || chrome.game_over_title;
    }
    if ((game.end_reason || "").trim() === "resign") {
      if (yourPlayer != null && game.outcome != null && game.outcome !== yourPlayer) {
        return (chrome.match_resigned_message || "").trim();
      }
      if (yourPlayer != null && game.outcome === yourPlayer) {
        return (chrome.match_opponent_resigned_message || "").trim();
      }
      return (chrome.match_resign_status_message || "").trim();
    }
    const onTime = game.end_reason === "clock_flag" || game.end_reason === "clock_draw";
    // Fail closed on clock endings: on-time DB copy only (never generic You won / status_*_wins).
    if (onTime) {
      if (game.draw || game.end_reason === "clock_draw") {
        return (chrome.you_drew_on_time_message || "").trim() || null;
      }
      if (yourPlayer != null) {
        if (game.outcome === yourPlayer) {
          return (chrome.you_won_on_time_message || "").trim() || null;
        }
        if (game.outcome === 1 || game.outcome === 2) {
          return (chrome.you_lost_on_time_message || "").trim() || null;
        }
      }
      // Unseated ambient toast already uses toast_clock_flag; status line stays empty.
      return null;
    }
    if (game.draw) {
      const reason = (game.draw_reason || "").trim();
      if (reason === "rematch" || (game.end_reason || "").trim() === "rematch") {
        return chrome.status_draw;
      }
      return reason
        ? `${chrome.status_draw_reason_prefix}${chrome.status_draw_reason_open}${reason}${chrome.status_draw_reason_close}`
        : chrome.status_draw;
    }
    if (yourPlayer != null) {
      if (game.outcome === yourPlayer) return chrome.you_won_message;
      if (game.outcome === 1 || game.outcome === 2) return chrome.you_lost_message;
    }
    if (game.outcome === 1) return chrome.status_p1_wins;
    if (game.outcome === 2) return chrome.status_p2_wins;
    return chrome.game_over_title;
  }, [chrome, game, phase, yourPlayer]);

  const boardAborted =
    Boolean(game) && (game?.aborted === true || (game?.end_reason || "").trim() === "abort");
  const boardResigned = Boolean(game) && (game?.end_reason || "").trim() === "resign";
  const youWon =
    Boolean(game) &&
    yourPlayer != null &&
    game?.outcome === yourPlayer &&
    !game?.draw &&
    !boardAborted &&
    !boardResigned;
  const youLost =
    Boolean(game) &&
    yourPlayer != null &&
    !game?.draw &&
    !boardAborted &&
    !boardResigned &&
    (game?.outcome === 1 || game?.outcome === 2) &&
    game?.outcome !== yourPlayer;

  // Standard end-of-match FX once the result card is shown (after last land).
  useEffect(() => {
    if (phase !== "finished" || !game) return;
    if (!isGameClosedPayload(game)) return;
    if (gameEndFxRef.current) return;
    gameEndFxRef.current = true;
    // Never stack VS intro on top of the result cinematic.
    setMatchIntroActive(false);
    if (!matchResultDismissedRef.current) setMatchResultActive(true);
    // Unplayed Stop and resign are not played wins. Both seats still get the finished cover.
    if (boardAborted || game.draw || boardResigned) {
      void playGameNotify("info");
      return;
    }
    if (youWon) {
      void playGameNotify("win");
      void fireGameVictoryCelebration();
      return;
    }
    if (youLost) {
      void playGameNotify("loss");
      void fireGameDefeatPulse();
      return;
    }
    void playGameNotify(game.outcome === 1 ? "win" : "loss");
  }, [phase, game, youWon, youLost, boardAborted, boardResigned]);

  const startAi = useCallback(async () => {
    if (!chrome) return false;
    if (!vsAiEnabled) {
      toast.error(chrome.toast_computer_unavailable);
      return false;
    }
    if (!aiDepths.length || depth == null) {
      toast.error(chrome.toast_difficulty_unavailable);
      return false;
    }
    if (
      timeControlPresets.length === 0 ||
      !(clockSeconds > 0) ||
      !timeControlPresets.some((p) => p.seconds === clockSeconds)
    ) {
      toast.error(
        (railChrome?.toast_time_control_unavailable || chrome.toast_start_failed || "").trim(),
      );
      return false;
    }
    const selectedSize =
      boardSize != null && boardSizeOptions.includes(boardSize) ? boardSize : null;
    if (selectedSize == null || !railChrome || !boardSizeChromeLabel(selectedSize, railChrome)) {
      toast.error((railChrome?.board_size_required || chrome.toast_start_failed || "").trim());
      return false;
    }
    setBusy(true);
    try {
      const session = await startGameMutation.mutateAsync({
        mode: "ai",
        ai_search_depth: depth,
        time_control_seconds: clockSeconds,
        board_size: selectedSize,
      });
      // New match id while keep-alive board may still hold a fly - suppress stale land.
      suppressPlyLandRef.current = true;
      setGame(session);
      setSelected(null);
      setPhase("playing");
      toast.success(chrome.toast_practice_started);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : chrome.toast_start_failed;
      // Zombie account JWT: clear and fall back to guest practice (AI is public).
      if (
        isAiMode &&
        token &&
        (msg === "unauthorized" || /unauthor/i.test(msg) || /verification required/i.test(msg))
      ) {
        useAuthStore.getState().clearSession();
        autoStartedRef.current = false;
        setBusy(false);
        return false;
      }
      toast.error(chrome.toast_start_failed);
      // Allow retry after OTP verify / transient failure.
      autoStartedRef.current = false;
      return false;
    } finally {
      setBusy(false);
    }
  }, [
    chrome,
    railChrome,
    depth,
    clockSeconds,
    timeControlPresets,
    vsAiEnabled,
    aiDepths.length,
    startGameMutation,
    isAiMode,
    token,
    boardSize,
    boardSizeOptions,
  ]);

  // Training / practice: auto-start AI board (mobile MatchBoardPage parity).
  useEffect(() => {
    if (!hydrated || !effectiveToken || !chrome) return;
    if (gameIdParam) return;
    if (game || busy || autoStartedRef.current) return;
    if (flagsQuery.isLoading || !vsAiEnabled) return;
    if (!aiDepths.length || depth == null) return;
    if (!(clockSeconds > 0) || timeControlPresets.length === 0) return;
    if (boardSize == null || !boardSizeOptions.includes(boardSize)) return;
    // Signed-in OTP only - guest practice JWTs skip OTP.
    if (token && userId && flagsQuery.data?.otp_required && !otpSessionOk) return;
    const mode = (modeParam || "ai").toLowerCase();
    if (mode !== "ai" && mode !== "practice") return;
    autoStartedRef.current = true;
    setPracticeBootstrapping(true);
    void startAi().then((ok) => {
      setPracticeBootstrapping(false);
      if (!ok) autoStartedRef.current = false;
    });
  }, [
    hydrated,
    effectiveToken,
    token,
    userId,
    chrome,
    gameIdParam,
    game,
    busy,
    flagsQuery.isLoading,
    flagsQuery.data?.otp_required,
    otpSessionOk,
    vsAiEnabled,
    clockSeconds,
    timeControlPresets.length,
    aiDepths.length,
    depth,
    modeParam,
    startAi,
    boardSize,
    boardSizeOptions,
  ]);

  const onSelectSquare = useCallback(
    (row: number, col: number) => {
      // Roster parity: do NOT tap-dismiss the timed VS cinematic - let duration
      // (+ fail-open) finish. Overlay is pointer-events-none so the board stays
      // playable under the design without cutting the intro short.
      // Do not gate on `busy` - start/hydrate busy used to swallow taps on a painted
      // board (API logs: start → abandon with zero /move).
      if (!chrome || !game || isGameClosedPayload(game) || game.paused) {
        if (chrome && game?.paused) {
          const raw = isOfficialPause(game) ? chrome.err_officially_paused : chrome.err_game_paused;
          const label = (raw || "").trim();
          if (label) toast.message(label);
        }
        return;
      }
      if (yourPlayer == null || game.turn !== yourPlayer) return;
      if (game.mode === "ai" && game.ai_player != null && game.turn === game.ai_player) return;
      // Sync lock before any setState - React closures otherwise re-fire the same
      // legal put and POST a second /move → "Move failed" (smart-menu moveLockRef).
      if (moveSubmitLockRef.current || pendingLocalMoveRef.current) return;

      const cell = game.board[row]?.[col];
      // Partial WS/merge payloads can omit legal_moves - never throw (that froze the board).
      const legals = game.legal_moves ?? [];
      const captureMoves = legals.filter((m) => (m.captures?.length ?? 0) > 0);
      const forcedCaptures = captureMoves.length > 0 && captureMoves.length === legals.length;
      const canSelectPiece = (r: number, c: number) => {
        if (game.must_continue) {
          return game.must_continue[0] === r && game.must_continue[1] === c;
        }
        if (forcedCaptures) {
          return captureMoves.some((m) => m.from[0] === r && m.from[1] === c);
        }
        return true;
      };

      if (!selected) {
        if (cell && cell.p === yourPlayer && canSelectPiece(row, col)) {
          setSelected([row, col]);
        }
        return;
      }

      if (selected[0] === row && selected[1] === col) {
        if (!game.must_continue) setSelected(null);
        return;
      }

      if (cell && cell.p === yourPlayer && canSelectPiece(row, col)) {
        setSelected([row, col]);
        return;
      }

      const legal = legals.find(
        (m) =>
          m.from[0] === selected[0] &&
          m.from[1] === selected[1] &&
          m.to[0] === row &&
          m.to[1] === col,
      );
      if (!legal) {
        setIllegalShakeKey((k) => k + 1);
        toast.message(chrome.toast_illegal_square);
        return;
      }

      const seat =
        userId && game.player1_id === userId
          ? 1
          : userId && game.player2_id === userId
            ? 2
            : game.mode === "ai"
              ? 1
              : game.turn;
      const from = selected;
      const to: [number, number] = [row, col];
      const submittedPly = (game.move_count ?? game.move_history?.length ?? 0) + 1;
      void unlockGameAudio();
      moveSubmitLockRef.current = true;
      const optimistic = applyOptimisticDraughtsMove(game, selected, to, seat);
      if (optimistic) {
        pendingLocalMoveRef.current = true;
        // Keep gameRef in sync immediately so a fast move_ack cannot merge against pre-optimistic state.
        gameRef.current = optimistic;
        setGame(optimistic);
        // Persist freeze-merged optimistic so remount mid pick→put cannot seed board_after.
        if (optimistic.id) qc.setQueryData(gameStateQueryKey(optimistic.id), optimistic);
        setSelected(null);
        if (game.mode === "ai" && !optimistic.must_continue && optimistic.outcome == null) {
          setAiThinking(true);
        }
        // Place SFX on board land phase only (not when the piece starts moving).
      } else {
        setSelected(null);
      }

      // REST `/move` is primary (same ApplyMoveCore as WSS). Half-open `/ws/game`
      // accepted writes with no ack and left optimistic AI/opponent turns forever.
      // WSS still receives BroadcastGame for opponents/spectate; do not dual-send
      // (second ApplyMoveCore → false "illegal" / ghost interactive freeze).
      void submitMoveViaRest(game.id, from, to)
        .catch(() => {
          const live = gameRef.current;
          if (isGameClosedPayload(live)) {
            pendingLocalMoveRef.current = false;
            return;
          }
          const livePly = live?.move_count ?? live?.move_history?.length ?? 0;
          // Duplicate submit after the first ply already landed - resync quietly.
          // Non-force: never rewind a newer local ply (awaiting-reply poll parity).
          if (livePly >= submittedPly) {
            pendingLocalMoveRef.current = false;
            void hardResyncGameState(game.id, { force: false });
            return;
          }
          setAiThinking(false);
          toast.error(chrome.toast_move_failed || chrome.toast_live_required);
          // Explicit rewindGhost: only failed submit may snap optimistic back.
          // Do not clear pending before this call - reconnect races must not
          // look like "no ghost" while we still need authoritative recovery.
          void hardResyncGameState(game.id, { force: true, rewindGhost: true });
        })
        .finally(() => {
          moveSubmitLockRef.current = false;
        });
    },
    [chrome, game, selected, userId, yourPlayer, qc, hardResyncGameState, submitMoveViaRest],
  );

  // Honor URL mode and live game.mode - AI resume must not stay stuck as PvP.
  const isPvpSession = game?.mode === "ai" ? false : !isAiMode || game?.mode === "pvp";

  // Must stay above chrome/token early-returns (Rules of Hooks).
  useEffect(() => {
    const id = (game?.id || "").trim();
    const mode = (game?.mode || "").trim().toLowerCase();
    // AI practice + friends/PvP/tournament seats all get the esports VS intro.
    if (!id || phase !== "playing") return;
    if (mode !== "pvp" && mode !== "ai") return;
    if (matchIntroSeenRef.current === id) return;
    // Match-start only: require explicit move_count === 0 (missing count → no intro).
    if (typeof game?.move_count !== "number") return;
    if (game.move_count > 0) {
      matchIntroSeenRef.current = id;
      return;
    }
    // Prefer seat bios for avatar/flag, but never block the cinematic forever
    // (guest/AI public-player loads used to skip the whole intro).
    if (youSeatId && youPlayerQuery.isLoading) return;
    if (mode === "pvp") {
      const oppId = userId && game.player1_id === userId ? game.player2_id : game.player1_id;
      if (oppId && oppPlayerQuery.isLoading) return;
    }
    // Mark seen only when we actually arm the overlay (not before chrome is ready).
    // Roster parity: VS + aria arm the cinematic; duration may hydrate late
    // (fallback below) - do not skip the whole intro when duration is briefly empty.
    if (!(railChrome?.match_intro_vs_label || chrome?.match_intro_vs_label || "").trim()) return;
    if (!(railChrome?.match_intro_aria || chrome?.match_intro_aria || "").trim()) return;
    // Full VS cinematic (player vs player). Overlay is pointer-events-none so the
    // board stays tappable under the timed design (freeze-safe).
    matchIntroSeenRef.current = id;
    setMatchResultActive(false);
    setMatchIntroActive(true);
  }, [
    game?.id,
    game?.mode,
    game?.move_count,
    game?.player1_id,
    game?.player2_id,
    phase,
    userId,
    youSeatId,
    youPlayerQuery.isLoading,
    oppPlayerQuery.isLoading,
    chrome,
    railChrome?.match_intro_vs_label,
    railChrome?.match_intro_aria,
  ]);

  // Hard fail-open: intro cover must never outlive its cap (stuck active → freeze).
  useEffect(() => {
    if (!matchIntroActive) return;
    const t = window.setTimeout(() => setMatchIntroActive(false), 5500);
    return () => window.clearTimeout(t);
  }, [matchIntroActive]);

  // Radix/popover can leave body { pointer-events: none } - clear when play starts.
  // Mid-match Depth/Time/rail teardown used to re-lock body and freeze the plane
  // until the next 1s tick; poll faster + clear on every board pointer.
  // Key on game id so rematch (phase stays playing) re-arms the poll.
  const bodyPeGameId = phase === "playing" ? (game?.id || "").trim() : "";
  useEffect(() => {
    if (!bodyPeGameId) return;
    releaseBodyPointerEvents();
    const id = window.setInterval(releaseBodyPointerEvents, 250);
    return () => {
      window.clearInterval(id);
      releaseBodyPointerEvents();
    };
  }, [bodyPeGameId]);

  // Must stay above chrome/token early-returns (Rules of Hooks).
  // Dual authoritative clocks from server; local tick only interpolates between syncs.
  // Trust game.clock_active only - server already fail-closed when match_clock is off/unarmed.
  const clockEnabled = Boolean(game?.clock_active);
  const claimClockFlag = useCallback(() => {
    const ws = wsRef.current;
    const gid = (gameRef.current?.id || "").trim();
    if (!gid) return;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "clock_flag", game_id: gid }));
      return;
    }
    // REST fallback when the game socket is down (server still authoritative).
    const tok = useAuthStore.getState().token;
    if (!tok) return;
    void restClient
      .post(`/games/${gid}/clock-flag`, {}, { headers: authHeaders(tok) })
      .then((res) => {
        const payload = res.data as GamePayload | undefined;
        if (!payload?.id) return;
        // Merge terminal clock-flag so an in-flight ply is not snapped away.
        setGame((prev) => {
          const merged = pendingLocalMoveRef.current
            ? mergeBoardStateAfterPlayerMove(prev, payload)
            : mergeRemoteBoardState(prev, payload);
          gameRef.current = merged;
          return merged;
        });
      })
      .catch(() => {
        /* fail closed; next tick / hydrate retries */
      });
  }, []);
  const { p1Label, p2Label } = useServerMatchClocks({
    gameKey: game?.id || "",
    enabled: clockEnabled,
    p1RemainingMs: typeof game?.clock_p1_remaining_ms === "number" ? game.clock_p1_remaining_ms : 0,
    p2RemainingMs: typeof game?.clock_p2_remaining_ms === "number" ? game.clock_p2_remaining_ms : 0,
    serverNowMs: typeof game?.clock_server_now_ms === "number" ? game.clock_server_now_ms : 0,
    // Follow animating ply (activeClockPlayer) so seats don't flash mid-slide.
    turn: clockPlayer ?? (game?.turn === 1 || game?.turn === 2 ? game.turn : 1),
    running:
      phase === "playing" && !game?.paused && !isGameClosedPayload(game) && clockPlayer != null,
    paused: Boolean(game?.paused),
    onFlag: claimClockFlag,
  });
  const seatClock = yourPlayer === 2 ? p2Label : p1Label;
  const opponentSeatClock = yourPlayer === 2 ? p1Label : p2Label;

  // isLoading = no cached chrome yet. Soft refetch (isFetching) keeps painting.
  if (chromeQuery.isLoading && !chrome) {
    // Embedded: keep HomePlayHub shell - never replace it with a second full-hub skeleton.
    if (renderEmbedded) {
      return (
        <>
          {renderEmbedded({
            phase: "menu",
            game: null,
            busy: true,
            bootstrapping: true,
            boardHydrating: true,
            yourName: "",
            opponentName: "",
            yourTurnHint: "",
            yourCaptures: 0,
            opponentCaptures: 0,
            yourPlayer: null,
            seatClock: null,
            opponentSeatClock: null,
            boardNode: <BoardAreaSkeleton boardSize={game?.size ?? boardRulesQuery.data?.size} />,
            boardControls: null,
            historyNode: null,
            metaNode: null,
            resultNode: null,
            openStopConfirm: () => undefined,
            endLocalSession: () => undefined,
            restartAi: () => undefined,
            stopLabel: "",
            stopPending: false,
            stopPendingLabel: "",
            practiceBlurb: "",
          })}
        </>
      );
    }
    // Standalone: one PlayHubSkeleton until chrome+board are ready (see below).
    return <PlayHubSkeleton />;
  }

  if (chromeQuery.isError || !chrome) {
    const unavailable =
      (chromeQuery.data?.play_chrome_unavailable || "").trim() ||
      (chromeQuery.error instanceof Error ? chromeQuery.error.message : "").trim();
    // Never keep board skeleton when chrome failed closed / empty.
    return (
      <div className="w-full space-y-4">
        {unavailable ? <p className="text-sm text-[var(--dama-danger)]">{unavailable}</p> : null}
      </div>
    );
  }

  // PvP / resume require a real account. VS-AI is free via guest practice JWT.
  if (hydrated && !token && !isAiMode) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-6">
        <h1 className="font-display text-3xl font-bold">{chrome.page_title}</h1>
        <p className="text-sm text-[var(--dama-muted)]">{chrome.choose_mode_hint}</p>
        <p className="text-sm">
          <SignInLink className="text-[var(--dama-gold)] underline" />
        </p>
      </div>
    );
  }
  // Resume with cached/hydrated board: paint immediately while practice JWT mints.
  // Only block on a blank lobby when there is no board to show yet.
  if (hydrated && isAiMode && !effectiveToken && !game && !resumeQuery.data) {
    if (renderEmbedded) {
      return (
        <>
          {renderEmbedded({
            phase: "menu",
            game: null,
            busy: true,
            bootstrapping: true,
            boardHydrating: true,
            yourName: "",
            opponentName: "",
            yourTurnHint: "",
            yourCaptures: 0,
            opponentCaptures: 0,
            yourPlayer: null,
            seatClock: null,
            opponentSeatClock: null,
            boardNode: <BoardAreaSkeleton boardSize={boardRulesQuery.data?.size} />,
            boardControls: null,
            historyNode: null,
            metaNode: null,
            resultNode: null,
            openStopConfirm: () => undefined,
            endLocalSession: () => undefined,
            restartAi: () => undefined,
            stopLabel: "",
            stopPending: false,
            stopPendingLabel: "",
            practiceBlurb: "",
          })}
        </>
      );
    }
    return <PlayHubSkeleton boardSize={boardRulesQuery.data?.size} />;
  }

  const guestSeats = pieceSeatNames(piecePalette);
  const nameMax = railChrome?.live_player_name_max_chars;
  const nameSuffix = railChrome?.name_truncate_suffix;
  const yourNameRaw =
    (youPlayerQuery.data?.player?.username || "").trim() ||
    (isAccount ? (chrome.label_white || "").trim() : guestSeats.light);
  const opponentNameRaw =
    game?.mode === "ai"
      ? (chrome.play_computer_action || "").trim()
      : (oppPlayerQuery.data?.player?.username || "").trim() ||
        (isAccount ? (chrome.label_black || "").trim() : guestSeats.dark);
  const yourName =
    nameMax != null && nameSuffix
      ? formatPlayerNameDisplay(yourNameRaw, nameMax, nameSuffix)
      : yourNameRaw;
  const opponentName =
    nameMax != null && nameSuffix
      ? formatPlayerNameDisplay(opponentNameRaw, nameMax, nameSuffix)
      : opponentNameRaw;

  const toSeatHover = (
    id: string | null | undefined,
    username: string,
    data: typeof youPlayerQuery.data,
    playingFallback?: boolean,
  ): RailPlayer | null => {
    const pid = (id || "").trim();
    const name = (data?.player?.username || username || "").trim();
    if (!pid || !name) return null;
    const p = data?.player;
    return {
      id: pid,
      username: name,
      rating: typeof p?.rating === "number" ? p.rating : 0,
      xp: typeof p?.xp === "number" ? p.xp : 0,
      wins: typeof p?.wins === "number" ? p.wins : 0,
      losses: typeof p?.losses === "number" ? p.losses : 0,
      draws: typeof p?.draws === "number" ? p.draws : 0,
      countryCode: p?.country_code,
      avatarThumbUrl: p?.avatar_thumb_url,
      avatarFullUrl: p?.avatar_full_url,
      online: p?.online ?? data?.online,
      playing: p?.playing ?? data?.playing ?? playingFallback,
      playingGameId: p?.playing_game_id ?? data?.playing_game_id ?? game?.id ?? null,
      hostTrustBadge: p?.host_trust_badge ?? null,
      hostTrustTier: p?.host_trust_tier ?? null,
    };
  };
  const yourHoverPlayer = toSeatHover(
    youSeatId,
    yourNameRaw,
    youPlayerQuery.data,
    phase === "playing" && Boolean(youSeatId),
  );
  const opponentHoverPlayer =
    game?.mode === "pvp"
      ? toSeatHover(
          oppSeatId,
          opponentNameRaw,
          oppPlayerQuery.data,
          phase === "playing" && Boolean(oppSeatId),
        )
      : null;

  const seatFlip = Boolean(userId && game?.player2_id === userId);

  const shareGameUrl = async () => {
    const id = (game?.id || gameIdParam || "").trim();
    if (!id || !railChrome) return;
    // Share is for watchers - same spectate deep-link as SpectateHub (not seat resume).
    const url = `${window.location.origin}/?view=spectate&gameId=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
      toast.success(railChrome.copied_action);
    } catch {
      toast.error(railChrome.toast_copy_failed);
    }
  };

  // One compact seat-trailing row (lobby parity) - never stack flip/2D/3D or the
  // measured board square shrinks and leaves L/R + T/B gutters.
  const boardViewToggle = railChrome ? (
    <div className="inline-flex shrink-0 items-center gap-1">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--dama-border)] bg-[var(--dama-panel)] text-[var(--dama-muted)] hover:text-[var(--dama-text)]"
        aria-label={railChrome.flip_board_aria}
        onClick={() => {
          // Same gate as 2D↔3D - flip remaps screen coords mid-flight → flicker.
          // Stuck attr must not drop the click forever (chain-safe fail-open).
          runWhenPlyIdle(
            () => setFlipManual((v) => !(v ?? seatFlip)),
            PLY_IDLE_FAIL_OPEN_MS,
            "live-flip",
          );
        }}
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--dama-border)] bg-[var(--dama-panel)] text-[var(--dama-muted)] hover:text-[var(--dama-text)]"
        aria-label={railChrome.share_game_aria}
        onClick={() => void shareGameUrl()}
      >
        {shareCopied ? (
          <Check className="h-3.5 w-3.5 text-[var(--dama-online)]" aria-hidden />
        ) : (
          <Share2 className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
      <div
        className="inline-flex flex-row gap-0.5 rounded-md border border-[var(--dama-border)] bg-[var(--dama-panel)] p-0.5"
        // biome-ignore lint/a11y/useSemanticElements: board view segmented toggle
        role="group"
        aria-label={railChrome.label_board}
      >
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center gap-1 rounded-[5px] px-2.5 py-1.5 text-xs font-semibold",
            boardView === "2d"
              ? "bg-[var(--dama-surface)] text-[var(--dama-text)]"
              : "text-[var(--dama-muted)] hover:text-[var(--dama-text)]",
          )}
          aria-pressed={boardView === "2d"}
          onClick={() => {
            // 2D↔3D remounts the plane; useBoardViewMode defers mid pick→put (chain-safe fail-open).
            setBoardView("2d");
          }}
        >
          <Box className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {railChrome.board_view_2d}
        </button>
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center gap-1 rounded-[5px] px-2.5 py-1.5 text-xs font-semibold",
            boardView === "3d"
              ? "bg-[var(--dama-surface)] text-[var(--dama-text)]"
              : "text-[var(--dama-muted)] hover:text-[var(--dama-text)]",
          )}
          aria-pressed={boardView === "3d"}
          onClick={() => {
            setBoardView("3d");
          }}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {railChrome.board_view_3d}
        </button>
      </div>
    </div>
  ) : null;

  // Paint session-tier cache immediately (lists/tables parity). Never skeleton on
  // isFetching / auth rehydrate when a board is already seeded from React Query.
  const showBoardSkeleton =
    Boolean(gameIdParam && !game && !hydrated && !resumeQuery.data) ||
    (busy && !game) ||
    (practiceBootstrapping && !game) ||
    (startGameMutation.isPending && !game) ||
    (resumeQuery.isLoading && !game && !resumeQuery.data) ||
    Boolean(gameIdParam && !game && !resumeQuery.data && hydrated) ||
    Boolean(game && !(displayBoard && displayBoard.length > 0)) ||
    Boolean(
      !isPvpSession &&
        phase === "menu" &&
        effectiveToken &&
        vsAiEnabled &&
        !game &&
        !flagsQuery.isLoading,
    );
  /** 3D canvas still covering with BoardAreaSkeleton under a 52svh host = stamp. */
  const boardPlaneHydrating =
    boardView === "3d" && Boolean(displayBoard && displayBoard.length > 0) && !boardPlaneReady;

  // Standalone only: keep the SAME PlayHubSkeleton until a real board can paint.
  // Swapping PlayHubSkeleton → BoardColumnSkeleton remounted the column at a new size (old→new flash).
  const fullColumnSkeleton = showBoardSkeleton && !(game && phase !== "menu");
  if (!renderEmbedded && fullColumnSkeleton) {
    return <PlayHubSkeleton />;
  }

  const onTimeResult = game?.end_reason === "clock_flag" || game?.end_reason === "clock_draw";
  const yourTurnHint =
    phase === "finished"
      ? onTimeResult
        ? outcomeMessage || ""
        : outcomeMessage || chrome.game_over_title
      : replayIndex != null
        ? (chrome.status_replay || chrome.label_moves || "").trim()
        : phase === "playing" && game?.paused
          ? ""
          : phase === "playing" && game
            ? onTimeResult
              ? // Land-animation grace: reuse on-time statusText (never Your turn / opponent turn).
                statusText
              : isYourTurn
                ? chrome.status_your_turn
                : game.mode === "ai" &&
                    (aiThinking || (game.ai_player != null && game.turn === game.ai_player))
                  ? chrome.status_opponent_turn
                  : chrome.status_opponent_turn
            : statusText;

  const oppTurnHint =
    phase === "playing" &&
    game &&
    !game.paused &&
    !onTimeResult &&
    !isYourTurn &&
    game.mode === "ai"
      ? chrome.status_opponent_turn
      : undefined;

  // Fill PlayBoardColumn’s square host (same as spectate / standalone) - never stack
  // extra chrome under the board inside the square (that reads as L/R/T/B padding).
  const introVs = (railChrome?.match_intro_vs_label || chrome.match_intro_vs_label || "").trim();
  const introAria = (railChrome?.match_intro_aria || chrome.match_intro_aria || "").trim();
  const introStarting = (
    railChrome?.match_intro_starting_label ||
    chrome.match_intro_starting_label ||
    ""
  ).trim();
  // Cap intro so misconfigured chrome cannot cover the board forever (reads as freeze).
  // Roster parity: missing duration still shows the full cinematic (fallback 3500).
  const introDurationRaw = Number.parseInt(
    (railChrome?.match_intro_duration_ms || chrome.match_intro_duration_ms || "").trim(),
    10,
  );
  const introDurationMs =
    Number.isFinite(introDurationRaw) && introDurationRaw > 0
      ? Math.min(introDurationRaw, 5000)
      : 3500;
  const resultDurationRaw = Number.parseInt(
    (railChrome?.match_result_duration_ms || chrome.match_result_duration_ms || "").trim(),
    10,
  );
  const resultDurationMs =
    Number.isFinite(resultDurationRaw) && resultDurationRaw > 0 ? resultDurationRaw : 3500;
  const resultTone = game?.draw ? "draw" : youWon ? "win" : youLost ? "loss" : "draw";
  // Clock endings: on-time aria only (never generic You won / You lost aria).
  const resultAria =
    boardAborted || boardResigned
      ? (outcomeMessage || chrome.game_over_title || "").trim()
      : (onTimeResult
          ? resultTone === "win"
            ? railChrome?.match_result_win_on_time_aria || chrome.match_result_win_on_time_aria
            : resultTone === "loss"
              ? railChrome?.match_result_loss_on_time_aria || chrome.match_result_loss_on_time_aria
              : railChrome?.match_result_draw_on_time_aria || chrome.match_result_draw_on_time_aria
          : resultTone === "win"
            ? railChrome?.match_result_win_aria || chrome.match_result_win_aria
            : resultTone === "loss"
              ? railChrome?.match_result_loss_aria || chrome.match_result_loss_aria
              : railChrome?.match_result_draw_aria || chrome.match_result_draw_aria
        )?.trim() || "";

  const boardNode =
    game && displayBoard && displayBoard.length > 0 ? (
      <div
        key={game.id}
        className={cn(
          "relative h-full w-full overflow-hidden",
          // Never block pointers once playing - busy was for start/hydrate only and
          // left the live board unclickable (abandon-with-zero-moves in API logs).
          replayIndex != null
            ? "opacity-90"
            : busy && phase !== "playing"
              ? "pointer-events-none opacity-60"
              : undefined,
        )}
        onPointerDownCapture={() => {
          // Clear stuck body locks before the square handler runs (mid-game freeze).
          releaseBodyPointerEvents();
        }}
      >
        {boardView === "2d" ? (
          <DraughtsBoard2D
            board={displayBoard}
            legalMoves={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? []
                : (game.legal_moves ?? [])
            }
            selected={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? null
                : selected
            }
            onSelectSquare={onSelectSquare}
            interactive={boardInputEnabled}
            mustContinue={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? null
                : game.must_continue
            }
            flipBoard={flipBoard}
            moveHistory={replayIndex != null ? [] : history}
            yourPlayer={yourPlayer}
            replayMode={replayIndex != null}
            illegalShakeKey={illegalShakeKey}
            // Keep land sync across replay scrub + finished - forceRecover on
            // replay enter must still tip-sync parent (displayBoard is historical).
            onPlyAnimated={handlePlyAnimated}
          />
        ) : (
          <DraughtsScene3D
            board={displayBoard}
            legalMoves={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? []
                : (game.legal_moves ?? [])
            }
            selected={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? null
                : selected
            }
            onSelectSquare={onSelectSquare}
            interactive={boardInputEnabled}
            mustContinue={
              phase !== "playing" || game.paused || replayIndex != null || !showMoveHighlights
                ? null
                : game.must_continue
            }
            flipBoard={flipBoard}
            moveHistory={replayIndex != null ? [] : history}
            yourPlayer={yourPlayer}
            replayMode={replayIndex != null}
            illegalShakeKey={illegalShakeKey}
            // Keep land sync across playing→finished + replay scrub (wipe / forceRecover).
            onPlyAnimated={handlePlyAnimated}
            onPaintReady={onBoardPlanePaintReady}
          />
        )}
        {phase === "playing" && showMoveHighlights && game.must_continue ? (
          <p
            className="pointer-events-none absolute inset-x-0 bottom-1 z-10 px-2 text-center text-xs text-[var(--dama-muted)]"
            aria-live="polite"
          >
            {chrome.status_multi_capture}
          </p>
        ) : null}
      </div>
    ) : showBoardSkeleton ? (
      // Standalone host swaps the whole column to BoardColumnSkeleton; embedded
      // HomePlayHub uses boardHydrating → full BoardColumnSkeleton (never this stamp alone).
      <BoardAreaSkeleton boardSize={game?.size ?? boardRulesQuery.data?.size} />
    ) : (
      <div className="flex aspect-square w-full items-center justify-center border border-dashed border-[var(--dama-border)] bg-[var(--dama-card)]">
        <p className="text-sm text-[var(--dama-muted)]">{chrome.board_waiting}</p>
      </div>
    );

  const pauseOverlaySeats = {
    top: {
      username: opponentNameRaw,
      avatarUrl:
        game?.mode === "pvp"
          ? oppPlayerQuery.data?.player?.avatar_full_url ||
            oppPlayerQuery.data?.player?.avatar_thumb_url
          : undefined,
      countryCode: game?.mode === "pvp" ? oppPlayerQuery.data?.player?.country_code : undefined,
      hostTrustBadge:
        game?.mode === "pvp" ? (oppPlayerQuery.data?.player?.host_trust_badge ?? null) : null,
      hostTrustTier:
        game?.mode === "pvp" ? (oppPlayerQuery.data?.player?.host_trust_tier ?? null) : null,
    },
    bottom: {
      username: yourNameRaw,
      avatarUrl:
        youPlayerQuery.data?.player?.avatar_full_url ||
        youPlayerQuery.data?.player?.avatar_thumb_url,
      countryCode: youPlayerQuery.data?.player?.country_code,
      hostTrustBadge: youPlayerQuery.data?.player?.host_trust_badge ?? null,
      hostTrustTier: youPlayerQuery.data?.player?.host_trust_tier ?? null,
    },
  };

  // Square board plane only (seats stay visible around the cinematic).
  // Pause cover wins over intro so reconnect mid-pause stays clear.
  const boardCoverOverlay =
    phase === "playing" && game?.paused && pauseOverlayCopy && introVs ? (
      <MatchPauseOverlay
        active
        vsLabel={introVs}
        ariaLabel={pauseOverlayCopy.ariaLabel}
        statusLabel={pauseOverlayCopy.statusLabel}
        bannerLine={pauseOverlayCopy.bannerLine}
        byLine={pauseOverlayCopy.byLine}
        reasonLine={pauseOverlayCopy.reasonLine}
        noteLine={pauseOverlayCopy.noteLine}
        sinceLine={pauseOverlayCopy.sinceLine}
        footerLine={pauseOverlayCopy.footerLine}
        footerLineFmt={pauseOverlayCopy.footerLineFmt}
        expiresAtUnixMs={pauseOverlayCopy.expiresAtUnixMs}
        nameMaxChars={nameMax}
        nameSuffix={nameSuffix}
        top={pauseOverlaySeats.top}
        bottom={pauseOverlaySeats.bottom}
      />
    ) : phase === "finished" &&
      boardCoverPainted &&
      !matchResultDismissed &&
      (matchResultActive || boardAborted || boardResigned) &&
      (onTimeResult
        ? Boolean(outcomeMessage)
        : Boolean(outcomeMessage || chrome.game_over_title)) ? (
      <MatchResultOverlay
        active
        tone={resultTone}
        stopped={boardAborted || boardResigned}
        title={(chrome.game_over_title || "").trim()}
        message={(
          (onTimeResult ? outcomeMessage : outcomeMessage || chrome.game_over_title) || ""
        ).trim()}
        ariaLabel={(resultAria || outcomeMessage || "").trim()}
        durationMs={resultDurationMs}
        onDone={() => {
          matchResultDismissedRef.current = true;
          setMatchResultDismissed(true);
          setMatchResultActive(false);
        }}
      />
    ) : introVs && introAria && matchIntroActive && !game?.paused ? (
      <MatchIntroOverlay
        active={matchIntroActive}
        vsLabel={introVs}
        ariaLabel={introAria}
        startingLabel={introStarting}
        durationMs={introDurationMs}
        nameMaxChars={nameMax}
        nameSuffix={nameSuffix}
        top={pauseOverlaySeats.top}
        bottom={pauseOverlaySeats.bottom}
        // No start SFX here: match_found already cues matchmaking; game_start
        // (same asset) doubled the "piece put" thud over the VS intro on 2D/3D.
        onDone={() => setMatchIntroActive(false)}
      />
    ) : null;

  const historyNode =
    game && history.length > 0 ? (
      <GameMoveHistory
        layout="sidebar"
        moves={history}
        boardSize={game.size}
        replayIndex={replayIndex}
        onSelectLive={() => {
          // Live chip remounts out of replayMode; defer mid pick→put.
          runWhenPlyIdle(() => setReplayIndex(null), PLY_IDLE_FAIL_OPEN_MS, "live-live");
        }}
        onSelectMove={(idx) => {
          // Replay remounts the plane; defer mid pick→put (chain-safe fail-open).
          runWhenPlyIdle(() => setReplayIndex(idx), PLY_IDLE_FAIL_OPEN_MS, "live-replay");
        }}
        liveLabel={(chrome.live_label || "").trim()}
        historyLabel={(chrome.history_label || chrome.label_moves || "").trim()}
        skipLabels={{
          first_action_label: chrome.history_skip_first,
          prev_action_label: chrome.history_skip_prev,
          next_action_label: chrome.history_skip_next,
          last_action_label: chrome.history_skip_last,
          skip_to_action_label: chrome.history_skip_go,
          page_summary_fmt: chrome.history_skip_page_of,
        }}
      />
    ) : null;

  const modeDisplay = (() => {
    const m = (game?.mode || "").trim().toLowerCase();
    if (m === "ai") return (railChrome?.mode_ai || "").trim();
    if (m === "pvp") return (railChrome?.mode_pvp || "").trim();
    return "";
  })();

  const metaNode = game ? (
    <div className="space-y-2 border-t border-[var(--dama-border)] pt-4 text-sm">
      {modeDisplay ? (
        <p className="text-[var(--dama-muted-foreground)]">
          {chrome.label_mode}
          {chrome.label_value_separator}
          <span className="text-[var(--dama-text)]">{modeDisplay}</span>
        </p>
      ) : null}
      <p className="text-[var(--dama-muted-foreground)]">
        {chrome.label_game}
        {chrome.label_value_separator}
        <span className="text-[var(--dama-text)]">
          {formatGameIdDisplay(game.id, chrome.id_truncate_chars, chrome.id_truncate_suffix)}
        </span>
      </p>
      <p className="text-[var(--dama-muted-foreground)]">
        {chrome.label_moves}
        {chrome.label_value_separator}
        <span className="text-[var(--dama-text)]">{game.move_count}</span>
      </p>
      <p className="text-[var(--dama-muted-foreground)]">
        {chrome.label_halfmove}
        {chrome.label_value_separator}
        <span className="text-[var(--dama-text)]">{game.halfmove_clock}</span>
      </p>
      {boardRulesQuery.data ? (
        <p className="text-[var(--dama-muted-foreground)]">
          {chrome.label_rules}
          {chrome.label_value_separator}
          <span className="text-[var(--dama-text)]">
            {boardRulesQuery.data.variant}
            {chrome.seat_meta_separator}
            {game.size}
            {chrome.board_size_separator}
            {game.size}
          </span>
        </p>
      ) : null}
      <p className="text-[var(--dama-muted-foreground)]">
        {chrome.label_pieces}
        {chrome.label_value_separator}
        <span className="text-[var(--dama-text)]">
          {isAccount ? chrome.label_white : guestSeats.light}
          {chrome.piece_count_separator}
          {countSidePieces(game.board, 1)}
          {chrome.seat_meta_separator}
          {isAccount ? chrome.label_black : guestSeats.dark}
          {chrome.piece_count_separator}
          {countSidePieces(game.board, 2)}
        </span>
      </p>
    </div>
  ) : null;

  const resultNode =
    phase === "finished" && game && isGameClosedPayload(game) ? (
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">{chrome.game_over_title}</h3>
          {outcomeMessage ? (
            <p className="mt-1 text-xs text-[var(--dama-muted)]">{outcomeMessage}</p>
          ) : null}
        </div>
        <MatchScoreLine
          yourLabel={yourName}
          opponentLabel={opponentName}
          yourCaptures={yourCaptures}
          opponentCaptures={opponentCaptures}
          yourCapturesLabel={chrome.captures_your_label}
          opponentCapturesLabel={chrome.captures_opponent_label}
          vsSeparator={chrome.seat_meta_separator || ""}
        />
        {isAccount && game?.id ? <CupCampaignMatchNote token={token} gameId={game.id} /> : null}
        {!isPvpSession ? (
          <Button
            type="button"
            variant="play"
            className="h-12 w-full"
            isLoading={startGameMutation.isPending}
            pendingLabel={chrome.practice_start_pending}
            onClick={() => {
              resetSessionState();
              void startAi();
            }}
          >
            {chrome.restart_action}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => endLocalSession()}
        >
          {chrome.new_setup_action}
        </Button>
      </div>
    ) : null;

  const confirmAndAds = (
    <>
      <InMatchAdOverlay
        active={phase === "playing"}
        gameStartedAtMs={gameStartedAtMs}
        moveCount={game?.move_count ?? 0}
      />
      <ConfirmDialog
        open={stopConfirmOpen}
        onOpenChange={(open) => {
          if (!abandonGameMutation.isPending) setStopConfirmOpen(open);
        }}
        title={chrome.stop_game_confirm_title}
        description={
          (game?.move_count ?? 0) <= 0
            ? (chrome.stop_game_confirm_unplayed_description || "").trim()
            : chrome.stop_game_confirm_description
        }
        cancelLabel={chrome.stop_game_confirm_cancel}
        confirmLabel={chrome.stop_game_confirm_confirm}
        pendingLabel={chrome.stop_game_pending}
        isPending={abandonGameMutation.isPending}
        destructive
        onConfirm={() => {
          if (isOfficialPause(game)) {
            setStopConfirmOpen(false);
            const msg = (chrome.err_officially_paused || "").trim();
            if (msg) toast.error(msg);
            return;
          }
          const id = game?.id;
          if (!id) {
            endLocalSession();
            return;
          }
          abandonGameMutation.mutate(id, {
            onSuccess: (payload) => {
              // Merge so stop during an in-flight ply does not snap resting pieces.
              setGame((prev) => {
                const merged = pendingLocalMoveRef.current
                  ? mergeBoardStateAfterPlayerMove(prev, payload)
                  : mergeRemoteBoardState(prev, payload);
                gameRef.current = merged;
                if (merged?.id) qc.setQueryData(gameStateQueryKey(merged.id), merged);
                return merged;
              });
              setMatchIntroActive(false);
              setPhase("finished");
              if (!matchResultDismissedRef.current) setMatchResultActive(true);
              // The board is already on screen. Do not wait for the paint latch
              // before the same finished cover PvP uses.
              if (displayBoardReady) {
                boardCoverPaintedRef.current = true;
                setBoardCoverPainted(true);
              }
              setStopConfirmOpen(false);
              clearStoredPlaySession();
              toast.success(chrome.stop_game_success);
              // Stay on the finished board so AI Stop uses the same result cover as PvP.
            },
            onError: (err) => {
              const key = isApiClientError(err) ? err.errorKey || "" : "";
              // Stay on board under official pause (including race where game already shows official).
              if (key === "err_officially_paused" || isOfficialPause(game)) {
                setStopConfirmOpen(false);
                const msg = (chrome.err_officially_paused || "").trim();
                if (msg) toast.error(msg);
                return;
              }
              // Stop failures are resign errors - never reuse toast_load_failed ("Failed to load match").
              const stopFail = (chrome.stop_game_failed || "").trim();
              if (stopFail) toast.error(stopFail);
              endLocalSession();
              setStopConfirmOpen(false);
            },
          });
        }}
      />
    </>
  );

  if (renderEmbedded) {
    return (
      <>
        {confirmAndAds}
        {renderEmbedded({
          phase,
          game,
          busy,
          bootstrapping: practiceBootstrapping || startGameMutation.isPending,
          boardHydrating: showBoardSkeleton,
          boardPlaneReady: boardView === "2d" || boardPlaneReady,
          yourName,
          opponentName,
          yourHoverPlayer,
          opponentHoverPlayer,
          yourAvatarThumbUrl: youPlayerQuery.data?.player?.avatar_thumb_url,
          opponentAvatarThumbUrl:
            game?.mode === "pvp" ? oppPlayerQuery.data?.player?.avatar_thumb_url : undefined,
          yourCountryCode: youPlayerQuery.data?.player?.country_code,
          opponentCountryCode:
            game?.mode === "pvp" ? oppPlayerQuery.data?.player?.country_code : undefined,
          yourRating: youPlayerQuery.data?.player?.rating,
          opponentRating: game?.mode === "pvp" ? oppPlayerQuery.data?.player?.rating : undefined,
          yourTurnHint: yourTurnHint || "",
          oppTurnHint,
          isYourTurn: phase === "playing" && isYourTurn,
          yourClockActive,
          yourCaptures,
          opponentCaptures,
          yourPlayer,
          yourOnline: youPlayerQuery.data?.player?.online,
          yourPlaying:
            youPlayerQuery.data?.player?.playing ??
            (phase === "playing" && Boolean(youSeatId) ? true : undefined),
          opponentOnline: game?.mode === "pvp" ? oppPlayerQuery.data?.player?.online : undefined,
          opponentPlaying:
            game?.mode === "pvp"
              ? (oppPlayerQuery.data?.player?.playing ??
                (phase === "playing" && Boolean(oppSeatId) ? true : undefined))
              : undefined,
          seatClock,
          opponentSeatClock,
          boardNode,
          boardCoverOverlay,
          boardControls: boardViewToggle,
          historyNode,
          metaNode,
          resultNode,
          openStopConfirm: gameOfficiallyPaused ? undefined : () => setStopConfirmOpen(true),
          paused: Boolean(game?.paused),
          pauseLabel: chrome.pause_game_action,
          pausePending: pauseGameMutation.isPending,
          pausePendingLabel: chrome.pause_game_pending,
          onPause:
            playerPauseControlsEnabled && progressionQuery.data?.match_clock?.pause_enabled === true
              ? handlePauseGame
              : undefined,
          resumeLabel: gameOfficiallyPaused ? undefined : chrome.resume_game_action,
          resumePending: resumeGameMutation.isPending,
          resumePendingLabel: chrome.resume_game_pending,
          onResume: gameOfficiallyPaused ? undefined : handleResumeGame,
          // Overlay owns blurb/countdown when MatchPauseOverlay is active (player + official).
          pausedBlurb: pauseOverlayCopy ? undefined : chrome.game_paused_blurb,
          pauseRemainingMs: pauseOverlayCopy ? 0 : Number(game?.pause_remaining_ms) || 0,
          pauseExpiresAtUnixMs: pauseOverlayCopy ? 0 : Number(game?.pause_expires_at_unix_ms) || 0,
          pauseRemainingFmt: pauseOverlayCopy ? undefined : chrome.pause_remaining_fmt,
          officialPauseBannerLines: pauseOverlayCopy ? undefined : officialPauseBannerLines,
          endLocalSession,
          restartAi: () => {
            resetSessionState();
            void startAi();
          },
          stopLabel: gameOfficiallyPaused ? "" : chrome.stop_game_action,
          stopPending: abandonGameMutation.isPending,
          stopPendingLabel: chrome.stop_game_pending,
          practiceBlurb: isPvpSession ? chrome.pvp_blurb : chrome.practice_blurb,
        })}
      </>
    );
  }

  const watchRailTabs = Boolean(
    (phase === "playing" || phase === "finished") && game && railChrome && game.mode === "pvp",
  );
  const watchSheetOpen = Boolean(watchRailTabs && railComposeSheet);

  return (
    <div
      className={cn(
        "grid w-full items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] lg:gap-4",
        fillHeight
          ? playHubFillHeightClass
          : cn(playHubDesktopHeightClass, mobilePlayBoardStandaloneHeightClass),
        mobilePlayBoardColumnClass,
      )}
    >
      {confirmAndAds}

      {/* Match seats: opponent above board, you below; 2D/3D beside top seat (desktop). */}
      <SmartBoardHost
        // Menu / finished / playing - same maximize FAB + pop flow as home idle.
        // Gate on surfaceActive so keep-alive hidden hubs do not portal a second FAB.
        // Skeleton stays budget/full-column (never hug stamp while seats+board shimmer).
        // Never gate active on boardPlaneHydrating - that remount-looped the 3D Canvas.
        active={surfaceActive && !showBoardSkeleton}
        // Rising edge only on match start (surface enter already pops via `active`).
        popSignal={surfaceActive && phase === "playing"}
        className={cn(
          // Always overflow-hidden: FAB is body-portaled; overflow-visible was rubber-banding the header.
          "order-1 flex min-h-0 min-w-0 flex-col overflow-hidden overscroll-none lg:flex-1 lg:justify-center",
          showBoardSkeleton || boardPlaneHydrating
            ? cn(mobilePlayBoardShimmerHeightClass, "lg:h-full lg:min-h-0")
            : mobilePlayBoardMaxHeightClass,
        )}
      >
        <FetchProgressBar active={busy || startGameMutation.isPending} />
        {showBoardSkeleton ? (
          <BoardColumnSkeleton
            showTopTrailing
            bottomClockActive={false}
            boardSize={game?.size ?? boardRulesQuery.data?.size}
          />
        ) : (
          <PlayBoardColumn
            desktopHeader={
              game && phase !== "menu" ? (
                <BoardSeatBar
                  label={opponentName}
                  hint={oppTurnHint}
                  rating={game?.mode === "pvp" ? oppPlayerQuery.data?.player?.rating : undefined}
                  ratingParenOpen={railChrome?.rating_paren_open}
                  ratingParenClose={railChrome?.rating_paren_close}
                  clock={opponentSeatClock}
                  tone="muted"
                  clockActive={opponentClockActive}
                  pieceSide={yourPlayer === 2 ? "light" : "dark"}
                  avatarThumbUrl={
                    game?.mode === "pvp" ? oppPlayerQuery.data?.player?.avatar_thumb_url : undefined
                  }
                  countryCode={
                    game?.mode === "pvp" ? oppPlayerQuery.data?.player?.country_code : undefined
                  }
                  captures={
                    game && (phase === "playing" || phase === "finished")
                      ? opponentCaptures
                      : undefined
                  }
                  online={game?.mode === "pvp" ? oppPlayerQuery.data?.player?.online : undefined}
                  playing={
                    game?.mode === "pvp"
                      ? (oppPlayerQuery.data?.player?.playing ??
                        (phase === "playing" && Boolean(oppSeatId) ? true : undefined))
                      : undefined
                  }
                  trailing={boardViewToggle}
                  hoverPlayer={opponentHoverPlayer}
                  railChrome={railChrome}
                  signedIn={isAccount}
                />
              ) : null
            }
            desktopFooter={
              game && phase !== "menu" ? (
                <BoardSeatBar
                  label={yourName}
                  hint={yourTurnHint || undefined}
                  rating={youPlayerQuery.data?.player?.rating}
                  ratingParenOpen={railChrome?.rating_paren_open}
                  ratingParenClose={railChrome?.rating_paren_close}
                  clock={seatClock}
                  tone="muted"
                  clockActive={yourClockActive}
                  pieceSide={yourPlayer === 2 ? "dark" : "light"}
                  avatarThumbUrl={youPlayerQuery.data?.player?.avatar_thumb_url}
                  countryCode={youPlayerQuery.data?.player?.country_code}
                  captures={
                    game && (phase === "playing" || phase === "finished") ? yourCaptures : undefined
                  }
                  online={youPlayerQuery.data?.player?.online}
                  playing={
                    youPlayerQuery.data?.player?.playing ??
                    (phase === "playing" && Boolean(youSeatId) ? true : undefined)
                  }
                  hoverPlayer={yourHoverPlayer}
                  railChrome={railChrome}
                  signedIn={isAccount}
                />
              ) : null
            }
            board={boardNode}
            coverOverlay={boardCoverOverlay}
          />
        )}
      </SmartBoardHost>

      {/* Header and Moves/Chat/Info stay put; only the body under the tabs scrolls. */}
      <PlayRailAside nestedBodyScroll={watchRailTabs}>
        {watchSheetOpen ? null : (
          <div
            className={cn(playRailStickyMainClass, "px-4 py-3.5 sm:px-5")}
            data-dama-rail-main=""
          >
            <h2 className="text-sm font-semibold text-[var(--dama-text)]">
              {(chrome.setup_title || "").trim()}
            </h2>
          </div>
        )}
        {(phase === "playing" || phase === "finished") &&
        game &&
        railChrome &&
        game.mode === "pvp" ? (
          <>
            {watchSheetOpen ? null : (
              <div className="shrink-0 space-y-3 border-b border-[var(--dama-border)]/60 p-4 pb-3 sm:px-5">
                <p className="text-sm text-[var(--dama-muted-foreground)]">{chrome.pvp_blurb}</p>
                {phase === "finished" && isGameClosedPayload(game) ? (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold">{chrome.game_over_title}</h3>
                      {outcomeMessage ? (
                        <p className="mt-1 text-xs text-[var(--dama-muted)]">{outcomeMessage}</p>
                      ) : null}
                    </div>
                    <MatchScoreLine
                      yourLabel={yourName}
                      opponentLabel={opponentName}
                      yourCaptures={yourCaptures}
                      opponentCaptures={opponentCaptures}
                      yourCapturesLabel={chrome.captures_your_label}
                      opponentCapturesLabel={chrome.captures_opponent_label}
                      vsSeparator={chrome.seat_meta_separator || ""}
                    />
                    <OfficialPauseActivityStrip
                      token={token}
                      gameId={game.id}
                      chrome={officialPauseChrome}
                      enabled
                      refreshKey={pauseActivityRefreshKey}
                    />
                    {isAccount && game.id ? (
                      <CupCampaignMatchNote token={token} gameId={game.id} />
                    ) : null}
                  </div>
                ) : null}
                {phase === "playing" && game ? (
                  <div className="space-y-2">
                    {resumeBanner ? (
                      <div className="flex items-start justify-between gap-2 rounded-md border border-[var(--dama-border)] bg-[var(--dama-card)] px-2 py-1.5">
                        <p
                          className="text-sm font-medium text-[var(--dama-brand)]"
                          aria-live="polite"
                        >
                          {resumeBanner}
                        </p>
                        {(officialPauseChrome?.confirm_cancel || "").trim() ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setResumeBanner("")}
                          >
                            {(officialPauseChrome?.confirm_cancel || "").trim()}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {/* Overlay owns official copy when MatchPauseOverlay is active. */}
                    <OfficialPauseBanner lines={pauseOverlayCopy ? [] : officialPauseBannerLines} />
                    <OfficialPauseActivityStrip
                      token={token}
                      gameId={game.id}
                      chrome={officialPauseChrome}
                      enabled={Boolean(
                        game.paused || Boolean(resumeBanner) || isGameClosedPayload(game),
                      )}
                      refreshKey={pauseActivityRefreshKey}
                    />
                    <PlayPauseStopActions
                      paused={Boolean(game.paused)}
                      pauseLabel={chrome.pause_game_action}
                      pausePending={pauseGameMutation.isPending}
                      pausePendingLabel={chrome.pause_game_pending}
                      onPause={
                        playerPauseControlsEnabled &&
                        progressionQuery.data?.match_clock?.pause_enabled === true
                          ? handlePauseGame
                          : undefined
                      }
                      resumeLabel={gameOfficiallyPaused ? undefined : chrome.resume_game_action}
                      resumePending={resumeGameMutation.isPending}
                      resumePendingLabel={chrome.resume_game_pending}
                      onResume={gameOfficiallyPaused ? undefined : handleResumeGame}
                      stopLabel={gameOfficiallyPaused ? undefined : chrome.stop_game_action}
                      stopPending={abandonGameMutation.isPending}
                      stopPendingLabel={chrome.stop_game_pending}
                      onStop={gameOfficiallyPaused ? undefined : () => setStopConfirmOpen(true)}
                      pausedBlurb={pauseOverlayCopy ? undefined : chrome.game_paused_blurb}
                      pauseRemainingMs={pauseOverlayCopy ? 0 : Number(game.pause_remaining_ms) || 0}
                      pauseExpiresAtUnixMs={
                        pauseOverlayCopy ? 0 : Number(game.pause_expires_at_unix_ms) || 0
                      }
                      pauseRemainingFmt={pauseOverlayCopy ? undefined : chrome.pause_remaining_fmt}
                    />
                  </div>
                ) : null}
              </div>
            )}
            <div className={cn(playRailStickySubClass, "grid grid-cols-3")} role="tablist">
              {(
                [
                  { id: "moves" as const, label: railChrome.watch_tab_moves },
                  { id: "chat" as const, label: railChrome.watch_tab_chat },
                  { id: "info" as const, label: railChrome.watch_tab_info },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={watchTab === t.id}
                  className={cn(
                    "px-2 py-2.5 text-xs font-semibold",
                    watchTab === t.id
                      ? "border-b-2 border-[var(--dama-text)] text-[var(--dama-text)]"
                      : "border-b-2 border-transparent text-[var(--dama-muted)] hover:text-[var(--dama-text)]",
                  )}
                  onClick={() => {
                    setWatchTab(t.id);
                    requestRailCompose();
                  }}
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    {t.label}
                    {t.id === "chat" && chatUnread > 0 && railChrome ? (
                      <span
                        className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--dama-brand)] px-1 text-[10px] font-semibold tabular-nums text-white"
                        aria-hidden
                      >
                        {formatDmUnreadBadge(
                          chatUnread,
                          railChrome.dm_unread_badge_max,
                          railChrome.dm_unread_badge_overflow_fmt,
                        )}
                      </span>
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
            <PlayRailScrollPort
              fill={watchRailTabs}
              chat={watchTab === "chat" ? "contain" : "auto"}
            >
              {watchTab === "moves" ? (
                <div className={cn(playRailInnerListScrollClass, "px-4 pt-2 sm:px-5")}>
                  {historyNode}
                </div>
              ) : null}
              {watchTab === "chat" ? (
                <GameChatPanel
                  chrome={railChrome}
                  gameId={game.id}
                  signedIn={isAccount}
                  observing={{
                    p1Name: yourPlayer === 1 ? yourNameRaw : opponentNameRaw,
                    p1Rating:
                      yourPlayer === 1
                        ? youPlayerQuery.data?.player?.rating
                        : oppPlayerQuery.data?.player?.rating,
                    p1Country:
                      yourPlayer === 1
                        ? youPlayerQuery.data?.player?.country_code
                        : oppPlayerQuery.data?.player?.country_code,
                    p2Name: yourPlayer === 2 ? yourNameRaw : opponentNameRaw,
                    p2Rating:
                      yourPlayer === 2
                        ? youPlayerQuery.data?.player?.rating
                        : oppPlayerQuery.data?.player?.rating,
                    p2Country:
                      yourPlayer === 2
                        ? youPlayerQuery.data?.player?.country_code
                        : oppPlayerQuery.data?.player?.country_code,
                    timeLabel: (() => {
                      const sec =
                        typeof game.time_control_seconds === "number" &&
                        game.time_control_seconds > 0
                          ? game.time_control_seconds
                          : 0;
                      if (!sec) return undefined;
                      const presets = progressionQuery.data?.match_clock?.presets;
                      if (!Array.isArray(presets)) return undefined;
                      const hit = presets.find(
                        (p) =>
                          typeof p?.seconds === "number" &&
                          p.seconds === sec &&
                          typeof p?.label === "string" &&
                          p.label.trim().length > 0,
                      );
                      return hit?.label?.trim() || undefined;
                    })(),
                  }}
                />
              ) : null}
              {watchTab === "info" ? (
                <div className={cn(playRailInnerListScrollClass, "space-y-2 p-4 text-sm")}>
                  {metaNode}
                </div>
              ) : null}
            </PlayRailScrollPort>
          </>
        ) : (
          <PlayRailScrollPort fill={watchRailTabs}>
            <div
              className={cn(
                "flex flex-col",
                !(phase === "playing" && historyNode) && "gap-3 p-4 pb-6 sm:p-5",
              )}
            >
              <div
                className={cn(
                  "space-y-3",
                  phase === "playing" &&
                    historyNode &&
                    "shrink-0 border-b border-[var(--dama-border)]/60 p-4 pb-3 sm:px-5",
                )}
              >
                {isPvpSession ? (
                  <p className="text-sm text-[var(--dama-muted-foreground)]">{chrome.pvp_blurb}</p>
                ) : (
                  <p className="text-sm text-[var(--dama-muted-foreground)]">
                    {chrome.practice_blurb}
                  </p>
                )}

                {phase === "finished" && game && isGameClosedPayload(game) ? (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold">{chrome.game_over_title}</h3>
                      {outcomeMessage ? (
                        <p className="mt-1 text-xs text-[var(--dama-muted)]">{outcomeMessage}</p>
                      ) : null}
                    </div>
                    <MatchScoreLine
                      yourLabel={yourName}
                      opponentLabel={opponentName}
                      yourCaptures={yourCaptures}
                      opponentCaptures={opponentCaptures}
                      yourCapturesLabel={chrome.captures_your_label}
                      opponentCapturesLabel={chrome.captures_opponent_label}
                      vsSeparator={chrome.seat_meta_separator || ""}
                    />
                    <OfficialPauseActivityStrip
                      token={token}
                      gameId={game.id}
                      chrome={officialPauseChrome}
                      enabled
                      refreshKey={pauseActivityRefreshKey}
                    />
                    {isAccount && game.id ? (
                      <CupCampaignMatchNote token={token} gameId={game.id} />
                    ) : null}
                    {!isPvpSession ? (
                      <Button
                        type="button"
                        variant="play"
                        className="h-12 w-full"
                        isLoading={startGameMutation.isPending}
                        pendingLabel={chrome.practice_start_pending}
                        onClick={() => {
                          resetSessionState();
                          void startAi();
                        }}
                      >
                        {chrome.restart_action}
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {!isPvpSession && phase !== "playing" && phase !== "finished" ? (
                  flagsQuery.isLoading ||
                  practiceBootstrapping ||
                  startGameMutation.isPending ||
                  (Boolean(flagsQuery.data?.otp_required) && token && !otpSessionOk) ? (
                    <FormCardSkeleton />
                  ) : vsAiEnabled ? (
                    <>
                      <Field id="play-ai-depth" label={chrome.ai_depth_label}>
                        <Select
                          value={depth != null ? String(depth) : undefined}
                          onValueChange={(v) => {
                            const next = Number(v);
                            setDepth(Number.isFinite(next) ? next : null);
                          }}
                          disabled={!aiDepths.length}
                        >
                          <SelectTrigger id="play-ai-depth" className="mt-1 h-11">
                            <SelectValue placeholder={chrome.depths_waiting} />
                          </SelectTrigger>
                          <SelectContent>
                            {aiDepths.map((d) => (
                              <SelectItem key={d} value={String(d)}>
                                {chrome.depth_option_prefix} {d}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      {(() => {
                        const timeLabel = (railChrome?.label_time || "").trim();
                        if (timeControlPresets.length > 0 && timeLabel) {
                          return (
                            <Field id="play-ai-time" label={timeLabel}>
                              <div className="relative mt-1">
                                <Timer
                                  className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--dama-online)]"
                                  aria-hidden
                                />
                                <Select
                                  value={clockSeconds > 0 ? String(clockSeconds) : undefined}
                                  onValueChange={(v) => setClockSeconds(Number(v))}
                                >
                                  <SelectTrigger
                                    id="play-ai-time"
                                    className="h-11 pl-9"
                                    aria-label={timeLabel}
                                  >
                                    <SelectValue placeholder={timeLabel} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {timeControlPresets.map((p) => (
                                      <SelectItem key={p.seconds} value={String(p.seconds)}>
                                        {p.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </Field>
                          );
                        }
                        if (progressionQuery.isLoading || progressionQuery.isFetching) {
                          return (
                            <div className="space-y-1.5" aria-busy="true">
                              <ShimmerBlock className="h-3 w-16" />
                              <ShimmerBlock className="h-11 w-full rounded-md" />
                            </div>
                          );
                        }
                        return (
                          <p className="text-sm text-[var(--dama-muted)]">
                            {(railChrome?.toast_time_control_unavailable || "").trim()}
                          </p>
                        );
                      })()}
                      {railChrome ? (
                        <PlayBoardSizeField
                          id="play-ai-board-size"
                          chrome={railChrome}
                          rules={boardRulesQuery.data}
                          loading={boardRulesQuery.isLoading}
                          value={boardSize}
                          onChange={setBoardSize}
                        />
                      ) : null}
                      <Button
                        className="h-12 w-full text-base"
                        variant="play"
                        disabled={
                          busy ||
                          depth == null ||
                          !aiDepths.length ||
                          !(clockSeconds > 0) ||
                          boardSize == null ||
                          !boardSizeOptions.includes(boardSize)
                        }
                        isLoading={startGameMutation.isPending}
                        pendingLabel={chrome.practice_start_pending}
                        onClick={() => void startAi()}
                      >
                        {chrome.play_computer_action}
                      </Button>
                    </>
                  ) : (
                    <p className="border border-[var(--dama-border)] p-3 text-sm text-[var(--dama-muted)]">
                      {chrome.practice_unavailable}
                    </p>
                  )
                ) : null}

                {phase === "playing" && game ? (
                  <div className="space-y-2">
                    {resumeBanner ? (
                      <div className="flex items-start justify-between gap-2 rounded-md border border-[var(--dama-border)] bg-[var(--dama-card)] px-2 py-1.5">
                        <p
                          className="text-sm font-medium text-[var(--dama-brand)]"
                          aria-live="polite"
                        >
                          {resumeBanner}
                        </p>
                        {(officialPauseChrome?.confirm_cancel || "").trim() ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setResumeBanner("")}
                          >
                            {(officialPauseChrome?.confirm_cancel || "").trim()}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    <OfficialPauseBanner lines={pauseOverlayCopy ? [] : officialPauseBannerLines} />
                    <OfficialPauseActivityStrip
                      token={token}
                      gameId={game.id}
                      chrome={officialPauseChrome}
                      enabled={Boolean(
                        game.paused || Boolean(resumeBanner) || isGameClosedPayload(game),
                      )}
                      refreshKey={pauseActivityRefreshKey}
                    />
                    <PlayPauseStopActions
                      paused={Boolean(game.paused)}
                      pauseLabel={chrome.pause_game_action}
                      pausePending={pauseGameMutation.isPending}
                      pausePendingLabel={chrome.pause_game_pending}
                      onPause={
                        playerPauseControlsEnabled &&
                        progressionQuery.data?.match_clock?.pause_enabled === true
                          ? handlePauseGame
                          : undefined
                      }
                      resumeLabel={gameOfficiallyPaused ? undefined : chrome.resume_game_action}
                      resumePending={resumeGameMutation.isPending}
                      resumePendingLabel={chrome.resume_game_pending}
                      onResume={gameOfficiallyPaused ? undefined : handleResumeGame}
                      stopLabel={gameOfficiallyPaused ? undefined : chrome.stop_game_action}
                      stopPending={abandonGameMutation.isPending}
                      stopPendingLabel={chrome.stop_game_pending}
                      onStop={gameOfficiallyPaused ? undefined : () => setStopConfirmOpen(true)}
                      pausedBlurb={pauseOverlayCopy ? undefined : chrome.game_paused_blurb}
                      pauseRemainingMs={pauseOverlayCopy ? 0 : Number(game.pause_remaining_ms) || 0}
                      pauseExpiresAtUnixMs={
                        pauseOverlayCopy ? 0 : Number(game.pause_expires_at_unix_ms) || 0
                      }
                      pauseRemainingFmt={pauseOverlayCopy ? undefined : chrome.pause_remaining_fmt}
                    />
                  </div>
                ) : null}
              </div>

              {historyNode ? (
                <div
                  className={cn(
                    "flex min-w-0 flex-col",
                    phase === "playing" && cn(playRailInnerListScrollClass, "px-4 pt-2 sm:px-5"),
                  )}
                >
                  {historyNode}
                </div>
              ) : null}

              {game ? (
                <div
                  className={cn(
                    "shrink-0 space-y-2 text-sm",
                    phase === "playing" && historyNode
                      ? "border-t border-[var(--dama-border)]/60 p-4 pb-6 sm:px-5"
                      : "border-t border-[var(--dama-border)] pt-4",
                  )}
                >
                  {modeDisplay ? (
                    <p className="text-[var(--dama-muted-foreground)]">
                      {chrome.label_mode}
                      {chrome.label_value_separator}
                      <span className="text-[var(--dama-text)]">{modeDisplay}</span>
                    </p>
                  ) : null}
                  <p className="text-[var(--dama-muted-foreground)]">
                    {chrome.label_game}
                    {chrome.label_value_separator}
                    <span className="text-[var(--dama-text)]">
                      {formatGameIdDisplay(
                        game.id,
                        chrome.id_truncate_chars,
                        chrome.id_truncate_suffix,
                      )}
                    </span>
                  </p>
                  <p className="text-[var(--dama-muted-foreground)]">
                    {chrome.label_moves}
                    {chrome.label_value_separator}
                    <span className="text-[var(--dama-text)]">{game.move_count}</span>
                  </p>
                  <p className="text-[var(--dama-muted-foreground)]">
                    {chrome.label_halfmove}
                    {chrome.label_value_separator}
                    <span className="text-[var(--dama-text)]">{game.halfmove_clock}</span>
                  </p>
                  {boardRulesQuery.data ? (
                    <p className="text-[var(--dama-muted-foreground)]">
                      {chrome.label_rules}
                      {chrome.label_value_separator}
                      <span className="text-[var(--dama-text)]">
                        {boardRulesQuery.data.variant}
                        {chrome.seat_meta_separator}
                        {game.size}
                        {chrome.board_size_separator}
                        {game.size}
                      </span>
                    </p>
                  ) : null}
                  <p className="text-[var(--dama-muted-foreground)]">
                    {chrome.label_pieces}
                    {chrome.label_value_separator}
                    <span className="text-[var(--dama-text)]">
                      {isAccount ? chrome.label_white : guestSeats.light}
                      {chrome.piece_count_separator}
                      {countSidePieces(game.board, 1)}
                      {chrome.seat_meta_separator}
                      {isAccount ? chrome.label_black : guestSeats.dark}
                      {chrome.piece_count_separator}
                      {countSidePieces(game.board, 2)}
                    </span>
                  </p>
                  {!isPvpSession && phase !== "playing" ? (
                    <Button
                      className="mt-3 w-full"
                      variant="outline"
                      onClick={() => endLocalSession()}
                    >
                      {chrome.new_setup_action}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </PlayRailScrollPort>
        )}
      </PlayRailAside>
    </div>
  );
}
