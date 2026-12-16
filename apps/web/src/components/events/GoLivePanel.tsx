"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateGoLiveMutation,
  usePinGoLiveMutation,
  useRevokeGoLiveMutation,
} from "@/hooks/mutation/useGoLiveMutations";
import { useEventGoLiveQuery } from "@/hooks/query/useEventGoLiveQuery";
import { isApiClientError } from "@/lib/api-client-error";
import {
  softGoLiveBlurb,
  softGoLiveBoardLinkLabel,
  softGoLiveChatLinkLabel,
  softGoLiveCopyBoardAction,
  softGoLiveCopyChatAction,
  softGoLiveCopyDirectorAction,
  softGoLiveCopyIntermissionAction,
  softGoLiveCopyOverlayAction,
  softGoLiveCopyTickerAction,
  softGoLiveCopyVoteAction,
  softGoLiveDirectorLinkLabel,
  softGoLiveDisabledBlurb,
  softGoLiveExpiresLabel,
  softGoLiveGenerateAction,
  softGoLiveGeneratePending,
  softGoLiveInactiveBlurb,
  softGoLiveIntermissionLinkLabel,
  softGoLiveNoLiveMatchBlurb,
  softGoLiveObsBoardHint,
  softGoLiveObsChatHint,
  softGoLiveObsDirectorHint,
  softGoLiveObsIntermissionHint,
  softGoLiveObsOverlayHint,
  softGoLiveObsTickerHint,
  softGoLiveObsVoteHint,
  softGoLiveOverlayLinkLabel,
  softGoLivePacksRegenerateBlurb,
  softGoLivePacksSectionBlurb,
  softGoLivePacksSectionTitle,
  softGoLivePinAction,
  softGoLiveRevokeAction,
  softGoLiveRevokePending,
  softGoLiveSelectMatchAuto,
  softGoLiveSelectMatchLabel,
  softGoLiveTickerLinkLabel,
  softGoLiveTitle,
  softGoLiveVerifyRequiredBlurb,
  softGoLiveVoteLinkLabel,
  softGoLiveYoutubeChecklistTitle,
  softGoLiveYoutubeStep1,
  softGoLiveYoutubeStep2,
  softGoLiveYoutubeStep3,
  softGoLiveYoutubeStep4,
} from "@/lib/go-live-chrome-soft";
import type { EventsOrganizerChrome } from "@/types/events-organizer-chrome";
import type { HostedBracketMatch } from "@/types/events";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Props = {
  eventId: string;
  token: string;
  chrome: EventsOrganizerChrome;
  liveMatches: HostedBracketMatch[];
  goLiveFlagOn: boolean;
};

function LinkBlock({
  label,
  url,
  hint,
  copyLabel,
  copiedBlurb,
  onCopy,
}: {
  label: string;
  url: string;
  hint: string;
  copyLabel: string;
  copiedBlurb: string;
  onCopy: () => Promise<boolean>;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex items-start gap-2 rounded-md border border-[var(--dama-border)] bg-[var(--dama-bg)] px-3 py-2">
        <p className="min-w-0 flex-1 break-all font-mono text-xs leading-5">{url}</p>
        <button
          type="button"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--dama-muted)] transition-colors hover:bg-[var(--dama-border)]/40 hover:text-[var(--dama-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dama-border)]"
          aria-label={copied ? copiedBlurb : copyLabel}
          title={copied ? copiedBlurb : copyLabel}
          onClick={() => {
            void onCopy().then((ok) => {
              if (ok) setCopied(true);
            });
          }}
        >
          {copied ? (
            <Check className="h-4 w-4 text-[var(--dama-online)]" aria-hidden />
          ) : (
            <Copy className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
      <p className="text-xs text-[var(--dama-muted)]">{hint}</p>
    </div>
  );
}

export function GoLivePanel({ eventId, token, chrome, liveMatches, goLiveFlagOn }: Props) {
  const statusQuery = useEventGoLiveQuery(eventId, token, goLiveFlagOn);
  const createMut = useCreateGoLiveMutation(token, eventId);
  const revokeMut = useRevokeGoLiveMutation(token, eventId);
  const pinMut = usePinGoLiveMutation(token, eventId);
  const [pinChoice, setPinChoice] = useState<string>("auto");

  const session = statusQuery.data?.session ?? null;
  const hostVerified = statusQuery.data?.host_verified === true;
  const enabled = goLiveFlagOn && statusQuery.data?.enabled !== false;

  const matchOptions = useMemo(() => {
    return liveMatches.filter((m) => (m.game_id || "").trim());
  }, [liveMatches]);

  const copyText = async (text: string, failMsg: string): Promise<boolean> => {
    const next = (text || "").trim();
    if (!next) {
      toast.error(failMsg);
      return false;
    }
    try {
      await navigator.clipboard.writeText(next);
      return true;
    } catch {
      toast.error(failMsg);
      return false;
    }
  };

  const copiedBlurb = (chrome.copied_blurb || "").trim() || "Copied";

  const onGenerate = () => {
    const gameId = pinChoice === "auto" ? null : pinChoice;
    createMut.mutate(gameId, {
      onSuccess: () => {
        toast.success((chrome.go_live_toast_generated || "").trim() || "Go Live links ready");
      },
      onError: (err) => {
        const msg = isApiClientError(err)
          ? err.message
          : (chrome.go_live_toast_generate_failed || "").trim() ||
            "Could not generate Go Live links";
        toast.error(msg);
      },
    });
  };

  const onRevoke = () => {
    revokeMut.mutate(undefined, {
      onSuccess: () => {
        toast.success((chrome.go_live_toast_revoked || "").trim() || "Go Live links revoked");
      },
      onError: (err) => {
        const msg = isApiClientError(err)
          ? err.message
          : (chrome.go_live_toast_revoke_failed || "").trim() || "Could not revoke Go Live links";
        toast.error(msg);
      },
    });
  };

  const onPin = () => {
    const gameId = pinChoice === "auto" ? null : pinChoice;
    pinMut.mutate(gameId, {
      onSuccess: () => {
        toast.success((chrome.go_live_toast_pinned || "").trim() || "Pinned match updated");
      },
      onError: (err) => {
        const msg = isApiClientError(err)
          ? err.message
          : (chrome.go_live_toast_pin_failed || "").trim() || "Could not pin match";
        toast.error(msg);
      },
    });
  };

  if (!goLiveFlagOn) {
    return (
      <p className="text-sm text-[var(--dama-muted)]">
        {softGoLiveDisabledBlurb(chrome.go_live_disabled_blurb)}
      </p>
    );
  }

  if (statusQuery.isLoading) {
    return (
      <p className="text-sm text-[var(--dama-muted)]">
        {softGoLiveGeneratePending(chrome.go_live_generate_pending)}
      </p>
    );
  }

  if (!enabled) {
    return (
      <p className="text-sm text-[var(--dama-muted)]">
        {softGoLiveDisabledBlurb(chrome.go_live_disabled_blurb)}
      </p>
    );
  }

  const copyFail =
    (chrome.go_live_toast_copy_failed || "").trim() ||
    (chrome.toast_copy_failed || "").trim() ||
    "Copy failed";

  const boardUrl = (session?.board_url || "").trim();
  const overlayUrl = (session?.overlay_url || "").trim();
  const chatUrl = (session?.chat_url || "").trim();
  const voteUrl = (session?.vote_url || "").trim();
  const tickerUrl = (session?.ticker_url || "").trim();
  const intermissionUrl = (session?.intermission_url || "").trim();
  const directorUrl = (session?.director_url || "").trim();
  const expiresAt = (session?.expires_at || "").trim();
  const hasCore = Boolean(session?.active && boardUrl && overlayUrl);
  const hasPacks = Boolean(
    session?.active && (chatUrl || voteUrl || tickerUrl || intermissionUrl || directorUrl),
  );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold tracking-tight">
          {softGoLiveTitle(chrome.go_live_title)}
        </h3>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">
          {softGoLiveBlurb(chrome.go_live_blurb)}
        </p>
      </div>

      {!hostVerified ? (
        <p className="rounded-md border border-[var(--dama-border)] bg-[var(--dama-bg)] px-3 py-2 text-sm text-[var(--dama-muted)]">
          {softGoLiveVerifyRequiredBlurb(chrome.go_live_verify_required_blurb)}
        </p>
      ) : null}

      <div className="space-y-2 rounded-md border border-[var(--dama-border)] p-3">
        <p className="text-sm font-medium">
          {softGoLiveYoutubeChecklistTitle(chrome.go_live_youtube_checklist_title)}
        </p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--dama-muted)]">
          <li>{softGoLiveYoutubeStep1(chrome.go_live_youtube_step_1)}</li>
          <li>{softGoLiveYoutubeStep2(chrome.go_live_youtube_step_2)}</li>
          <li>{softGoLiveYoutubeStep3(chrome.go_live_youtube_step_3)}</li>
          <li>{softGoLiveYoutubeStep4(chrome.go_live_youtube_step_4)}</li>
        </ol>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">
          {softGoLiveSelectMatchLabel(chrome.go_live_select_match_label)}
        </p>
        <Select value={pinChoice} onValueChange={setPinChoice}>
          <SelectTrigger className="max-w-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">
              {softGoLiveSelectMatchAuto(chrome.go_live_select_match_auto)}
            </SelectItem>
            {matchOptions.map((m) => {
              const gid = (m.game_id || "").trim();
              const label = `${(m.player_a_username || "").trim() || "?"} vs ${(m.player_b_username || "").trim() || "?"}`;
              return (
                <SelectItem key={gid} value={gid}>
                  {label}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        {matchOptions.length === 0 ? (
          <p className="text-xs text-[var(--dama-muted)]">
            {softGoLiveNoLiveMatchBlurb(chrome.go_live_no_live_match_blurb)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!hostVerified || createMut.isPending}
          isLoading={createMut.isPending}
          pendingLabel={softGoLiveGeneratePending(chrome.go_live_generate_pending)}
          onClick={onGenerate}
        >
          {softGoLiveGenerateAction(chrome.go_live_generate_action)}
        </Button>
        {session?.active ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={pinMut.isPending}
              isLoading={pinMut.isPending}
              pendingLabel={
                (chrome.go_live_pin_pending || "").trim() ||
                softGoLiveGeneratePending(chrome.go_live_generate_pending)
              }
              onClick={onPin}
            >
              {softGoLivePinAction(chrome.go_live_pin_action)}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={revokeMut.isPending}
              isLoading={revokeMut.isPending}
              pendingLabel={softGoLiveRevokePending(chrome.go_live_revoke_pending)}
              onClick={onRevoke}
            >
              {softGoLiveRevokeAction(chrome.go_live_revoke_action)}
            </Button>
          </>
        ) : null}
      </div>

      {hasCore ? (
        <div className="space-y-4">
          {expiresAt ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {softGoLiveExpiresLabel(chrome.go_live_expires_label)}:{" "}
              {new Date(expiresAt).toLocaleString()}
            </p>
          ) : null}
          <LinkBlock
            label={softGoLiveBoardLinkLabel(chrome.go_live_board_link_label)}
            url={boardUrl}
            hint={softGoLiveObsBoardHint(chrome.go_live_obs_board_hint)}
            copyLabel={softGoLiveCopyBoardAction(chrome.go_live_copy_board_action)}
            copiedBlurb={copiedBlurb}
            onCopy={() => copyText(boardUrl, copyFail)}
          />
          <LinkBlock
            label={softGoLiveOverlayLinkLabel(chrome.go_live_overlay_link_label)}
            url={overlayUrl}
            hint={softGoLiveObsOverlayHint(chrome.go_live_obs_overlay_hint)}
            copyLabel={softGoLiveCopyOverlayAction(chrome.go_live_copy_overlay_action)}
            copiedBlurb={copiedBlurb}
            onCopy={() => copyText(overlayUrl, copyFail)}
          />

          {hasPacks ? (
            <div className="space-y-4 border-t border-[var(--dama-border)] pt-4">
              <div>
                <p className="text-sm font-medium">
                  {softGoLivePacksSectionTitle(chrome.go_live_packs_section_title)}
                </p>
                <p className="mt-1 text-xs text-[var(--dama-muted)]">
                  {softGoLivePacksSectionBlurb(chrome.go_live_packs_section_blurb)}
                </p>
              </div>
              {chatUrl ? (
                <LinkBlock
                  label={softGoLiveChatLinkLabel(chrome.go_live_chat_link_label)}
                  url={chatUrl}
                  hint={softGoLiveObsChatHint(chrome.go_live_obs_chat_hint)}
                  copyLabel={softGoLiveCopyChatAction(chrome.go_live_copy_chat_action)}
                  copiedBlurb={copiedBlurb}
                  onCopy={() => copyText(chatUrl, copyFail)}
                />
              ) : null}
              {voteUrl ? (
                <LinkBlock
                  label={softGoLiveVoteLinkLabel(chrome.go_live_vote_link_label)}
                  url={voteUrl}
                  hint={softGoLiveObsVoteHint(chrome.go_live_obs_vote_hint)}
                  copyLabel={softGoLiveCopyVoteAction(chrome.go_live_copy_vote_action)}
                  copiedBlurb={copiedBlurb}
                  onCopy={() => copyText(voteUrl, copyFail)}
                />
              ) : null}
              {tickerUrl ? (
                <LinkBlock
                  label={softGoLiveTickerLinkLabel(chrome.go_live_ticker_link_label)}
                  url={tickerUrl}
                  hint={softGoLiveObsTickerHint(chrome.go_live_obs_ticker_hint)}
                  copyLabel={softGoLiveCopyTickerAction(chrome.go_live_copy_ticker_action)}
                  copiedBlurb={copiedBlurb}
                  onCopy={() => copyText(tickerUrl, copyFail)}
                />
              ) : null}
              {intermissionUrl ? (
                <LinkBlock
                  label={softGoLiveIntermissionLinkLabel(chrome.go_live_intermission_link_label)}
                  url={intermissionUrl}
                  hint={softGoLiveObsIntermissionHint(chrome.go_live_obs_intermission_hint)}
                  copyLabel={softGoLiveCopyIntermissionAction(
                    chrome.go_live_copy_intermission_action,
                  )}
                  copiedBlurb={copiedBlurb}
                  onCopy={() => copyText(intermissionUrl, copyFail)}
                />
              ) : null}
              {directorUrl ? (
                <LinkBlock
                  label={softGoLiveDirectorLinkLabel(chrome.go_live_director_link_label)}
                  url={directorUrl}
                  hint={softGoLiveObsDirectorHint(chrome.go_live_obs_director_hint)}
                  copyLabel={softGoLiveCopyDirectorAction(chrome.go_live_copy_director_action)}
                  copiedBlurb={copiedBlurb}
                  onCopy={() => copyText(directorUrl, copyFail)}
                />
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[var(--dama-muted)]">
              {softGoLivePacksRegenerateBlurb(chrome.go_live_packs_regenerate_blurb)}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-[var(--dama-muted)]">
          {softGoLiveInactiveBlurb(chrome.go_live_inactive_blurb)}
        </p>
      )}
    </div>
  );
}
