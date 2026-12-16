/**
 * Soft display helpers for Go Live chrome (mig 575).
 * Optional keys: never invent beyond migration soft-fill strings.
 */

function soft(raw: string | undefined, fallback: string): string {
  const t = (raw || "").trim();
  return t || fallback;
}

export function softGoLiveTab(raw?: string): string {
  return soft(raw, "Go Live");
}

export function softGoLiveTitle(raw?: string): string {
  return soft(raw, "Go Live");
}

export function softGoLiveBlurb(raw?: string): string {
  return soft(
    raw,
    "Generate secure OBS Browser Source links for this cup. Use Board and Overlay for the on-air picture; add Chat, Vote, Ticker, or Intermission only if you need them. Director is one combined 1920x1080 layout. Digital Dama never stores your platform stream key.",
  );
}

export function softGoLiveBoardLinkLabel(raw?: string): string {
  return soft(raw, "Board link");
}

export function softGoLiveOverlayLinkLabel(raw?: string): string {
  return soft(raw, "Overlay link");
}

export function softGoLivePacksSectionTitle(raw?: string): string {
  return soft(raw, "Producer packs (optional)");
}

export function softGoLivePacksSectionBlurb(raw?: string): string {
  return soft(
    raw,
    "Each link is one OBS Browser Source job. Stack only what you need. Revoke expires every link for this cup.",
  );
}

export function softGoLivePacksRegenerateBlurb(raw?: string): string {
  return soft(
    raw,
    "Regenerate links to unlock optional producer packs (chat, vote, ticker, intermission, director).",
  );
}

export function softGoLiveChatLinkLabel(raw?: string): string {
  return soft(raw, "Chat strip");
}

export function softGoLiveVoteLinkLabel(raw?: string): string {
  return soft(raw, "Vote graphic");
}

export function softGoLiveTickerLinkLabel(raw?: string): string {
  return soft(raw, "Lower rail / ticker");
}

export function softGoLiveIntermissionLinkLabel(raw?: string): string {
  return soft(raw, "Intermission card");
}

export function softGoLiveDirectorLinkLabel(raw?: string): string {
  return soft(raw, "Director (combined)");
}

export function softGoLiveCopyBoardAction(raw?: string): string {
  return soft(raw, "Copy board link");
}

export function softGoLiveCopyOverlayAction(raw?: string): string {
  return soft(raw, "Copy overlay link");
}

export function softGoLiveCopyChatAction(raw?: string): string {
  return soft(raw, "Copy chat link");
}

export function softGoLiveCopyVoteAction(raw?: string): string {
  return soft(raw, "Copy vote link");
}

export function softGoLiveCopyTickerAction(raw?: string): string {
  return soft(raw, "Copy ticker link");
}

export function softGoLiveCopyIntermissionAction(raw?: string): string {
  return soft(raw, "Copy intermission link");
}

export function softGoLiveCopyDirectorAction(raw?: string): string {
  return soft(raw, "Copy director link");
}

export function softGoLiveGenerateAction(raw?: string): string {
  return soft(raw, "Generate links");
}

export function softGoLiveGeneratePending(raw?: string): string {
  return soft(raw, "Generating...");
}

export function softGoLiveRevokeAction(raw?: string): string {
  return soft(raw, "Revoke links");
}

export function softGoLiveRevokePending(raw?: string): string {
  return soft(raw, "Revoking...");
}

export function softGoLiveExpiresLabel(raw?: string): string {
  return soft(raw, "Expires");
}

export function softGoLiveInactiveBlurb(raw?: string): string {
  return soft(
    raw,
    "No active links yet. Generate board, overlay, and optional producer pack URLs for OBS.",
  );
}

export function softGoLiveDisabledBlurb(raw?: string): string {
  return soft(raw, "Go Live tools are turned off by admin.");
}

export function softGoLiveVerifyRequiredBlurb(raw?: string): string {
  return soft(
    raw,
    "Verify your phone (or complete document verification) before generating Go Live links.",
  );
}

export function softGoLiveYoutubeChecklistTitle(raw?: string): string {
  return soft(raw, "Stream destination (OBS or encoder)");
}

export function softGoLiveYoutubeStep1(raw?: string): string {
  return soft(
    raw,
    "In OBS (or your encoder): Settings, Stream, pick your service (YouTube, Twitch, Facebook, custom RTMP, and so on) and paste that platform stream key there only.",
  );
}

export function softGoLiveYoutubeStep2(raw?: string): string {
  return soft(
    raw,
    "Add Browser Source for the overlay link (names + clocks over camera). Keep default transparent CSS. Optionally add Chat, Vote, Ticker, or Intermission as separate sources.",
  );
}

export function softGoLiveYoutubeStep3(raw?: string): string {
  return soft(raw, "Add Browser Source or Window Capture for the board link to show the match.");
}

export function softGoLiveYoutubeStep4(raw?: string): string {
  return soft(raw, "Start streaming (or send the program feed to your TV / production switcher).");
}

export function softGoLiveObsBoardHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: paste this URL to show the match board. Suggested size 1280x720.",
  );
}

export function softGoLiveObsOverlayHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: paste this URL over your camera. Keep default transparent CSS. Suggested size 1920x1080.",
  );
}

export function softGoLiveObsChatHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: live chat strip. Keep transparent CSS. Suggested size 480x720.",
  );
}

export function softGoLiveObsVoteHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: active vote / poll graphic. Keep transparent CSS. Suggested size 640x360.",
  );
}

export function softGoLiveObsTickerHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: short status / next match rail. Keep transparent CSS. Suggested size 1920x80.",
  );
}

export function softGoLiveObsIntermissionHint(raw?: string): string {
  return soft(raw, "OBS Browser Source: break / next round card. Suggested size 1280x720.");
}

export function softGoLiveObsDirectorHint(raw?: string): string {
  return soft(
    raw,
    "OBS Browser Source: one 1920x1080 composite (board + overlay zones + chat + vote). Use when you want a single paste.",
  );
}

export function softGoLiveNoLiveMatchBlurb(raw?: string): string {
  return soft(
    raw,
    "No live match yet. Links still work; the board and overlay update when a match goes live.",
  );
}

export function softGoLiveSelectMatchLabel(raw?: string): string {
  return soft(raw, "Pinned match");
}

export function softGoLiveSelectMatchAuto(raw?: string): string {
  return soft(raw, "Auto (first live board)");
}

export function softGoLivePinAction(raw?: string): string {
  return soft(raw, "Pin match");
}
