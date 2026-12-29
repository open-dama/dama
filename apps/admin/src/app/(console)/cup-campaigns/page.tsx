"use client";

import { CupCampaignWorkspace } from "@/components/campaign/CupCampaignWorkspace";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authHeaders, restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Campaign = {
  id: string;
  entity_kind: string;
  entity_id: string;
  enabled: boolean;
  sponsor_name?: string;
};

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

function passErrorMessage(err: unknown, chrome: Chrome | undefined, fallback: string): string {
  const key =
    err && typeof err === "object" && "errorKey" in err
      ? String((err as { errorKey?: string }).errorKey || "").trim()
      : "";
  return (key && label(chrome, key)) || label(chrome, fallback);
}

function CupCampaignsInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const qc = useQueryClient();
  const [lookup, setLookup] = useState("");
  const [found, setFound] = useState("");
  const [foundCode, setFoundCode] = useState("");
  const [foundStatus, setFoundStatus] = useState("");
  const [reverseReason, setReverseReason] = useState("");

  const query = useQuery({
    queryKey: ["console-cup-campaigns", token ?? ""],
    enabled: Boolean(token),
    queryFn: async () => {
      const { data } = await restClient.get<{
        campaigns: Campaign[];
        settings: Settings;
        chrome: Chrome;
      }>("/console/cup-campaigns", { headers: authHeaders(token) });
      return data;
    },
  });

  const [settings, setSettings] = useState<SettingsDraft | null>(null);
  const form = settings || (query.data?.settings ? settingsDraftFrom(query.data.settings) : null);

  const save = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const parsed = parseSettingsDraft(form);
      if (!parsed) {
        throw new Error("save_failed");
      }
      await restClient.put("/console/cup-campaigns/settings", parsed, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setSettings(null);
      await qc.invalidateQueries({ queryKey: ["console-cup-campaigns"] });
    },
    onError: () => {
      const msg = label(query.data?.chrome, "save_failed");
      if (msg) toast.error(msg);
    },
  });

  const chrome = query.data?.chrome;
  if (
    !chrome ||
    !label(chrome, "admin_nav") ||
    !label(chrome, "settings_pass_length") ||
    !label(chrome, "lookup_title")
  ) {
    return null;
  }

  const entityKind = kind === "tournament" || kind === "event" ? kind : null;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold tracking-tight">{label(chrome, "admin_nav")}</h1>
      {form ? (
        <section className="grid gap-3 rounded-lg border border-[var(--dama-border)] p-4 md:grid-cols-2">
          <Field id="pass-len" label={label(chrome, "settings_pass_length")}>
            <Input
              id="pass-len"
              value={form.pass_code_length}
              onChange={(e) =>
                setSettings({
                  ...form,
                  pass_code_length: e.target.value,
                })
              }
            />
          </Field>
          <Field id="pass-alpha" label={label(chrome, "settings_pass_alphabet")}>
            <Input
              id="pass-alpha"
              value={form.pass_code_alphabet}
              onChange={(e) => setSettings({ ...form, pass_code_alphabet: e.target.value })}
            />
          </Field>
          <Field id="pass-group" label={label(chrome, "settings_pass_group")}>
            <Input
              id="pass-group"
              value={form.pass_code_group}
              onChange={(e) =>
                setSettings({
                  ...form,
                  pass_code_group: e.target.value,
                })
              }
            />
          </Field>
          <Field id="qr-prefix" label={label(chrome, "settings_qr_prefix")}>
            <Input
              id="qr-prefix"
              value={form.qr_filename_prefix}
              onChange={(e) => setSettings({ ...form, qr_filename_prefix: e.target.value })}
            />
          </Field>
          <Field id="comm-community" label={label(chrome, "settings_community_commission")}>
            <Input
              id="comm-community"
              value={form.community_prize_commission_percent}
              onChange={(e) =>
                setSettings({
                  ...form,
                  community_prize_commission_percent: e.target.value,
                })
              }
            />
          </Field>
          <Field id="comm-official" label={label(chrome, "settings_official_commission")}>
            <Input
              id="comm-official"
              value={form.official_prize_commission_percent}
              onChange={(e) =>
                setSettings({
                  ...form,
                  official_prize_commission_percent: e.target.value,
                })
              }
            />
          </Field>
          <Button onClick={() => save.mutate()}>{label(chrome, "save_action")}</Button>
        </section>
      ) : null}

      <section className="space-y-2 rounded-lg border border-[var(--dama-border)] p-4">
        <h2 className="font-semibold">{label(chrome, "lookup_title")}</h2>
        <div className="flex gap-2">
          <Input value={lookup} onChange={(e) => setLookup(e.target.value)} />
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { data } = await restClient.get<{
                  pass: { title?: string; status?: string; code?: string };
                }>("/cup-campaigns/passes/lookup", {
                  headers: authHeaders(token),
                  params: { code: lookup },
                });
                setFound(
                  label(chrome, "meta_separator")
                    ? [
                        data.pass.title,
                        data.pass.status === "used"
                          ? label(chrome, "pass_used")
                          : data.pass.status === "expired"
                            ? label(chrome, "pass_expired")
                            : data.pass.status === "active"
                              ? label(chrome, "pass_active")
                              : "",
                        data.pass.code,
                      ]
                        .filter(Boolean)
                        .join(label(chrome, "meta_separator"))
                    : "",
                );
                setFoundCode((data.pass.code || "").trim());
                setFoundStatus((data.pass.status || "").trim());
              } catch (err) {
                setFound("");
                setFoundCode("");
                setFoundStatus("");
                const msg = passErrorMessage(err, chrome, "redeem_missing");
                if (msg) toast.error(msg);
              }
            }}
          >
            {label(chrome, "redeem_lookup")}
          </Button>
          <Button
            disabled={foundCode !== lookup.trim() || foundStatus !== "active"}
            onClick={async () => {
              if (foundCode !== lookup.trim() || foundStatus !== "active") {
                const msg = label(chrome, "redeem_missing");
                if (msg) toast.error(msg);
                return;
              }
              try {
                await restClient.post(
                  "/cup-campaigns/passes/redeem",
                  { code: lookup },
                  { headers: authHeaders(token) },
                );
                const msg = label(chrome, "redeem_ok");
                if (msg) toast.success(msg);
                setFound("");
                setFoundCode("");
                setFoundStatus("");
                await qc.invalidateQueries({ queryKey: ["console-cup-campaigns"] });
              } catch (err) {
                const msg = passErrorMessage(err, chrome, "redeem_used");
                if (msg) toast.error(msg);
              }
            }}
          >
            {label(chrome, "redeem_confirm")}
          </Button>
          {label(chrome, "expire_action") ? (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await restClient.post(
                    "/cup-campaigns/passes/expire",
                    { code: lookup },
                    { headers: authHeaders(token) },
                  );
                  const msg = label(chrome, "expire_ok");
                  if (msg) toast.success(msg);
                  await qc.invalidateQueries({ queryKey: ["console-cup-campaigns"] });
                } catch (err) {
                  const msg = passErrorMessage(err, chrome, "save_failed");
                  if (msg) toast.error(msg);
                }
              }}
            >
              {label(chrome, "expire_action")}
            </Button>
          ) : null}
        </div>
        {label(chrome, "reverse_action") ? (
          <div className="flex gap-2">
            <Input
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder={label(chrome, "reverse_reason_label")}
            />
            <Button
              variant="outline"
              disabled={!reverseReason.trim()}
              onClick={async () => {
                if (!reverseReason.trim()) return;
                try {
                  await restClient.post(
                    "/cup-campaigns/passes/reverse",
                    { code: lookup, reason: reverseReason },
                    { headers: authHeaders(token) },
                  );
                  const msg = label(chrome, "reverse_ok");
                  if (msg) toast.success(msg);
                  setReverseReason("");
                  await qc.invalidateQueries({ queryKey: ["console-cup-campaigns"] });
                } catch (err) {
                  const msg = passErrorMessage(err, chrome, "save_failed");
                  if (msg) toast.error(msg);
                }
              }}
            >
              {label(chrome, "reverse_action")}
            </Button>
          </div>
        ) : null}
        {found ? <p className="text-sm">{found}</p> : null}
      </section>

      {entityKind && id ? (
        <CupCampaignWorkspace token={token} entityKind={entityKind} entityId={id} />
      ) : null}

      <ul className="space-y-2">
        {(query.data?.campaigns || []).map((camp) => (
          <li
            key={camp.id}
            className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
          >
            <Link
              className="text-[var(--dama-gold)] underline"
              href={`/cup-campaigns?kind=${encodeURIComponent(camp.entity_kind)}&id=${encodeURIComponent(camp.entity_id)}`}
            >
              {label(chrome, "meta_separator")
                ? [
                    camp.entity_kind === "tournament"
                      ? label(chrome, "entity_kind_tournament")
                      : camp.entity_kind === "event"
                        ? label(chrome, "entity_kind_event")
                        : "",
                    camp.sponsor_name,
                    camp.enabled ? label(chrome, "setup_enabled") : label(chrome, "campaign_off"),
                  ]
                    .filter(Boolean)
                    .join(label(chrome, "meta_separator"))
                : ""}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CupCampaignsPage() {
  return (
    <Suspense fallback={null}>
      <CupCampaignsInner />
    </Suspense>
  );
}
