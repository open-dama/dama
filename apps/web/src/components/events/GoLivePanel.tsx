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
  softGoLiveCopyBoardAction,
  softGoLiveCopyOverlayAction,
  softGoLiveDisabledBlurb,
  softGoLiveExpiresLabel,
  softGoLiveGenerateAction,
  softGoLiveGeneratePending,
  softGoLiveInactiveBlurb,
  softGoLiveNoLiveMatchBlurb,
  softGoLiveObsBoardHint,
  softGoLiveObsOverlayHint,
  softGoLiveOverlayLinkLabel,
  softGoLivePinAction,
  softGoLiveRevokeAction,
  softGoLiveRevokePending,
  softGoLiveSelectMatchAuto,
  softGoLiveSelectMatchLabel,
  softGoLiveTitle,
  softGoLiveVerifyRequiredBlurb,
  softGoLiveYoutubeChecklistTitle,
  softGoLiveYoutubeStep1,
  softGoLiveYoutubeStep2,
  softGoLiveYoutubeStep3,
  softGoLiveYoutubeStep4,
} from "@/lib/go-live-chrome-soft";
import type { EventsOrganizerChrome } from "@/types/events-organizer-chrome";
import type { HostedBracketMatch } from "@/types/events";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Props = {
  eventId: string;
  token: string;
  chrome: EventsOrganizerChrome;
  liveMatches: HostedBracketMatch[];
  goLiveFlagOn: boolean;
};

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

  const copyText = async (text: string, failMsg: string) => {
    const next = (text || "").trim();
    if (!next) {
      toast.error(failMsg);
      return;
    }
    try {
      await navigator.clipboard.writeText(next);
      toast.success((chrome.copied_blurb || "").trim() || "Copied");
    } catch {
      toast.error(failMsg);
    }
  };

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

      {session?.active && session.board_url && session.overlay_url ? (
        <div className="space-y-4">
          <p className="text-xs text-[var(--dama-muted)]">
            {softGoLiveExpiresLabel(chrome.go_live_expires_label)}:{" "}
            {new Date(session.expires_at).toLocaleString()}
          </p>
          <div className="space-y-2">
            <p className="text-sm font-medium">
              {softGoLiveBoardLinkLabel(chrome.go_live_board_link_label)}
            </p>
            <p className="break-all rounded-md border border-[var(--dama-border)] bg-[var(--dama-bg)] px-3 py-2 font-mono text-xs">
              {session.board_url}
            </p>
            <p className="text-xs text-[var(--dama-muted)]">
              {softGoLiveObsBoardHint(chrome.go_live_obs_board_hint)}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyText(session.board_url || "", copyFail)}
            >
              {softGoLiveCopyBoardAction(chrome.go_live_copy_board_action)}
            </Button>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">
              {softGoLiveOverlayLinkLabel(chrome.go_live_overlay_link_label)}
            </p>
            <p className="break-all rounded-md border border-[var(--dama-border)] bg-[var(--dama-bg)] px-3 py-2 font-mono text-xs">
              {session.overlay_url}
            </p>
            <p className="text-xs text-[var(--dama-muted)]">
              {softGoLiveObsOverlayHint(chrome.go_live_obs_overlay_hint)}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyText(session.overlay_url || "", copyFail)}
            >
              {softGoLiveCopyOverlayAction(chrome.go_live_copy_overlay_action)}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--dama-muted)]">
          {softGoLiveInactiveBlurb(chrome.go_live_inactive_blurb)}
        </p>
      )}
    </div>
  );
}
