/** Shared player-shell layout tokens (smart-menu guestTableUi pattern). */

export const DAMA_BOTTOM_NAV_HEIGHT_VAR = "--dama-bottom-nav-height";
/** Extra gap under the nav height; immersive chat sets this to `0px` so the composer is flush. */
export const DAMA_BOTTOM_PAD_EXTRA_VAR = "--dama-bottom-pad-extra";
export const DAMA_MOBILE_HEADER_HEIGHT_VAR = "--dama-mobile-header-height";

/**
 * Clearance under fixed mobile bottom nav (height var + gap + safe-area).
 * Immersive chat sets `--dama-bottom-nav-height: 0px` and `--dama-bottom-pad-extra: 0px`
 * so the composer sits flush with the bottom edge (no white band under the input).
 * `md:` drops the nav pad because BottomNavBar is `md:hidden`.
 */
export const playerMainPadClass =
  "pb-[calc(var(--dama-bottom-nav-height,4.25rem)+var(--dama-bottom-pad-extra,1.25rem)+env(safe-area-inset-bottom,0px))] md:pb-8";

/** Home play: same bottom-nav clearance; tighter on md+ where the nav is hidden. */
export const homePlayMainPadClass =
  "pb-[calc(var(--dama-bottom-nav-height,4.25rem)+var(--dama-bottom-pad-extra,1.25rem)+env(safe-area-inset-bottom,0px))] md:pb-3";

/**
 * Locked home tournaments browse (`/?view=tournaments`): center column is the scrollport.
 * Extra bottom space clears the fixed phone nav and the max-lg Play lobby FAB so the last
 * cup row, join-code strip, and empty state stay fully visible after scroll on phone,
 * tablet, and desktop.
 */
export const tournamentsBrowseScrollClass =
  "h-full min-h-0 w-full flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] max-lg:touch-pan-y pb-[calc(var(--dama-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px)+10rem)] lg:pb-12";

/**
 * Mobile/tablet board + rail column (Chess.com locked play hub).
 * Fills the shell; board is height-budgeted; rail flexes and owns the scrollport.
 */
export const mobilePlayBoardColumnClass =
  "max-lg:flex max-lg:h-full max-lg:min-h-0 max-lg:flex-col max-lg:overflow-hidden";

/**
 * Standalone play / spectate max-lg: fill remaining viewport under player chrome.
 */
export const mobilePlayBoardStandaloneHeightClass =
  "max-lg:min-h-[calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px))]";

/**
 * Standalone play / spectate: fit viewport on desktop.
 * Home lobby uses `playHubFillHeightClass` inside the marketing shell instead.
 * Prefer svh so tablet browser chrome cannot thrash board measure.
 */
export const playHubDesktopHeightClass = "lg:h-[calc(100svh-1rem)] lg:max-h-[calc(100svh-1rem)]";

/**
 * Home play hub height (locked marketing shell, all breakpoints).
 * Shell is `h-svh overflow-hidden`; hub fills; rail body scrolls under frozen tabs.
 */
export const playHubFillHeightClass = "min-h-0 h-full max-h-full flex-1 overflow-hidden";

/**
 * Right rail shell.
 * max-lg: one scrollport for tabs + panel (board stays fixed); bottom-nav clearance.
 * lg+: aside is a fixed column; PlayRailScrollPort scrolls under frozen tabs.
 */
export const playRailAsideClass =
  "order-2 flex min-h-0 min-w-0 flex-1 flex-col isolate overscroll-contain bg-[var(--dama-panel)] max-lg:relative max-lg:min-h-[var(--dama-play-rail-min,13.75rem)] max-lg:overflow-y-auto max-lg:[-webkit-overflow-scrolling:touch] max-md:pb-[calc(var(--dama-bottom-nav-height,5.5rem)+var(--dama-bottom-pad-extra,0.75rem)+env(safe-area-inset-bottom,0px))] lg:h-full lg:max-h-full lg:overflow-hidden lg:pb-0";

/**
 * Live / spectate rail.
 * max-lg closed: aside scrolls so the tall watch header cannot clip Moves/Chat/Info.
 * Compose sheet and lg+: frozen column; PlayRailScrollPort / GameChatPanel own overflow.
 */
export const playRailNestedAsideClass =
  "order-2 flex min-h-0 min-w-0 flex-1 flex-col isolate overscroll-contain bg-[var(--dama-panel)] max-lg:relative max-lg:min-h-[var(--dama-play-rail-min,13.75rem)] max-lg:overflow-y-auto max-lg:[-webkit-overflow-scrolling:touch] max-md:pb-[calc(var(--dama-bottom-nav-height,5.5rem)+var(--dama-bottom-pad-extra,0.75rem)+env(safe-area-inset-bottom,0px))] lg:h-full lg:max-h-full lg:overflow-hidden lg:pb-0";

/**
 * max-lg compose sheet: expand the same rail over the board (Colors-style front layer).
 * Full viewport (`!inset-0`) - covers mobile header; no gap above the sheet.
 * Desktop watch tabs use the right-rail sheet class instead of this full-screen sheet.
 * `!` beats playRailAsideClass `relative` / bottom-nav padding via twMerge.
 * z-[100] sits above shell header (z-50), board pop (z-60), and maximize FAB (z-80).
 * Keeps `data-dama-rail-scroll` / keyboard pad behavior on the same node.
 */
export const playRailComposeSheetClass =
  "max-lg:!fixed max-lg:!inset-0 max-lg:!z-[100] max-lg:!h-auto max-lg:!max-h-none max-lg:!min-h-0 max-lg:!w-full max-lg:!flex-none max-lg:!overflow-y-auto max-lg:!rounded-none max-lg:!border-0 max-lg:!pt-[env(safe-area-inset-top,0px)] max-lg:!pb-[env(safe-area-inset-bottom,0px)] max-md:!pb-[env(safe-area-inset-bottom,0px)] max-lg:shadow-[var(--dama-float-shadow)]";

/**
 * Phone/tablet watch-tab sheet enter. Same 300ms ease-out slide-up as the
 * desktop rail sheet. Transform only so the mobile keyboard stays open.
 */
export const playRailComposeSheetEnterClass =
  "max-lg:animate-in max-lg:slide-in-from-bottom max-lg:duration-300 max-lg:ease-out";

/**
 * Desktop watch-tab sheet: slide up inside the right rail column only.
 * Position comes from the rail host rect; the board and shell header stay uncovered.
 */
export const playRailComposeRailSheetClass =
  "lg:!fixed lg:!z-[80] lg:!max-h-none lg:!min-h-0 lg:!flex-none lg:!overflow-hidden lg:!rounded-xl lg:!border lg:!border-[var(--dama-border)] lg:shadow-[var(--dama-float-shadow)] lg:animate-in lg:slide-in-from-bottom lg:duration-300 lg:ease-out";

/**
 * Compact tournaments FAB Sheet: fill the Radix dialog (fixed is trapped by its transform).
 */
export const playRailComposeInDialogClass =
  "max-lg:absolute max-lg:inset-0 max-lg:z-20 max-lg:max-h-none max-lg:flex-none max-lg:rounded-none max-lg:border-0 max-lg:pb-[env(safe-area-inset-bottom,0px)] max-lg:shadow-none";

/** Dimmed board layer under the compose sheet (max-lg only). Above board pop, below sheet. */
export const playRailComposeBackdropClass =
  "fixed inset-0 z-[99] bg-[var(--dama-overlay)] max-lg:block lg:hidden animate-in fade-in duration-300 ease-out";

/** In-dialog dimmer (relative to SheetContent). */
export const playRailComposeInDialogBackdropClass =
  "absolute inset-0 z-10 bg-[var(--dama-overlay)] max-lg:block lg:hidden animate-in fade-in duration-300 ease-out";
/**
 * Panel body scroll region.
 * max-lg: not a nested scroller (aside scrolls tabs + body together).
 * lg+: the only overflow-y scrollport under frozen rail chrome.
 */
export const playRailAsideScrollClass =
  "relative z-0 min-h-0 flex-1 overscroll-contain [-webkit-overflow-scrolling:touch] max-lg:flex-none max-lg:overflow-visible lg:overflow-y-auto";

/**
 * Live / spectate watch body.
 * max-lg closed: natural height so the aside can scroll header, tabs, and body.
 * Compose sheet and lg+: this port scrolls under frozen header and tabs.
 */
export const playRailNestedBodyScrollClass =
  "relative z-0 min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] max-lg:flex-none max-lg:overflow-visible";

/**
 * Primary rail tab/title bar.
 * max-lg: scrolls with the aside; lg+: frozen outside the body scrollport.
 */
export const playRailStickyMainClass =
  "relative z-20 shrink-0 border-b border-[var(--dama-border)] bg-[var(--dama-panel)]";

/**
 * Secondary tabs / search.
 * max-lg: scrolls with the aside; lg+: frozen outside the body scrollport.
 */
export const playRailStickySubClass =
  "relative z-10 shrink-0 border-b border-[var(--dama-border)] bg-[var(--dama-panel)]";

/** Active panel shell: fills aside under main tabs; owns sub chrome + body scroll. */
export const playRailPanelClass = "flex min-h-0 flex-1 flex-col max-lg:flex-none";

/**
 * Stacked rail panel slot - keep-mounted panels.
 * Active slot fills under main tabs; inactive stay `hidden`.
 * max-lg: natural height so the aside can scroll tabs + content.
 */
export const playRailPanelSlotClass =
  "flex min-h-0 flex-1 flex-col bg-[var(--dama-panel)] max-lg:relative max-lg:flex-none lg:absolute lg:inset-0 lg:flex-none";

/** Panel stack host under main tabs. */
export const playRailPanelStackClass = "relative flex min-h-0 flex-1 flex-col max-lg:flex-none";

/**
 * Desktop (lg+) immersive fill when a chat/DM thread is open: panel slot fills the
 * frozen aside so the message list can own overflow. Phone/tablet must NOT use this -
 * max-lg keeps one aside scrollport (tabs + lists + threads scroll together).
 */
export const playRailImmersiveChatFillClass = "lg:min-h-0 lg:flex-1";

/**
 * Message-list scrollport (lg+ / desktop chat). Composer is a sibling outside this node.
 * On max-lg prefer `chat="auto"` so the aside remains the only scrollport.
 */
export const playRailChatMessageScrollClass =
  "dama-chat-wallpaper relative z-0 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]";

/**
 * Outer port that contains GameChatPanel.
 * Sheet and desktop clip the nested message scroller. Closed phone/tablet
 * watch chat overrides this to overflow-visible so the composer can stick
 * to the aside scrollport, matching DMs.
 */
export const playRailChatContainScrollClass =
  "dama-chat-wallpaper relative z-0 flex h-full min-h-0 flex-1 flex-col overflow-hidden";

/**
 * List/body inside the panel scrollport - grows with content (NO nested scroll).
 * Infinite scroll uses the parent `[data-dama-rail-scroll]` element.
 */
export const playRailInnerListScrollClass = "w-full";

/** @deprecated Alias - never nest a second scroll inside the rail. */
export const playRailNestedListScrollClass = playRailInnerListScrollClass;

/** Full-bleed content width (no cropped `container` column). */
export const playerMainWidthClass = "w-full max-w-none px-4 sm:px-6 lg:px-8";

export const playerStickyHeaderClass =
  "sticky top-0 z-50 shrink-0 border-b border-[var(--dama-border)]/60 bg-[var(--dama-card)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl supports-[backdrop-filter]:bg-[var(--dama-card)]/90 overscroll-none [transform:translateZ(0)]";

export const playerHeaderInnerClass =
  "flex h-14 w-full max-w-none items-center justify-between gap-3 px-4 sm:px-6 lg:px-8";

/**
 * Screenshot marketplace card: NO border / NO card shell.
 * Hover lives on the rounded media well (image zoom), not a shadowed box.
 */
export const tournamentMiniCardClass =
  "group/card relative flex h-fit min-w-0 flex-col bg-transparent";

/** Home Play / Airbnb-density tournament grid (top-aligned, compact cards). */
export const tournamentMiniCardGridClass =
  "grid w-full grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-6 lg:grid-cols-4";

/** Marketplace / browse density (wider surfaces). */
export const tournamentBrowseGridClass =
  "grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 sm:gap-x-3 sm:gap-y-5 lg:grid-cols-4 xl:grid-cols-5";

/**
 * Phone/tablet board host: definite height budget so PlayBoardColumn can fit
 * top seat + square + bottom seat (never clip the bottom player bar).
 * Remaining hub height goes to the scrollable rail.
 * Use `svh` (not `dvh`) so iOS Safari URL-bar show/hide cannot resize the
 * board in a measure loop (infinite zoom on real phones).
 */
export const mobilePlayBoardMaxHeightClass =
  "max-lg:h-[min(52svh,calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px)-10.5rem))] max-lg:max-h-[min(52svh,calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px)-10.5rem))] max-lg:w-full max-lg:shrink-0 max-lg:justify-start max-lg:overflow-hidden";

/**
 * Full seats+board shimmer column (playing + non-playing).
 * Nearly the full locked shell under header + bottom FAB (not idle 52svh stamp).
 * shrink-0 so the rail cannot crush seats+board into a plane-only postage stamp.
 */
export const mobilePlayBoardShimmerHeightClass =
  "max-lg:!h-[calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px)-4.5rem)] max-lg:!max-h-[calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px)-4.5rem)] max-lg:!min-h-[calc(100svh-var(--dama-mobile-header-height,3.5rem)-var(--dama-bottom-nav-height,0px)-4.5rem)] max-lg:w-full max-lg:shrink-0 max-lg:justify-start max-lg:overflow-hidden";
