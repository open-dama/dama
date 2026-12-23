"use client";

import { useMaxLg } from "@/hooks/useMaxLg";
import {
  playRailAsideScrollClass,
  playRailChatContainScrollClass,
  playRailChatMessageScrollClass,
  playRailNestedBodyScrollClass,
} from "@/lib/player-shell-ui";
import { cn } from "@/lib/utils";
import { useShellChromeStore } from "@/store/shell-chrome";
import { type ReactNode, forwardRef } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  /**
   * `messages` - this node scrolls the thread (composer must be a sibling outside).
   * `contain` - flex fill only; child (e.g. GameChatPanel) owns the message scroller.
   * `auto` - default list/rail body behavior.
   */
  chat?: "auto" | "messages" | "contain";
  /**
   * Live / spectate watch panels: this port scrolls on every breakpoint.
   * Header and Moves/Chat/Info tabs stay frozen above it.
   */
  fill?: boolean;
};

/**
 * Panel body region.
 * lg+: overflow-y scrollport under frozen rail chrome (`[data-dama-rail-scroll]`).
 * max-lg: content wrapper only - PlayRailAside is always the scrollport (lists + chat/DM).
 * `fill`: live / spectate watch body. Phone/tablet closed rail scrolls as one column;
 * the compose sheet and desktop freeze header/tabs and scroll this port.
 * Chat: pass `chat="messages"` or `chat="contain"` for nested message scrolling.
 */
export const PlayRailScrollPort = forwardRef<HTMLDivElement, Props>(function PlayRailScrollPort(
  { children, className, chat = "auto", fill = false },
  ref,
) {
  const maxLg = useMaxLg();
  const railComposeSheet = useShellChromeStore((s) => s.railComposeSheet);
  // Compact closed watch rail: aside is the scrollport. Sheet / desktop: nested body scroll.
  const compactClosedFill = Boolean(fill && maxLg && !railComposeSheet);

  if (chat === "contain") {
    return (
      <div
        ref={ref}
        className={cn(
          playRailChatContainScrollClass,
          // Closed phone/tablet chat grows with the thread and the aside scrolls.
          // overflow-hidden here would trap sticky and scroll the composer away.
          compactClosedFill &&
            "max-lg:h-auto max-lg:min-h-[12rem] max-lg:flex-none max-lg:overflow-visible",
          className,
        )}
        // Touch lock allows marked rail/chat ports. Sheet and desktop nest the
        // message scroller; closed phone/tablet chat scrolls with the aside.
        data-dama-rail-scroll=""
      >
        {children}
      </div>
    );
  }

  if (chat === "messages") {
    return (
      <div
        ref={ref}
        className={cn(playRailChatMessageScrollClass, className)}
        data-dama-rail-scroll=""
        data-dama-chat-scroll=""
      >
        {children}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={cn(
        fill ? playRailNestedBodyScrollClass : playRailAsideScrollClass,
        fill && railComposeSheet && "max-lg:flex-1 max-lg:overflow-y-auto",
        className,
      )}
      {...((fill && !compactClosedFill) || !maxLg ? { "data-dama-rail-scroll": "" } : {})}
    >
      {children}
    </div>
  );
});
