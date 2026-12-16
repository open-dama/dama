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
    "Generate secure board and overlay links for OBS Browser Source (or similar). Use them for any stream destination or TV workflow. Digital Dama never stores your platform stream key.",
  );
}

export function softGoLiveBoardLinkLabel(raw?: string): string {
  return soft(raw, "Board link");
}

export function softGoLiveOverlayLinkLabel(raw?: string): string {
  return soft(raw, "Overlay link");
}

export function softGoLiveCopyBoardAction(raw?: string): string {
  return soft(raw, "Copy board link");
}

export function softGoLiveCopyOverlayAction(raw?: string): string {
  return soft(raw, "Copy overlay link");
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
  return soft(raw, "No active links yet. Generate board and overlay URLs for OBS.");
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
    "Add Browser Source, paste the overlay link (names + clocks over camera). Keep default transparent CSS.",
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
