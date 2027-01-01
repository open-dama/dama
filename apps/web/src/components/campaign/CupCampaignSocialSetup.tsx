"use client";

import { CampaignIntegerInput } from "@/components/campaign/CupCampaignNumberInputs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authHeaders, restClient } from "@/lib/api";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type SocialLink = {
  id?: string;
  platform_key: string;
  name: string;
  url: string;
  points?: number | null;
  active?: boolean;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export function CupCampaignSocialSetup({
  token,
  entityKind,
  entityId,
  chrome,
  links,
}: {
  token?: string | null;
  entityKind: string;
  entityId: string;
  chrome?: Chrome;
  links?: SocialLink[];
}) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<SocialLink>({
    platform_key: "",
    name: "",
    url: "",
    points: null,
    active: true,
  });
  const save = useMutation({
    mutationFn: async () => {
      await restClient.put(
        `/cup-campaigns/${entityKind}/${entityId}/social`,
        {
          platform_key: draft.platform_key,
          name: draft.name,
          url: draft.url,
          points: typeof draft.points === "number" ? draft.points : 0,
          active: draft.active !== false,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setDraft({ platform_key: "", name: "", url: "", points: null, active: true });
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
      await invalidateCupCampaign(qc);
    },
  });
  if (!label(chrome, "social_setup_title")) return null;
  return (
    <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
      <h3 className="text-sm font-semibold">{label(chrome, "social_setup_title")}</h3>
      {label(chrome, "social_setup_blurb") ? (
        <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "social_setup_blurb")}</p>
      ) : null}
      {(links || []).length === 0 && label(chrome, "social_empty") ? (
        <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "social_empty")}</p>
      ) : (
        <ul className="space-y-2">
          {(links || []).map((link) => (
            <li
              key={link.id || link.platform_key}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <span>
                {link.name} · {link.points ?? 0}
              </span>
              {link.id && label(chrome, "social_remove") ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={remove.isPending}
                  isLoading={
                    remove.isPending &&
                    remove.variables === (link.id || "") &&
                    Boolean(label(chrome, "social_remove_pending"))
                  }
                  pendingLabel={label(chrome, "social_remove_pending") || undefined}
                  onClick={() => remove.mutate(link.id || "")}
                >
                  {label(chrome, "social_remove")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="social-platform" label={label(chrome, "social_platform_label")}>
          <Input
            id="social-platform"
            placeholder={label(chrome, "social_platform_placeholder")}
            value={draft.platform_key}
            onChange={(e) => setDraft((d) => ({ ...d, platform_key: e.target.value }))}
          />
        </Field>
        <Field id="social-name" label={label(chrome, "social_name_label")}>
          <Input
            id="social-name"
            placeholder={label(chrome, "social_name_placeholder")}
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
        </Field>
        <Field id="social-url" label={label(chrome, "social_url_label")}>
          <Input
            id="social-url"
            placeholder={label(chrome, "social_url_placeholder")}
            value={draft.url}
            onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))}
          />
        </Field>
        <Field id="social-points" label={label(chrome, "social_points_label")}>
          <CampaignIntegerInput
            id="social-points"
            placeholder={label(chrome, "social_points_placeholder")}
            value={draft.points}
            onValueChange={(next) => setDraft((d) => ({ ...d, points: next }))}
          />
        </Field>
      </div>
      {label(chrome, "social_active_label") ? (
        <label htmlFor="social-active" className="flex items-center gap-2 text-sm">
          <Checkbox
            id="social-active"
            checked={draft.active !== false}
            onCheckedChange={(v) => setDraft((d) => ({ ...d, active: v === true }))}
          />
          {label(chrome, "social_active_label")}
        </label>
      ) : null}
      {label(chrome, "social_save") ? (
        <Button
          size="sm"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          isLoading={save.isPending && Boolean(label(chrome, "social_save_pending"))}
          pendingLabel={label(chrome, "social_save_pending") || undefined}
        >
          {label(chrome, "social_save")}
        </Button>
      ) : null}
    </section>
  );
}
