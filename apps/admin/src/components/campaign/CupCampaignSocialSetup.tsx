"use client";

import { CampaignIntegerInput } from "@/components/campaign/CupCampaignNumberInputs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CupCampaignSocialSkeleton } from "@/components/ui/shimmer-skeletons";
import { SkipPagination, type SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { isApiClientError } from "@/lib/api-client-error";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { type ClientSkipLabels, buildClientSkipMeta } from "@/lib/skip-pagination";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  Facebook,
  Globe,
  Instagram,
  Linkedin,
  MessageCircle,
  Music2,
  Plus,
  Send,
  Trash2,
  Twitter,
  Youtube,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type SocialLink = {
  id?: string;
  platform_key: string;
  name: string;
  url: string;
  icon?: string;
  points?: number | null;
  active?: boolean;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function socialListStatus(err: unknown): number | undefined {
  if (isApiClientError(err) && typeof err.status === "number") return err.status;
  if (err && typeof err === "object") {
    const status = (err as { status?: unknown }).status;
    if (typeof status === "number") return status;
    const key = String((err as { errorKey?: unknown }).errorKey || "").trim();
    if (key === "http_405") return 405;
    if (key === "http_404") return 404;
  }
  return undefined;
}

function detectSocialIcon(name: string, url: string): string {
  const search = `${name} ${url}`.toLowerCase();
  if (search.includes("instagram")) return "instagram";
  if (search.includes("facebook") || search.includes("fb.com")) return "facebook";
  if (search.includes("twitter") || search.includes("x.com") || search.includes("t.co")) {
    return "twitter";
  }
  if (search.includes("tiktok")) return "tiktok";
  if (search.includes("youtube") || search.includes("youtu.be")) return "youtube";
  if (search.includes("linkedin")) return "linkedin";
  if (search.includes("telegram") || search.includes("t.me")) return "telegram";
  if (search.includes("whatsapp") || search.includes("wa.me")) return "whatsapp";
  if (search.includes("snapchat")) return "snapchat";
  return "";
}

function emptyDraft(): SocialLink {
  return { platform_key: "", name: "", url: "", icon: "", points: null, active: true };
}

function skipLabelsFromMeta(meta: SkipPaginationMeta | undefined): ClientSkipLabels {
  if (!meta) return {};
  return {
    first_action_label: meta.first_action_label,
    prev_action_label: meta.prev_action_label,
    next_action_label: meta.next_action_label,
    last_action_label: meta.last_action_label,
    first_pending_label: meta.first_pending_label,
    prev_pending_label: meta.prev_pending_label,
    next_pending_label: meta.next_pending_label,
    last_pending_label: meta.last_pending_label,
    skip_to_label: meta.skip_to_label,
    skip_to_action_label: meta.skip_to_action_label,
    skip_to_pending_label: meta.skip_to_pending_label,
    skip_to_invalid: meta.skip_to_invalid,
  };
}

function socialPlatformKey(row: SocialLink): string {
  const current = (row.platform_key || "").trim();
  if (current) return current;
  const detected = detectSocialIcon(row.name, row.url);
  if (detected) return detected;
  return (row.name || "").trim().toLowerCase().replaceAll(" ", "_");
}

function SocialGlyph({ icon }: { icon: string }) {
  const cls = "h-4 w-4";
  switch (icon) {
    case "instagram":
      return <Instagram className={cls} aria-hidden />;
    case "facebook":
      return <Facebook className={cls} aria-hidden />;
    case "twitter":
      return <Twitter className={cls} aria-hidden />;
    case "tiktok":
      return <Music2 className={cls} aria-hidden />;
    case "youtube":
      return <Youtube className={cls} aria-hidden />;
    case "linkedin":
      return <Linkedin className={cls} aria-hidden />;
    case "telegram":
      return <Send className={cls} aria-hidden />;
    case "whatsapp":
      return <MessageCircle className={cls} aria-hidden />;
    default:
      return <Globe className={cls} aria-hidden />;
  }
}

export function CupCampaignSocialSetup({
  token,
  entityKind,
  entityId,
  chrome,
  seedSocial,
}: {
  token?: string | null;
  entityKind: string;
  entityId: string;
  chrome?: Chrome;
  seedSocial?: SocialLink[];
}) {
  const qc = useQueryClient();
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const [skip, setSkip] = useUrlSkip("cup_campaign_social_skip");
  const seeded = Array.isArray(seedSocial) ? seedSocial : [];
  const [rows, setRows] = useState<SocialLink[]>(() =>
    seeded.slice(skip, skip + Math.max(pageSize, 0)),
  );
  const [drafts, setDrafts] = useState<SocialLink[]>([]);
  const [removeId, setRemoveId] = useState("");
  const listQuery = useQuery({
    queryKey: ["cup-campaign-social-paged", token ?? "", entityKind, entityId, skip, pageSize],
    enabled: Boolean(token) && pageSize > 0 && Boolean(label(chrome, "social_setup_title")),
    staleTime: 0,
    refetchOnMount: "always",
    placeholderData: Array.isArray(seedSocial)
      ? { social: seedSocial.slice(skip, skip + pageSize) }
      : undefined,
    queryFn: async () => {
      let manageSocial = seeded;
      try {
        const { data } = await restClient.get<{ social?: SocialLink[] }>(
          `/cup-campaigns/${entityKind}/${entityId}/manage`,
          { headers: authHeaders(token) },
        );
        if (Array.isArray(data.social)) manageSocial = data.social;
      } catch {
        /* keep seed rows if manage is unavailable */
      }
      try {
        const { data } = await restClient.get<{ social: SocialLink[]; meta?: SkipPaginationMeta }>(
          `/cup-campaigns/${entityKind}/${entityId}/social`,
          { headers: authHeaders(token), params: { skip, limit: pageSize } },
        );
        if (Array.isArray(data.social) && (data.social.length > 0 || manageSocial.length === 0)) {
          return data;
        }
      } catch (err) {
        const status = socialListStatus(err);
        if (status === 401) throw err;
      }
      let labels: ClientSkipLabels = {};
      try {
        const paged = await restClient.get<{ meta?: SkipPaginationMeta }>(
          `/cup-campaigns/${entityKind}/${entityId}/passes`,
          { headers: authHeaders(token), params: { skip: 0, limit: pageSize } },
        );
        labels = skipLabelsFromMeta(paged.data.meta);
      } catch {
        /* keep rows even if pass pagination labels are unavailable */
      }
      return {
        social: manageSocial.slice(skip, skip + pageSize),
        meta: labels.next_action_label
          ? buildClientSkipMeta(manageSocial.length, skip, pageSize, labels)
          : undefined,
      };
    },
  });
  useEffect(() => {
    if (Array.isArray(listQuery.data?.social) && listQuery.data.social.length > 0) {
      setRows(listQuery.data.social);
      return;
    }
    if (Array.isArray(seedSocial) && seedSocial.length > 0) {
      setRows(seedSocial.slice(skip, skip + pageSize));
      return;
    }
    if (Array.isArray(listQuery.data?.social)) {
      setRows(listQuery.data.social);
    }
  }, [listQuery.data, seedSocial, skip, pageSize]);

  const save = useMutation({
    mutationFn: async (row: SocialLink) => {
      await restClient.put(
        `/cup-campaigns/${entityKind}/${entityId}/social`,
        {
          id: row.id,
          platform_key: socialPlatformKey(row),
          name: row.name,
          url: row.url,
          icon: row.icon || detectSocialIcon(row.name, row.url),
          points: typeof row.points === "number" ? row.points : 0,
          active: row.active !== false,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setDrafts([]);
      const msg = label(chrome, "social_saved");
      if (msg) toast.success(msg);
      await invalidateCupCampaign(qc);
    },
    onError: () => {
      const msg = label(chrome, "err_social_invalid");
      if (msg) toast.error(msg);
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await restClient.delete(`/cup-campaigns/${entityKind}/${entityId}/social/${id}`, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setRemoveId("");
      await invalidateCupCampaign(qc);
    },
  });

  if (!label(chrome, "social_setup_title")) return null;
  if (pageSize < 1) return null;
  if (listQuery.isLoading && !listQuery.data && rows.length === 0) {
    return <CupCampaignSocialSkeleton />;
  }
  if (
    listQuery.isError &&
    rows.length === 0 &&
    drafts.length === 0 &&
    !(Array.isArray(seedSocial) && seedSocial.length > 0)
  ) {
    const msg = label(chrome, "load_failed");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  const updateRow = (index: number, patch: Partial<SocialLink>) => {
    setRows((cur) =>
      cur.map((row, i) => {
        if (i !== index) return row;
        const next = { ...row, ...patch };
        if (patch.name != null || patch.url != null || patch.platform_key != null) {
          next.icon = detectSocialIcon(next.name || next.platform_key, next.url);
          if (!next.platform_key.trim()) next.platform_key = socialPlatformKey(next);
        }
        return next;
      }),
    );
  };
  const updateDraft = (index: number, patch: Partial<SocialLink>) => {
    setDrafts((cur) =>
      cur.map((row, i) => {
        if (i !== index) return row;
        const next = { ...row, ...patch };
        if (patch.name != null || patch.url != null || patch.platform_key != null) {
          next.icon = detectSocialIcon(next.name || next.platform_key, next.url);
          if (!next.platform_key.trim()) next.platform_key = socialPlatformKey(next);
        }
        return next;
      }),
    );
  };

  const renderEditor = (row: SocialLink, index: number, opts: { draft?: boolean; key: string }) => (
    <div
      key={opts.key}
      className="grid grid-cols-1 items-end gap-3 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-surface)] p-4 md:grid-cols-12"
    >
      {!opts.draft ? (
        <div className="flex items-center gap-3 md:col-span-12">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--dama-border)] bg-[var(--dama-panel)] text-[var(--dama-muted)]">
            <SocialGlyph icon={row.icon || detectSocialIcon(row.name, row.url)} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {row.name || row.platform_key || label(chrome, "social_name_label")}
            </p>
            {row.url ? (
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-xs text-[var(--dama-muted)] hover:underline"
              >
                {row.url}
              </a>
            ) : null}
          </div>
          {row.url ? (
            <a
              href={row.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[var(--dama-muted)] hover:text-[var(--dama-text)]"
              title={row.url}
              aria-label={row.url}
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          ) : null}
        </div>
      ) : null}
      <Field
        id={`social-name-${opts.key}`}
        label={label(chrome, "social_name_label")}
        description={label(chrome, "social_name_blurb") || undefined}
        descriptionWrap
        className="md:col-span-3"
      >
        <Input
          id={`social-name-${opts.key}`}
          placeholder={label(chrome, "social_name_placeholder")}
          value={row.name}
          onChange={(e) =>
            opts.draft
              ? updateDraft(index, { name: e.target.value })
              : updateRow(index, { name: e.target.value })
          }
        />
      </Field>
      {label(chrome, "social_icon_label") ? (
        <Field
          id={`social-icon-${opts.key}`}
          label={label(chrome, "social_icon_label")}
          description={label(chrome, "social_icon_blurb") || undefined}
          descriptionWrap
          className="md:col-span-3"
        >
          <div className="relative">
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dama-muted)]">
              <SocialGlyph icon={row.icon || detectSocialIcon(row.name, row.url)} />
            </div>
            <Input
              id={`social-icon-${opts.key}`}
              className="pl-9"
              placeholder={label(chrome, "social_icon_placeholder")}
              value={row.icon || ""}
              readOnly
              disabled
            />
          </div>
        </Field>
      ) : null}
      <Field
        id={`social-url-${opts.key}`}
        label={label(chrome, "social_url_label")}
        description={label(chrome, "social_url_blurb") || undefined}
        descriptionWrap
        className="md:col-span-5"
      >
        <div className="relative">
          <ExternalLink
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dama-muted)]"
            aria-hidden
          />
          <Input
            id={`social-url-${opts.key}`}
            className="pl-9"
            placeholder={label(chrome, "social_url_placeholder")}
            value={row.url}
            onChange={(e) =>
              opts.draft
                ? updateDraft(index, { url: e.target.value })
                : updateRow(index, { url: e.target.value })
            }
          />
        </div>
      </Field>
      <div className="flex items-end justify-end md:col-span-1">
        {opts.draft ? (
          label(chrome, "cancel_action") ? (
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="h-10 w-10"
              aria-label={label(chrome, "cancel_action")}
              title={label(chrome, "cancel_action")}
              onClick={() => setDrafts((cur) => cur.filter((_, i) => i !== index))}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          ) : null
        ) : row.id && label(chrome, "social_remove") ? (
          <Button
            type="button"
            size="icon"
            variant="destructive"
            className="h-10 w-10"
            aria-label={label(chrome, "social_remove")}
            title={label(chrome, "social_remove")}
            disabled={remove.isPending}
            onClick={() => setRemoveId(row.id || "")}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        ) : null}
      </div>
      <Field
        id={`social-platform-${opts.key}`}
        label={label(chrome, "social_platform_label")}
        description={label(chrome, "social_platform_blurb") || undefined}
        descriptionWrap
        className="md:col-span-4"
      >
        <Input
          id={`social-platform-${opts.key}`}
          placeholder={label(chrome, "social_platform_placeholder")}
          value={row.platform_key}
          onChange={(e) =>
            opts.draft
              ? updateDraft(index, { platform_key: e.target.value })
              : updateRow(index, { platform_key: e.target.value })
          }
        />
      </Field>
      <Field
        id={`social-points-${opts.key}`}
        label={label(chrome, "social_points_label")}
        description={label(chrome, "social_points_blurb") || undefined}
        descriptionWrap
        className="md:col-span-4"
      >
        <CampaignIntegerInput
          chrome={chrome}
          id={`social-points-${opts.key}`}
          placeholder={label(chrome, "social_points_placeholder")}
          value={row.points}
          onValueChange={(next) =>
            opts.draft ? updateDraft(index, { points: next }) : updateRow(index, { points: next })
          }
        />
      </Field>
      {label(chrome, "social_active_label") ? (
        <div className="space-y-1 md:col-span-4">
          <label htmlFor={`social-active-${opts.key}`} className="flex items-center gap-2 text-sm">
            <Checkbox
              id={`social-active-${opts.key}`}
              checked={row.active !== false}
              onCheckedChange={(v) =>
                opts.draft
                  ? updateDraft(index, { active: v === true })
                  : updateRow(index, { active: v === true })
              }
            />
            {label(chrome, "social_active_label")}
          </label>
          {label(chrome, "social_active_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {label(chrome, "social_active_blurb")}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2 md:col-span-12">
        {label(chrome, "social_save") ? (
          <Button
            size="sm"
            onClick={() => save.mutate(row)}
            disabled={save.isPending}
            isLoading={save.isPending && Boolean(label(chrome, "social_save_pending"))}
            pendingLabel={label(chrome, "social_save_pending") || undefined}
          >
            {label(chrome, "social_save")}
          </Button>
        ) : null}
        {label(chrome, "cancel_action") ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (opts.draft) {
                setDrafts((cur) => cur.filter((_, i) => i !== index));
                return;
              }
              setRows(listQuery.data?.social || []);
            }}
          >
            {label(chrome, "cancel_action")}
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{label(chrome, "social_setup_title")}</h3>
          {label(chrome, "social_setup_blurb") ? (
            <p className="text-sm text-[var(--dama-muted)]">
              {label(chrome, "social_setup_blurb")}
            </p>
          ) : null}
        </div>
        {label(chrome, "social_add") ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDrafts((cur) => [...cur, emptyDraft()])}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {label(chrome, "social_add")}
          </Button>
        ) : null}
      </div>
      {rows.length === 0 && drafts.length === 0 && label(chrome, "social_empty") ? (
        <div className="rounded-xl border-2 border-dashed border-[var(--dama-border)] px-4 py-10 text-center">
          <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "social_empty")}</p>
          {label(chrome, "social_setup_blurb") ? (
            <p className="mt-1 text-xs text-[var(--dama-muted)]">
              {label(chrome, "social_setup_blurb")}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((row, index) => (
                <div
                  key={`created-${row.id || row.platform_key || String(index)}`}
                  className="flex items-center gap-3 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-panel)] p-3"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--dama-border)] bg-[var(--dama-surface)] text-[var(--dama-muted)]">
                    <SocialGlyph icon={row.icon || detectSocialIcon(row.name, row.url)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold">
                      {row.name || row.platform_key || label(chrome, "social_name_label")}
                    </p>
                    <p className="truncate text-[10px] text-[var(--dama-muted)]">{row.url}</p>
                  </div>
                  {row.url ? (
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[var(--dama-muted)] hover:text-[var(--dama-text)]"
                      title={row.url}
                      aria-label={row.url}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
          {rows.map((row, index) =>
            renderEditor(row, index, { key: row.id || row.platform_key || String(index) }),
          )}
          {drafts.map((row, index) =>
            renderEditor(row, index, { draft: true, key: `draft-${index}` }),
          )}
        </div>
      )}
      {listQuery.data?.meta ? (
        <SkipPagination
          meta={listQuery.data.meta}
          onPrev={setSkip}
          onNext={setSkip}
          inputId="cup-campaign-social-skip"
        />
      ) : null}
      {label(chrome, "social_remove_confirm") ? (
        <ConfirmDialog
          open={Boolean(removeId)}
          title={label(chrome, "social_remove")}
          description={label(chrome, "social_remove_confirm")}
          cancelLabel={label(chrome, "cancel_action")}
          confirmLabel={label(chrome, "social_remove")}
          pendingLabel={label(chrome, "social_remove_pending") || undefined}
          onConfirm={() => remove.mutate(removeId)}
          isPending={remove.isPending}
          onOpenChange={(open) => {
            if (!open) setRemoveId("");
          }}
          destructive
        />
      ) : null}
    </section>
  );
}
