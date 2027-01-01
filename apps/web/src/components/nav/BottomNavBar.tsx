"use client";

import { Button } from "@/components/ui/button";
import { ShimmerBlock } from "@/components/ui/shimmer-skeletons";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { useDetectBrowserCountryQuery } from "@/hooks/query/useDetectBrowserCountryQuery";
import { usePaymentRouteQuery } from "@/hooks/query/usePaymentRouteQuery";
import { usePlayChromeQuery } from "@/hooks/query/usePlayChromeQuery";
import { useClientMounted } from "@/hooks/useClientMounted";
import { usePublishHeightCssVar } from "@/hooks/usePublishHeightCssVar";
import { hostCampaignNavHref } from "@/lib/cup-campaign-href";
import { softHostingBrandName } from "@/lib/hosting-organizer-chrome-soft";
import { filterManualTransferNavLinks } from "@/lib/manual-transfer-nav";
import {
  PLAY_SESSION_EVENT,
  buildPlayResumeHref,
  isPlayerPlaySurface,
  readStoredPlaySession,
} from "@/lib/play-session-storage";
import {
  isPlayerNavActive,
  pickBottomNavLinks,
  pickHostingNavLinks,
  resolvePlayerNavHref,
} from "@/lib/player-nav";
import { DAMA_BOTTOM_NAV_HEIGHT_VAR, DAMA_BOTTOM_PAD_EXTRA_VAR } from "@/lib/player-shell-ui";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import { useShellChromeStore } from "@/store/shell-chrome";
import {
  type ClientNavLink,
  isAdsBottomNavReady,
  isEventsBottomNavReady,
  isPlayerBottomNavReady,
} from "@/types/platform";
import { isPlayChromeReady } from "@/types/play-chrome";
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Eye,
  Home,
  LayoutDashboard,
  LayoutList,
  type LucideIcon,
  Medal,
  Megaphone,
  Menu,
  Play,
  PlusCircle,
  QrCode,
  Receipt,
  Share2,
  Ticket,
  Trophy,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

type BottomNavSurface = "player" | "ads" | "events";

type BottomNavBarProps = {
  surface: BottomNavSurface;
};

const ROUTE_ICONS: Record<string, LucideIcon> = {
  home: Home,
  dashboard: Home,
  play: Play,
  matchmaking: Users,
  match: Users,
  tournaments: Trophy,
  tournaments_mine: LayoutList,
  host_tournament: PlusCircle,
  leaderboard: Medal,
  spectate: Eye,
  wallet: Wallet,
  profile: User,
  receipts: Receipt,
  transactions: ArrowLeftRight,
  ads_dashboard: LayoutDashboard,
  ads_campaigns: Megaphone,
  ads_analytics: BarChart3,
  ads_wallet: Wallet,
  ads_receipts: Receipt,
  ads_transactions: ArrowLeftRight,
  ads_transfer: Building2,
  events_dashboard: LayoutDashboard,
  events_list: Trophy,
  events_events: Trophy,
  events_campaigns: Ticket,
  events_campaigns_overview: Ticket,
  events_campaigns_setup: Ticket,
  events_campaigns_social: Share2,
  events_campaigns_offers: Ticket,
  events_campaigns_passes: QrCode,
  events_campaigns_report: BarChart3,
  events_campaigns_list: Ticket,
  events_redeem: QrCode,
  events_analytics: BarChart3,
  events_join: Ticket,
  events_wallet: Wallet,
  events_receipts: Receipt,
  events_transactions: ArrowLeftRight,
  events_transfer: Building2,
  transfer: Building2,
  events: Trophy,
};

function iconForRouteKey(routeKey: string): LucideIcon {
  return ROUTE_ICONS[routeKey] ?? Home;
}

/**
 * Mobile bottom nav: collapsed brand FAB (play-button styling) by default.
 * Tap expands menu chips left → right; tap again / outside collapses.
 */
export function BottomNavBar({ surface }: BottomNavBarProps) {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const view = searchParams.get("view");
  const mode = searchParams.get("mode");
  const gameId = searchParams.get("gameId") || searchParams.get("game_id");
  const shellRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const token = useAuthStore((s) => s.token);
  const navQuery = useClientNavFullQuery(true);
  const geoQuery = useDetectBrowserCountryQuery(Boolean(token));
  const country = geoQuery.data ?? "";
  const routeQuery = usePaymentRouteQuery(Boolean(country));
  const isManual = routeQuery.data?.provider === "manual_transfer";
  const playChromeQuery = usePlayChromeQuery(true);
  const playChrome = isPlayChromeReady(playChromeQuery.data) ? playChromeQuery.data : undefined;
  const nav = navQuery.data;
  const ready =
    surface === "ads"
      ? isAdsBottomNavReady(nav)
      : surface === "events"
        ? isEventsBottomNavReady(nav)
        : isPlayerBottomNavReady(nav);
  const links: ClientNavLink[] = useMemo(() => {
    if (!ready) return [];
    const raw =
      surface === "player" && nav
        ? pickBottomNavLinks(nav)
        : surface === "events"
          ? pickHostingNavLinks(
              nav?.bottom_nav?.events ?? [],
              softHostingBrandName(nav?.events_brand_name),
            )
          : (nav?.bottom_nav?.ads ?? []);
    const filtered = filterManualTransferNavLinks(raw, isManual);
    if (surface !== "events") return filtered;
    const nestedRedeem = filtered.some((item) =>
      (item.children ?? []).some((child) => (child.route_key || "").trim() === "events_redeem"),
    );
    const visible = nestedRedeem
      ? filtered.filter((item) => (item.route_key || "").trim() !== "events_redeem")
      : filtered;
    return visible.flatMap((item) => {
      const children = (item.children ?? []).filter(
        (child) => (child.href || "").trim() && (child.title || "").trim(),
      );
      return children.length > 0 ? children : [item];
    });
  }, [ready, surface, nav, isManual]);
  const [storedGameId, setStoredGameId] = useState<string | null>(null);
  const [storedMode, setStoredMode] = useState<string | null>(null);
  const [storedPhase, setStoredPhase] = useState<"playing" | "finished" | null>(null);
  const [storedPaused, setStoredPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const mounted = useClientMounted();
  const immersiveChat = useShellChromeStore((s) => s.immersiveChat);
  const railComposeSheet = useShellChromeStore((s) => s.railComposeSheet);
  // Compose sheet covers the nav - do not unmount/zero --dama-bottom-nav-height
  // on open (that post-paint layout jump dropped first-tap keyboard focus).
  const hideBottomNav = immersiveChat;
  usePublishHeightCssVar(navRef, DAMA_BOTTOM_NAV_HEIGHT_VAR, !hideBottomNav);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (hideBottomNav) {
      root.style.setProperty(DAMA_BOTTOM_NAV_HEIGHT_VAR, "0px");
      root.style.setProperty(DAMA_BOTTOM_PAD_EXTRA_VAR, "0px");
      return () => {
        root.style.removeProperty(DAMA_BOTTOM_NAV_HEIGHT_VAR);
        root.style.removeProperty(DAMA_BOTTOM_PAD_EXTRA_VAR);
      };
    }
    return undefined;
  }, [hideBottomNav]);

  useEffect(() => {
    void pathname;
    const tick = () => {
      const s = readStoredPlaySession();
      setStoredGameId(s?.gameId ?? null);
      setStoredMode(s?.mode ?? null);
      setStoredPhase(s?.phase ?? null);
      setStoredPaused(Boolean(s?.phase === "playing" && s.paused));
    };
    tick();
    window.addEventListener(PLAY_SESSION_EVENT, tick);
    window.addEventListener("focus", tick);
    window.addEventListener("storage", tick);
    const id = window.setInterval(tick, 2000);
    return () => {
      window.removeEventListener(PLAY_SESSION_EVENT, tick);
      window.removeEventListener("focus", tick);
      window.removeEventListener("storage", tick);
      window.clearInterval(id);
    };
  }, [pathname]);

  // Collapse on route / query change (home stays `/` when view flips).
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional collapse on nav change
  useEffect(() => {
    setExpanded(false);
  }, [pathname, searchParams]);

  // Click / tap outside collapses the tray.
  useEffect(() => {
    if (!expanded) return;
    const onPointer = (event: PointerEvent) => {
      const root = shellRef.current;
      if (!root) return;
      if (event.target instanceof Node && root.contains(event.target)) return;
      setExpanded(false);
    };
    document.addEventListener("pointerdown", onPointer, true);
    return () => document.removeEventListener("pointerdown", onPointer, true);
  }, [expanded]);

  const onPlayPage = isPlayerPlaySurface(pathname, searchParams);
  const playNavState =
    onPlayPage && storedPhase === "playing"
      ? ("playing" as const)
      : storedGameId && storedPhase === "playing"
        ? ("continue" as const)
        : ("play" as const);

  if (hideBottomNav) {
    return null;
  }

  const showSkeleton =
    !mounted || navQuery.isPending || navQuery.isError || !ready || links.length === 0;

  const node = (
    <div
      ref={shellRef}
      className={
        railComposeSheet
          ? "pointer-events-none invisible fixed inset-x-0 bottom-0 z-40 md:hidden"
          : "pointer-events-none fixed inset-x-0 bottom-0 z-40 md:hidden"
      }
      aria-hidden={railComposeSheet || undefined}
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <nav
        ref={navRef as RefObject<HTMLElement | null>}
        className="pointer-events-auto flex w-full items-end gap-2 px-3 pb-1 pt-1"
        aria-label="Primary"
      >
        <Button
          type="button"
          variant="play"
          size="icon"
          className="h-12 w-12 shrink-0 rounded-full shadow-lg"
          aria-label={expanded ? "Close menu" : "Open menu"}
          aria-expanded={expanded}
          aria-controls="dama-bottom-nav-tray"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? (
            <X className="h-5 w-5" aria-hidden />
          ) : (
            <Menu className="h-5 w-5" aria-hidden />
          )}
        </Button>

        <div
          id="dama-bottom-nav-tray"
          className={cn(
            // Max-width only - opacity fade flashed page content through a hollow tray.
            "min-w-0 overflow-hidden transition-[max-width] duration-300 ease-out",
            expanded ? "max-w-[calc(100vw-4.5rem)]" : "max-w-0",
          )}
          aria-hidden={!expanded}
        >
          <div
            className={cn(
              // Solid card fill (no /80 + backdrop) so open never reads as see-through.
              "flex min-h-12 items-stretch gap-0.5 rounded-full border border-[var(--dama-border)] px-1.5 py-1 shadow-[0_8px_28px_rgba(0,0,0,0.12)]",
              "overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            )}
            style={{ backgroundColor: "var(--dama-card, #ffffff)", opacity: 1 }}
          >
            {showSkeleton
              ? (["bn-sk-0", "bn-sk-1", "bn-sk-2", "bn-sk-3"] as const).map((id) => (
                  <div
                    key={id}
                    className="flex w-auto shrink-0 flex-col items-center justify-center gap-1 px-2.5 py-1"
                  >
                    <ShimmerBlock className="h-5 w-5 rounded-md" />
                    <ShimmerBlock className="h-2 w-8 rounded" />
                  </div>
                ))
              : links.map((item) => {
                  const baseHref = resolvePlayerNavHref(item);
                  if (!baseHref) return null;
                  const Icon = iconForRouteKey(item.route_key);
                  const isPlayResume = item.route_key === "play" || item.route_key === "home";
                  const href =
                    isPlayResume && storedGameId && playNavState !== "play"
                      ? buildPlayResumeHref(storedGameId, storedMode || undefined)
                      : surface === "events"
                        ? hostCampaignNavHref(baseHref, searchParams.toString())
                        : baseHref;
                  const active = isPlayerNavActive(pathname, baseHref, view, {
                    mode,
                    gameId,
                    mine: searchParams.get("mine"),
                    create: searchParams.get("create"),
                  });
                  const playingLabel = (playChrome?.nav_playing_label || "").trim();
                  const continueLabel = (playChrome?.nav_continue_label || "").trim();
                  const pausedLabel = (playChrome?.nav_paused_label || "").trim();
                  const label =
                    isPlayResume && storedPaused && pausedLabel
                      ? pausedLabel
                      : isPlayResume && playNavState === "playing" && playingLabel
                        ? playingLabel
                        : isPlayResume && playNavState === "continue" && continueLabel
                          ? continueLabel
                          : item.title;
                  const showPulse = isPlayResume && playNavState === "continue" && !onPlayPage;
                  const emphasized = active || (isPlayResume && playNavState === "playing");
                  return (
                    <Link
                      key={`${item.route_key}-${item.href}`}
                      href={href}
                      onClick={() => setExpanded(false)}
                      className={cn(
                        "relative flex w-auto shrink-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium leading-tight tracking-wide transition-colors sm:text-[11px]",
                        emphasized
                          ? "bg-[var(--dama-brand)]/15 text-[var(--dama-text)]"
                          : "text-[var(--dama-muted)] hover:text-[var(--dama-text)]",
                      )}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="relative">
                        <Icon
                          className="h-5 w-5 shrink-0"
                          strokeWidth={emphasized ? 2.25 : 1.75}
                          aria-hidden
                        />
                        {showPulse ? (
                          <span
                            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--dama-text)] ring-2 ring-[var(--dama-card)]"
                            aria-hidden
                          />
                        ) : null}
                      </span>
                      <span className="px-0.5">{label}</span>
                    </Link>
                  );
                })}
          </div>
        </div>
      </nav>
    </div>
  );

  if (!mounted || typeof document === "undefined") {
    return node;
  }
  return createPortal(node, document.body);
}
