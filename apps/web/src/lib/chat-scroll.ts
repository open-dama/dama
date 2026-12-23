/** Telegram-style stick-to-latest for chat/DM scrollports. */

const NEAR_BOTTOM_PX = 96;

/**
 * Prefer the dedicated chat message scroller (`[data-dama-chat-scroll]`), then the
 * rail scrollport. Never fall through to a page/aside that also contains the composer.
 */
function isOverflowScroller(el: HTMLElement): boolean {
  const oy = getComputedStyle(el).overflowY;
  return oy === "auto" || oy === "scroll" || oy === "overlay";
}

export function resolveChatScrollRoot(from: HTMLElement | null | undefined): HTMLElement | null {
  if (!from) return null;
  const chat = from.hasAttribute("data-dama-chat-scroll")
    ? from
    : from.closest("[data-dama-chat-scroll]") instanceof HTMLElement
      ? (from.closest("[data-dama-chat-scroll]") as HTMLElement)
      : from.querySelector("[data-dama-chat-scroll]") instanceof HTMLElement
        ? (from.querySelector("[data-dama-chat-scroll]") as HTMLElement)
        : null;
  // max-lg marks the thread for stick-to-latest, but the aside is the real scroller.
  if (chat && isOverflowScroller(chat)) return chat;
  const marked = (chat ?? from).closest("[data-dama-rail-scroll]");
  if (marked instanceof HTMLElement) return marked;
  if (chat) return chat;
  return from;
}

export function isChatNearBottom(root: HTMLElement, thresholdPx = NEAR_BOTTOM_PX): boolean {
  const gap = root.scrollHeight - root.scrollTop - root.clientHeight;
  return gap <= thresholdPx;
}

/**
 * Pin the scrollport to the newest message (clamped by the browser).
 * One follow-up rAF covers post-paint height (new bubble / date chip) without a
 * multi-frame scroll fight that flickers the focused composer.
 */
export function scrollChatToBottom(
  root: HTMLElement | null | undefined,
  opts?: { behavior?: ScrollBehavior },
): void {
  if (!root) return;
  const behavior = opts?.behavior ?? "auto";
  const apply = () => {
    if (behavior === "smooth") {
      root.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
    } else {
      root.scrollTop = root.scrollHeight;
    }
  };
  apply();
  requestAnimationFrame(apply);
}
