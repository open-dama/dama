"use client";

import {
  CampaignDecimalInput,
  CampaignIntegerInput,
} from "@/components/campaign/CupCampaignNumberInputs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CupCampaignSettingsPageSkeleton } from "@/components/ui/shimmer-skeletons";
import { useConsoleNavQuery } from "@/hooks/query/useConsoleNavQuery";
import { authHeaders, restClient } from "@/lib/api";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Settings = {
  pass_code_length: number;
  pass_code_alphabet: string;
  pass_code_group: number;
  qr_filename_prefix: string;
  community_prize_commission_percent: number;
  official_prize_commission_percent: number;
};

type SettingsDraft = {
  pass_code_length: string;
  pass_code_alphabet: string;
  pass_code_group: string;
  qr_filename_prefix: string;
  community_prize_commission_percent: string;
  official_prize_commission_percent: string;
};

function settingsDraftFrom(settings: Settings): SettingsDraft {
  return {
    pass_code_length: String(settings.pass_code_length),
    pass_code_alphabet: settings.pass_code_alphabet,
    pass_code_group: String(settings.pass_code_group),
    qr_filename_prefix: settings.qr_filename_prefix,
    community_prize_commission_percent: String(settings.community_prize_commission_percent),
    official_prize_commission_percent: String(settings.official_prize_commission_percent),
  };
}

function parseSettingsDraft(draft: SettingsDraft): Settings | null {
  const passCodeLength = Number(draft.pass_code_length.trim());
  const passCodeGroup = Number(draft.pass_code_group.trim());
  const communityPct = Number(draft.community_prize_commission_percent.trim());
  const officialPct = Number(draft.official_prize_commission_percent.trim());
  if (
    !draft.pass_code_length.trim() ||
    !Number.isFinite(passCodeLength) ||
    !draft.pass_code_group.trim() ||
    !Number.isFinite(passCodeGroup) ||
    !draft.community_prize_commission_percent.trim() ||
    !Number.isFinite(communityPct) ||
    !draft.official_prize_commission_percent.trim() ||
    !Number.isFinite(officialPct) ||
    !draft.pass_code_alphabet.trim() ||
    !draft.qr_filename_prefix.trim()
  ) {
    return null;
  }
  return {
    pass_code_length: passCodeLength,
    pass_code_alphabet: draft.pass_code_alphabet,
    pass_code_group: passCodeGroup,
    qr_filename_prefix: draft.qr_filename_prefix,
    community_prize_commission_percent: communityPct,
    official_prize_commission_percent: officialPct,
  };
}

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function consoleHrefById(
  nav: { sections?: { items?: { id?: string; href?: string }[] }[] } | undefined,
  id: string,
): string {
  for (const section of nav?.sections ?? []) {
    for (const item of section.items ?? []) {
      if ((item.id || "").trim() === id) return (item.href || "").trim();
    }
  }
  return "";
}

export default function CupCampaignSettingsPage() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  const [settings, setSettings] = useState<SettingsDraft | null>(null);
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const query = useQuery({
    queryKey: ["console-cup-campaign-settings", token ?? ""],
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{ settings: Settings; chrome: Chrome }>(
        "/console/cup-campaigns/settings",
        { headers: authHeaders(token) },
      );
      return data;
    },
  });
  const chrome = query.data?.chrome || chromeQuery.data;
  const navQuery = useConsoleNavQuery(Boolean(token));
  const flagsHref = consoleHrefById(navQuery.data, "feature-flags");
  const form = settings || (query.data?.settings ? settingsDraftFrom(query.data.settings) : null);
  const save = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const parsed = parseSettingsDraft(form);
      if (!parsed) throw new Error("save_failed");
      await restClient.put("/console/cup-campaigns/settings", parsed, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setSettings(null);
      await invalidateCupCampaign(qc);
      const msg = label(chrome, "saved");
      if (msg) toast.success(msg);
    },
    onError: (err) => {
      const key =
        err && typeof err === "object" && "errorKey" in err
          ? String((err as { errorKey?: string }).errorKey || "").trim()
          : err instanceof Error
            ? err.message.trim()
            : "";
      const msg = key ? label(chrome, key) : "";
      if (msg) toast.error(msg);
    },
  });

  if (
    (query.isLoading && !query.data) ||
    (chromeQuery.isLoading && !chromeQuery.data && !query.data)
  ) {
    return <CupCampaignSettingsPageSkeleton />;
  }
  if (
    query.isError ||
    chromeQuery.isError ||
    !chrome ||
    !label(chrome, "settings_page_title") ||
    !form
  ) {
    const msg = label(chrome, "load_failed");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold tracking-tight">
        {label(chrome, "settings_page_title")}
      </h1>
      {label(chrome, "flags_settings_blurb") ? (
        <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "flags_settings_blurb")}</p>
      ) : null}
      {flagsHref && label(chrome, "flags_open_action") ? (
        <Button asChild variant="outline" size="sm">
          <Link href={flagsHref}>{label(chrome, "flags_open_action")}</Link>
        </Button>
      ) : null}
      <section className="grid gap-3 rounded-lg border border-[var(--dama-border)] p-4 md:grid-cols-2">
        <Field
          id="pass-len"
          label={label(chrome, "settings_pass_length")}
          description={label(chrome, "settings_pass_length_blurb") || undefined}
          descriptionWrap
        >
          <CampaignIntegerInput
            chrome={chrome}
            id="pass-len"
            min={1}
            placeholder={label(chrome, "settings_pass_length_placeholder")}
            value={form.pass_code_length.trim() ? Number(form.pass_code_length) : null}
            onValueChange={(next) =>
              setSettings({ ...form, pass_code_length: next == null ? "" : String(next) })
            }
          />
        </Field>
        <Field
          id="pass-alpha"
          label={label(chrome, "settings_pass_alphabet")}
          description={label(chrome, "settings_pass_alphabet_blurb") || undefined}
          descriptionWrap
        >
          <Input
            id="pass-alpha"
            autoComplete="off"
            spellCheck={false}
            placeholder={label(chrome, "settings_pass_alphabet_placeholder")}
            value={form.pass_code_alphabet}
            onChange={(e) => setSettings({ ...form, pass_code_alphabet: e.target.value })}
          />
        </Field>
        <Field
          id="pass-group"
          label={label(chrome, "settings_pass_group")}
          description={label(chrome, "settings_pass_group_blurb") || undefined}
          descriptionWrap
        >
          <CampaignIntegerInput
            chrome={chrome}
            id="pass-group"
            min={1}
            placeholder={label(chrome, "settings_pass_group_placeholder")}
            value={form.pass_code_group.trim() ? Number(form.pass_code_group) : null}
            onValueChange={(next) =>
              setSettings({ ...form, pass_code_group: next == null ? "" : String(next) })
            }
          />
        </Field>
        <Field
          id="qr-prefix"
          label={label(chrome, "settings_qr_prefix")}
          description={label(chrome, "settings_qr_prefix_blurb") || undefined}
          descriptionWrap
        >
          <Input
            id="qr-prefix"
            autoComplete="off"
            spellCheck={false}
            placeholder={label(chrome, "settings_qr_prefix_placeholder")}
            value={form.qr_filename_prefix}
            onChange={(e) => setSettings({ ...form, qr_filename_prefix: e.target.value })}
          />
        </Field>
        <Field
          id="comm-community"
          label={label(chrome, "settings_community_commission")}
          description={label(chrome, "settings_community_commission_blurb") || undefined}
          descriptionWrap
        >
          <CampaignDecimalInput
            chrome={chrome}
            id="comm-community"
            min={0}
            placeholder={label(chrome, "settings_community_commission_placeholder")}
            value={
              form.community_prize_commission_percent.trim()
                ? Number(form.community_prize_commission_percent)
                : null
            }
            onValueChange={(next) =>
              setSettings({
                ...form,
                community_prize_commission_percent: next == null ? "" : String(next),
              })
            }
          />
        </Field>
        <Field
          id="comm-official"
          label={label(chrome, "settings_official_commission")}
          description={label(chrome, "settings_official_commission_blurb") || undefined}
          descriptionWrap
        >
          <CampaignDecimalInput
            chrome={chrome}
            id="comm-official"
            min={0}
            placeholder={label(chrome, "settings_official_commission_placeholder")}
            value={
              form.official_prize_commission_percent.trim()
                ? Number(form.official_prize_commission_percent)
                : null
            }
            onValueChange={(next) =>
              setSettings({
                ...form,
                official_prize_commission_percent: next == null ? "" : String(next),
              })
            }
          />
        </Field>
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          isLoading={save.isPending && Boolean(label(chrome, "save_pending"))}
          pendingLabel={label(chrome, "save_pending") || undefined}
        >
          {label(chrome, "save_action")}
        </Button>
      </section>
    </div>
  );
}
