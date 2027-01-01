"use client";

import { PassQrScannerDialog } from "@/components/campaign/PassQrScannerDialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authHeaders, restClient } from "@/lib/api";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseCupCampaignPassCode } from "@/lib/parse-cup-campaign-pass-code";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Pass = {
  code?: string;
  status?: string;
  title?: string;
};

const CLOSEOUT_REQUIRED = [
  "redeem_closeout_title",
  "redeem_closeout_blurb",
  "redeem_code_label",
  "redeem_scan",
  "redeem_verify",
  "redeem_verifying",
  "redeem_ok",
  "redeem_missing",
  "redeem_used",
  "redeem_expired",
  "err_code",
  "meta_separator",
  "pass_active",
  "pass_used",
  "pass_expired",
  "redeem_scan_title",
  "redeem_scan_blurb",
  "redeem_scan_start",
  "redeem_scan_cancel",
  "redeem_scan_switch",
  "redeem_scan_starting",
  "redeem_scan_invalid",
  "redeem_scan_camera",
] as const;

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function closeoutReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return CLOSEOUT_REQUIRED.every((key) => label(chrome, key) !== "");
}

function passErrorMessage(err: unknown, chrome: Chrome | undefined): string {
  const key =
    err && typeof err === "object" && "errorKey" in err
      ? String((err as { errorKey?: string }).errorKey || "").trim()
      : "";
  if (key) return label(chrome, key);
  return "";
}

function passStatusLabel(chrome: Chrome | undefined, status: string | undefined): string {
  const raw = (status || "").trim();
  if (raw === "used") return label(chrome, "pass_used");
  if (raw === "expired") return label(chrome, "pass_expired");
  if (raw === "active") return label(chrome, "pass_active");
  return "";
}

function joinMeta(chrome: Chrome | undefined, parts: Array<string | undefined>): string {
  const clean = parts.map((part) => (part || "").trim()).filter(Boolean);
  const sep = label(chrome, "meta_separator");
  if (!sep) return "";
  return clean.join(sep);
}

export function CupCampaignCloseoutCard({
  token,
  chrome,
  titleKey = "redeem_closeout_title",
  showBlurb = true,
  onCodeChange,
  onRedeemed,
}: {
  token: string;
  chrome: Chrome | undefined;
  titleKey?: string;
  showBlurb?: boolean;
  onCodeChange?: (code: string) => void;
  onRedeemed?: () => void | Promise<void>;
}) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [found, setFound] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const inFlightRef = useRef(false);

  if (!closeoutReady(chrome) || !label(chrome, titleKey)) return null;

  const setPassCode = (next: string) => {
    setCode(next);
    onCodeChange?.(next);
  };

  const verify = async (codeOverride?: string) => {
    const parsed = parseCupCampaignPassCode(codeOverride ?? code);
    if (!parsed) {
      const msg = label(chrome, "err_code");
      if (msg) toast.error(msg);
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setVerifying(true);
    setPassCode(parsed);
    try {
      const { data } = await restClient.get<{ pass: Pass }>("/cup-campaigns/passes/lookup", {
        headers: authHeaders(token),
        params: { code: parsed },
      });
      const status = (data.pass.status || "").trim();
      setFound(
        joinMeta(chrome, [data.pass.title, passStatusLabel(chrome, status), data.pass.code]),
      );
      if (status === "used") {
        const msg = label(chrome, "redeem_used");
        if (msg) toast.error(msg);
        return;
      }
      if (status === "expired") {
        const msg = label(chrome, "redeem_expired");
        if (msg) toast.error(msg);
        return;
      }
      if (status !== "active") {
        const msg = label(chrome, "redeem_missing");
        if (msg) toast.error(msg);
        return;
      }
      await restClient.post(
        "/cup-campaigns/passes/redeem",
        { code: parsed },
        { headers: authHeaders(token) },
      );
      const msg = label(chrome, "redeem_ok");
      if (msg) toast.success(msg);
      setPassCode("");
      setFound("");
      await invalidateCupCampaign(qc);
      await onRedeemed?.();
    } catch (err) {
      const msg = passErrorMessage(err, chrome);
      if (msg) toast.error(msg);
    } finally {
      inFlightRef.current = false;
      setVerifying(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
      <h2 className="text-lg font-semibold">{label(chrome, titleKey)}</h2>
      {showBlurb ? (
        <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "redeem_closeout_blurb")}</p>
      ) : null}
      <Field
        id="cup-pass-closeout-code"
        label={label(chrome, "redeem_code_label")}
        description={label(chrome, "redeem_code_blurb") || undefined}
        descriptionWrap
      >
        <Input
          id="cup-pass-closeout-code"
          className="font-mono"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={label(chrome, "redeem_code_placeholder")}
          value={code}
          disabled={verifying}
          onChange={(e) => setPassCode(e.target.value.toUpperCase())}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={verifying}
          onClick={() => setScannerOpen(true)}
        >
          <Camera className="mr-2 h-4 w-4" />
          {label(chrome, "redeem_scan")}
        </Button>
        <Button
          type="button"
          disabled={verifying || !code.trim()}
          isLoading={verifying && Boolean(label(chrome, "redeem_verifying"))}
          pendingLabel={label(chrome, "redeem_verifying") || undefined}
          onClick={() => void verify()}
        >
          {label(chrome, "redeem_verify")}
        </Button>
      </div>
      {found ? <p className="text-sm">{found}</p> : null}
      <PassQrScannerDialog
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        chrome={chrome}
        onCodeScanned={(scanned) => {
          setPassCode(scanned);
          void verify(scanned);
        }}
      />
    </section>
  );
}
