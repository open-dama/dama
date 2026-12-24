"use client";

import { PlayerUserMenu } from "@/components/auth/PlayerUserMenu";
import { PlayerMobileMenu } from "@/components/nav/PlayerMobileMenu";
import { SurfaceHomeLink } from "@/components/nav/SurfaceHomeLink";
import { ArenaWinRewardToast } from "@/components/notifications/ArenaWinRewardToast";
import { CompetitionPointsToast } from "@/components/notifications/CompetitionPointsToast";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { usePublishHeightCssVar } from "@/hooks/usePublishHeightCssVar";
import {
  DAMA_MOBILE_HEADER_HEIGHT_VAR,
  playerHeaderInnerClass,
  playerStickyHeaderClass,
} from "@/lib/player-shell-ui";
import { cn } from "@/lib/utils";
import { useMaxLg } from "@/hooks/useMaxLg";
import { useAuthHydrated, useAuthStore } from "@/store/auth";
import { useShellChromeStore } from "@/store/shell-chrome";
import { useRef } from "react";

/** Sticky player header: hamburger (mobile) + brand + theme + identity menu. */
export function PlayerShellHeader() {
  const headerRef = useRef<HTMLElement>(null);
  usePublishHeightCssVar(headerRef, DAMA_MOBILE_HEADER_HEIGHT_VAR, true);
  const hydrated = useAuthHydrated();
  const token = useAuthStore((s) => s.token);
  const railComposeSheet = useShellChromeStore((s) => s.railComposeSheet);
  const maxLg = useMaxLg();
  const hideForCompose = Boolean(railComposeSheet && maxLg);

  return (
    <header
      ref={headerRef}
      className={cn(
        playerStickyHeaderClass,
        "shrink-0 overscroll-none",
        railComposeSheet && "max-lg:!hidden",
      )}
      data-dama-shell-header=""
      data-skip-hide-on-scroll=""
      aria-hidden={hideForCompose || undefined}
    >
      <div className={playerHeaderInnerClass}>
        <div className="flex min-w-0 items-center gap-2 md:hidden">
          <PlayerMobileMenu />
          <SurfaceHomeLink surface="player" className="font-display text-lg font-bold" />
        </div>
        <div className="ml-auto flex items-center gap-3">
          {hydrated && token ? (
            <>
              <CompetitionPointsToast accessToken={token} />
              <ArenaWinRewardToast accessToken={token} />
              <NotificationBell accessToken={token} />
            </>
          ) : null}
          <ThemeToggle />
          <PlayerUserMenu />
        </div>
      </div>
      <div
        data-board-match-header=""
        className="hidden w-full max-w-none items-center justify-center gap-2 border-t border-[var(--dama-border)]/40 px-3 py-1.5 data-[active]:flex sm:gap-3 sm:px-6 lg:px-8"
      />
    </header>
  );
}
