"use client";

import { releaseBodyPointerEvents } from "@/hooks/use-deferred-dialog-selection";
import { useMaxLg } from "@/hooks/useMaxLg";
import { useTextInputKeyboardScroll } from "@/hooks/useTextInputKeyboardScroll";
import {
  playRailAsideClass,
  playRailComposeBackdropClass,
  playRailComposeInDialogBackdropClass,
  playRailComposeInDialogClass,
  playRailComposeRailSheetClass,
  playRailComposeSheetClass,
  playRailComposeSheetEnterClass,
  playRailNestedAsideClass,
} from "@/lib/player-shell-ui";
import { isCharacterTextField, keyboardBottomInset } from "@/lib/text-input-keyboard-scroll";
import { cn } from "@/lib/utils";
import { useShellChromeStore } from "@/store/shell-chrome";
import { X } from "lucide-react";
import {
  type FocusEvent as ReactFocusEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

type Props = {
  children: ReactNode;
  className?: string;
  /** Forwarded to the aside (e.g. aria-label). */
  "aria-label"?: string;
  /**
   * Live / spectate watch panels: freeze the header and Moves/Chat/Info tabs
   * on desktop and inside the compose sheet. Closed phone/tablet rails scroll
   * as one column so the tab row stays reachable.
   */
  nestedBodyScroll?: boolean;
};

type SidebarBox = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const DRAG_DISMISS_PX = 88;
const ENTER_MS = 300;
const MAX_LG_MQ = "(max-width: 1023px)";

/** Resolve input/textarea from the event target (icon / padding clicks included). */
function resolveCharacterField(
  target: EventTarget | null,
  root: HTMLElement,
): HTMLInputElement | HTMLTextAreaElement | null {
  if (isCharacterTextField(target) && root.contains(target)) return target;
  if (!(target instanceof Element) || !root.contains(target)) return null;
  const el = target.closest("input, textarea");
  return isCharacterTextField(el) ? el : null;
}

function isCompactViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(MAX_LG_MQ).matches
  );
}

/**
 * Play right-rail shell.
 * max-lg: always owns `[data-dama-rail-scroll]` (tabs + lists + chat/DM scroll together).
 * lg+: column shell; body PlayRailScrollPort owns the scroll attribute.
 * Immersive chat only hides the mobile bottom nav - it must not freeze aside overflow on
 * phone/tablet (that made Friends/DMs/Players lists unscrollable).
 * Phone/tablet: character text fields scroll above the soft keyboard (shared helper).
 * Character-field focus expands the same rail into a compose sheet over the board
 * (Colors-style front layer); dismiss via X / backdrop / drag-down only - not blur.
 * Works over SmartBoardHost pop (z above board) and inside tournaments FAB Sheet.
 * Watch tabs open that sheet on phone/tablet, and a matching slide-up on the
 * desktop right rail only.
 */
export function PlayRailAside({
  children,
  className,
  "aria-label": ariaLabel,
  nestedBodyScroll = false,
}: Props) {
  const maxLg = useMaxLg();
  const immersiveChat = useShellChromeStore((s) => s.immersiveChat);
  const storeCompose = useShellChromeStore((s) => s.railComposeSheet);
  const setStoreCompose = useShellChromeStore((s) => s.setRailComposeSheet);
  const railComposeNonce = useShellChromeStore((s) => s.railComposeNonce);
  /**
   * Local sheet flag so flushSync can commit fixed layout before focus.
   * Zustand alone is not flushed by flushSync (store updates schedule later),
   * which left the field focused on a still-relative rail and dropped keyboards.
   */
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetOpenRef = useRef(false);
  sheetOpenRef.current = sheetOpen;
  const compose = sheetOpen || storeCompose;
  const railRootRef = useRef<HTMLElement | null>(null);
  const railHostRef = useRef<HTMLDivElement | null>(null);
  const [railRoot, setRailRoot] = useState<HTMLElement | null>(null);
  const [sidebarBox, setSidebarBox] = useState<SidebarBox | null>(null);
  /** Phone/tablet chat sheet follows the visual viewport while the keyboard covers the docked composer. */
  const [chatKeyboardFrame, setChatKeyboardFrame] = useState<{
    top: number;
    height: number;
  } | null>(null);
  // sheetOpen means a live max-lg open already succeeded - don't wait on SSR-stuck maxLg.
  useTextInputKeyboardScroll(railRoot, maxLg || sheetOpen);

  const dragStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  /** Keep the field that opened compose focused after layout/animation. */
  const pendingFocusRef = useRef<HTMLElement | null>(null);
  const inDialog =
    typeof document !== "undefined" && !!railRoot?.closest("[data-radix-dialog-content]");

  const setAsideRef = useCallback((node: HTMLElement | null) => {
    railRootRef.current = node;
    setRailRoot(node);
  }, []);

  const measureSidebarBox = useCallback((): SidebarBox | null => {
    const host = railHostRef.current;
    if (!host) return null;
    const rect = host.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return null;
    return {
      top: Math.round(rect.top),
      left: Math.round(rect.left),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  }, []);

  const commitSidebarBox = useCallback((box: SidebarBox | null) => {
    setSidebarBox((prev) => {
      if (!box) return prev == null ? prev : null;
      if (
        prev &&
        prev.top === box.top &&
        prev.left === box.left &&
        prev.width === box.width &&
        prev.height === box.height
      ) {
        return prev;
      }
      return box;
    });
  }, []);

  const closeCompose = useCallback(() => {
    pendingFocusRef.current = null;
    setSheetOpen(false);
    setStoreCompose(false);
    commitSidebarBox(null);
    setDragOffset(0);
    dragStartY.current = null;
    releaseBodyPointerEvents();
    const ae = document.activeElement;
    if (ae instanceof HTMLElement && isCharacterTextField(ae)) {
      ae.blur();
    }
  }, [commitSidebarBox, setStoreCompose]);

  const openComposeSheet = useCallback(() => {
    const root = railRootRef.current;
    const host = railHostRef.current ?? root;
    if (!root || !host) return;
    // Keep-alive lobby / spectate / play rails stay mounted while hidden.
    if (host.closest("[aria-hidden='true']") || host.getClientRects().length === 0) return;
    const compact = isCompactViewport();
    // Character-field compose stays phone/tablet. Watch tabs may open the desktop rail sheet.
    if (!compact && !nestedBodyScroll) return;
    if (!compact) {
      const box = measureSidebarBox();
      if (!box) return;
      commitSidebarBox(box);
    } else {
      commitSidebarBox(null);
    }
    const alreadyOpen = sheetOpenRef.current || useShellChromeStore.getState().railComposeSheet;
    // Watch-tab opens run from useEffect. flushSync there nests updates and can
    // trip "Maximum update depth exceeded" after the next chat paint.
    if (!alreadyOpen) {
      setSheetOpen(true);
      setStoreCompose(true);
    } else if (!sheetOpenRef.current) {
      setSheetOpen(true);
    }
  }, [commitSidebarBox, measureSidebarBox, nestedBodyScroll, setStoreCompose]);

  const restorePendingFocus = useCallback(() => {
    const field = pendingFocusRef.current;
    const root = railRootRef.current;
    if (!field || !root?.contains(field)) return;
    if (document.activeElement === field) return;
    try {
      field.focus({ preventScroll: true });
    } catch {
      field.focus();
    }
  }, []);

  /**
   * Open compose from React capture handlers (not useEffect DOM listeners).
   * Live matchMedia gate so SSR-stuck useMaxLg=false cannot block phone compose
   * (including under popped boards).
   */
  const tryOpenCompose = useCallback(
    (target: EventTarget | null) => {
      if (!isCompactViewport()) return;
      const root = railRootRef.current;
      if (!root) return;
      const field = resolveCharacterField(target, root);
      if (!field) return;
      pendingFocusRef.current = field;
      const alreadyOpen = sheetOpenRef.current || useShellChromeStore.getState().railComposeSheet;
      // Open once. Do not set pointer-events:none or document click-swallow here -
      // those froze the sheet / ate typeahead picks. Matchmaking uses shouldBlockMatchmakingNav.
      if (!alreadyOpen) {
        flushSync(() => {
          setSheetOpen(true);
          setStoreCompose(true);
        });
      }
      try {
        field.focus({ preventScroll: true });
      } catch {
        field.focus();
      }
      queueMicrotask(() => restorePendingFocus());
    },
    [setStoreCompose, restorePendingFocus],
  );

  const onRailPointerDownCapture = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      tryOpenCompose(e.target);
    },
    [tryOpenCompose],
  );

  // React onFocus uses focusin under the hood and supports Capture.
  const onRailFocusCapture = useCallback(
    (e: ReactFocusEvent<HTMLElement>) => {
      tryOpenCompose(e.target);
    },
    [tryOpenCompose],
  );

  // Document capture backup: does not depend on useState(ref) timing, and still
  // receives native EventTarget dispatches (React synthetic handlers may not).
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const el = railRootRef.current;
      if (!el || !(e.target instanceof Node) || !el.contains(e.target)) return;
      tryOpenCompose(e.target);
    };
    const onFocusIn = (e: FocusEvent) => {
      const el = railRootRef.current;
      if (!el || !(e.target instanceof Node) || !el.contains(e.target)) return;
      tryOpenCompose(e.target);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
    };
  }, [tryOpenCompose]);

  // Escape restores the rail.
  useEffect(() => {
    if (!compose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCompose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compose, closeCompose]);

  // Field-focus compose stays phone/tablet. Watch-tab sheets may stay open on desktop.
  // `maxLg` is listed so useMaxLg subscription re-runs this check; gate uses live mq.
  useEffect(() => {
    void maxLg;
    if (!sheetOpen) return;
    if (isCompactViewport()) {
      commitSidebarBox(null);
      return;
    }
    if (!nestedBodyScroll) closeCompose();
  }, [maxLg, sheetOpen, nestedBodyScroll, closeCompose, commitSidebarBox]);

  // Watch tabs: open the slide-up sheet on phone, tablet, and the desktop right rail.
  useEffect(() => {
    if (!railComposeNonce) return;
    openComposeSheet();
  }, [railComposeNonce, openComposeSheet]);

  // Keep the desktop rail sheet pinned to the sidebar column while it is open.
  useEffect(() => {
    if (!sheetOpen || !nestedBodyScroll || isCompactViewport()) return;
    const sync = () => {
      const box = measureSidebarBox();
      if (box) commitSidebarBox(box);
    };
    const onScroll = (e: Event) => {
      // Chat / moves scrolling inside the sheet must not remeasure and flicker the rail.
      if (e.target instanceof Node && railRootRef.current?.contains(e.target)) return;
      sync();
    };
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [sheetOpen, nestedBodyScroll, measureSidebarBox, commitSidebarBox]);

  // Parent can drop the store flag (Back / Disconnect / leave Chat). Keep local sheet in sync.
  useEffect(() => {
    if (storeCompose || !sheetOpen) return;
    closeCompose();
  }, [storeCompose, sheetOpen, closeCompose]);

  useEffect(() => {
    return () => {
      // Hidden keep-alive rails never owned the sheet; do not drop the visible one.
      if (!sheetOpenRef.current) return;
      setStoreCompose(false);
    };
  }, [setStoreCompose]);

  // Prefer maxLg; if SSR hook is stuck false, sheetOpen alone still shows the sheet.
  const composeActive = Boolean(compose && (maxLg || sheetOpen));
  const compactCompose = Boolean(composeActive && (maxLg || isCompactViewport()));
  const desktopRailCompose = Boolean(
    composeActive && nestedBodyScroll && sidebarBox && !compactCompose && !inDialog,
  );
  // Closed compact watch rails scroll as one column so Moves/Chat/Info stay reachable.
  const asideOwnsScroll = Boolean(
    (maxLg || sheetOpen) && (!nestedBodyScroll || (compactCompose ? false : !composeActive)),
  );

  // Docked chat composer sits on the sheet bottom. When the soft keyboard shrinks
  // the visual viewport, fit the sheet to that viewport so the field stays visible
  // without padding the clipped chat port (that padding is the empty band under the input).
  useEffect(() => {
    if (!compactCompose || inDialog) {
      setChatKeyboardFrame(null);
      return;
    }
    const sync = () => {
      const root = railRootRef.current;
      const port = root?.querySelector("[data-dama-rail-scroll]");
      const dockedChat =
        port instanceof HTMLElement &&
        port !== root &&
        (getComputedStyle(port).overflowY === "hidden" ||
          getComputedStyle(port).overflowY === "clip");
      const vv = window.visualViewport;
      const inset = keyboardBottomInset();
      if (!dockedChat || !vv || inset < 80) {
        setChatKeyboardFrame((prev) => (prev == null ? prev : null));
        return;
      }
      const next = { top: Math.round(vv.offsetTop), height: Math.round(vv.height) };
      setChatKeyboardFrame((prev) =>
        prev && prev.top === next.top && prev.height === next.height ? prev : next,
      );
    };
    sync();
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("focusin", sync);
    window.addEventListener("focusout", sync);
    return () => {
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("focusin", sync);
      window.removeEventListener("focusout", sync);
      setChatKeyboardFrame(null);
    };
  }, [compactCompose, inDialog]);

  // Compose classes force height/inset with !important, so keyboard fit must too.
  useLayoutEffect(() => {
    const root = railRootRef.current;
    if (!root) return;
    const clearKeyboardFit = () => {
      if (root.style.getPropertyPriority("height") !== "important") return;
      root.style.removeProperty("top");
      root.style.removeProperty("bottom");
      root.style.removeProperty("height");
    };
    if (!compactCompose || inDialog || !chatKeyboardFrame) {
      clearKeyboardFit();
      return;
    }
    root.style.setProperty("top", `${chatKeyboardFrame.top}px`, "important");
    root.style.setProperty("bottom", "auto", "important");
    root.style.setProperty("height", `${chatKeyboardFrame.height}px`, "important");
    return clearKeyboardFit;
  }, [chatKeyboardFrame, compactCompose, inDialog]);

  // Reclaim focus after board tuck.
  useLayoutEffect(() => {
    if (!composeActive) return;
    restorePendingFocus();
    const t1 = window.setTimeout(restorePendingFocus, 48);
    const t2 = window.setTimeout(restorePendingFocus, ENTER_MS + 16);
    const t3 = window.setTimeout(restorePendingFocus, ENTER_MS + 120);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [composeActive, restorePendingFocus]);

  // While compose is open, clear any leftover body pointer-events lock (typeahead/popover teardown).
  useEffect(() => {
    if (!composeActive) return;
    releaseBodyPointerEvents();
    const root = railRootRef.current;
    const onPtr = () => releaseBodyPointerEvents();
    root?.addEventListener("pointerdown", onPtr, true);
    const id = window.setInterval(releaseBodyPointerEvents, 500);
    return () => {
      root?.removeEventListener("pointerdown", onPtr, true);
      window.clearInterval(id);
      releaseBodyPointerEvents();
    };
  }, [composeActive]);

  const onHandlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!compose) return;
    dragStartY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onHandlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartY.current == null) return;
    const dy = Math.max(0, e.clientY - dragStartY.current);
    setDragOffset(dy);
  };

  const onHandlePointerUp = () => {
    if (dragStartY.current == null) return;
    const dy = dragOffset;
    dragStartY.current = null;
    if (dy >= DRAG_DISMISS_PX) {
      closeCompose();
      return;
    }
    setDragOffset(0);
  };

  // Drag dismiss only - open uses final layout in flushSync (smooth via backdrop fade).
  const sheetTransform =
    composeActive && dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined;

  return (
    <div
      ref={railHostRef}
      className={cn(
        "order-2 flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--dama-panel)]",
        "max-lg:min-h-[var(--dama-play-rail-min,13.75rem)] lg:h-full lg:max-h-full",
        className,
      )}
      style={desktopRailCompose && sidebarBox ? { minHeight: sidebarBox.height } : undefined}
    >
      {/* Always mount backdrop first so `<aside>` keeps a stable React sibling index
          (inserting it only when compose opens remounted the rail and dropped focus). */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close play panel"
        aria-hidden={!compactCompose}
        disabled={!compactCompose}
        className={
          compactCompose
            ? inDialog
              ? playRailComposeInDialogBackdropClass
              : playRailComposeBackdropClass
            : "hidden pointer-events-none"
        }
        onMouseDown={(e) => {
          // Keep the text field focused; dismiss on click only.
          e.preventDefault();
        }}
        onClick={closeCompose}
        style={compactCompose && !inDialog ? { transitionDuration: `${ENTER_MS}ms` } : undefined}
      />
      <aside
        ref={setAsideRef}
        className={cn(
          nestedBodyScroll ? playRailNestedAsideClass : playRailAsideClass,
          compactCompose && (inDialog ? playRailComposeInDialogClass : playRailComposeSheetClass),
          compactCompose && nestedBodyScroll && !inDialog && playRailComposeSheetEnterClass,
          desktopRailCompose && playRailComposeRailSheetClass,
          // Sheet class sets max-lg overflow-y-auto; keep nested watch chrome frozen.
          nestedBodyScroll && composeActive && "max-lg:!overflow-hidden lg:!overflow-hidden",
          className,
        )}
        aria-label={ariaLabel}
        data-dama-rail-aside=""
        data-dama-nested-body-scroll={nestedBodyScroll ? "" : undefined}
        data-dama-immersive-chat={immersiveChat ? "" : undefined}
        data-dama-rail-compose={composeActive ? "" : undefined}
        data-skip-hide-on-scroll=""
        onPointerDownCapture={onRailPointerDownCapture}
        onFocusCapture={onRailFocusCapture}
        style={
          compactCompose && !inDialog
            ? {
                // Inset-only full bleed (no explicit height - 100dvh+bottom can fight and leave gaps).
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                zIndex: 100,
                width: "100%",
                height: "auto",
                maxHeight: "none",
                minHeight: 0,
                // Keyboard open: follow the visual viewport so the docked composer stays above it.
                ...(chatKeyboardFrame
                  ? {
                      top: chatKeyboardFrame.top,
                      bottom: "auto",
                      height: chatKeyboardFrame.height,
                    }
                  : {}),
                borderRadius: 0,
                ...(sheetTransform ? { transform: sheetTransform, transitionDuration: "0ms" } : {}),
              }
            : desktopRailCompose && sidebarBox
              ? {
                  position: "fixed",
                  top: sidebarBox.top,
                  left: sidebarBox.left,
                  width: sidebarBox.width,
                  height: sidebarBox.height,
                  right: "auto",
                  bottom: "auto",
                  zIndex: 80,
                  maxHeight: "none",
                  minHeight: 0,
                  ...(sheetTransform
                    ? { transform: sheetTransform, transitionDuration: "0ms" }
                    : {}),
                }
              : sheetTransform
                ? {
                    transform: sheetTransform,
                    transitionDuration: "0ms",
                  }
                : undefined
        }
        {...(asideOwnsScroll ? { "data-dama-rail-scroll": "" } : {})}
      >
        {/* Always mount + keep layout size (invisible, not display:none) so opening
            compose does not push the focused field and drop the mobile keyboard. */}
        <div
          className={cn(
            "sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-[var(--dama-border)] bg-[var(--dama-panel)] px-2 pb-2 pt-1",
            !composeActive && "invisible pointer-events-none border-transparent",
          )}
          data-dama-rail-compose-chrome={composeActive ? "" : undefined}
          aria-hidden={!composeActive}
        >
          <div
            role="presentation"
            className="flex flex-1 cursor-grab touch-none flex-col items-center justify-center py-1 active:cursor-grabbing"
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={onHandlePointerUp}
            onPointerCancel={onHandlePointerUp}
          >
            <span className="h-1 w-10 rounded-full bg-[var(--dama-border)]" aria-hidden />
            <span className="sr-only">Drag down to close</span>
          </div>
          <button
            type="button"
            tabIndex={-1}
            className="rounded-md p-1.5 text-[var(--dama-muted)] transition-colors hover:bg-[var(--dama-hover)] hover:text-[var(--dama-text)]"
            aria-label="Close play panel"
            onMouseDown={(e) => {
              e.preventDefault();
            }}
            onClick={closeCompose}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
