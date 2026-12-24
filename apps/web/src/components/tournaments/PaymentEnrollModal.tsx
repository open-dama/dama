"use client";

import { SignInLink } from "@/components/auth/SignInLink";
import { AgeGateForm } from "@/components/compliance/AgeGateForm";
import { PhoneKycForm } from "@/components/compliance/PhoneKycForm";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ShimmerBlock } from "@/components/ui/shimmer-skeletons";
import { useCheckoutMutation } from "@/hooks/mutation/useCheckoutMutation";
import { useTournamentEnrollMutation } from "@/hooks/mutation/useTournamentEnrollMutation";
import { officialJoinCodeFor } from "@/lib/official-join-code";
import { useCashEligibilityQuery } from "@/hooks/query/useCashEligibilityQuery";
import { useCashRmgChromeQuery } from "@/hooks/query/useCashRmgChromeQuery";
import { useDetectBrowserCountryQuery } from "@/hooks/query/useDetectBrowserCountryQuery";
import { useLegalChromeQuery } from "@/hooks/query/useLegalChromeQuery";
import { usePaymentModalChromeQuery } from "@/hooks/query/usePaymentModalChromeQuery";
import { usePaymentRouteQuery } from "@/hooks/query/usePaymentRouteQuery";
import { useRestFeatureFlagsQuery } from "@/hooks/query/useRestFeatureFlagsQuery";
import { useWalletQuery } from "@/hooks/query/useWalletQuery";
import { closeDialogThen } from "@/hooks/use-deferred-dialog-selection";
import { chromeOnlyToastError } from "@/lib/api-toast-message";
import { isAgeRequiredError, isPhoneKycRequiredError } from "@/lib/cash-gate-error";
import { cashJurisdictionLockMessage, isCashJurisdictionLocked } from "@/lib/cash-jurisdiction";
import {
  softCommunityJoinStatusMessage,
  softPaymentModalTitle,
} from "@/lib/community-player-chrome-soft";
import { softHostingCancelAction } from "@/lib/hosting-organizer-chrome-soft";
import { type PrizePoolCardLabels, tournamentPrizePoolLines } from "@/lib/prize-pool-lines";
import { parsePositiveDecimal, sanitizeDecimalInput } from "@/lib/sanitize-decimal-input";
import { latchEnrolledTournamentId } from "@/lib/tournament-cup-lobby";
import { tournamentEnrollErrorChrome } from "@/lib/tournament-free-join";
import { freeJoinPlayHref, isAlreadyEnrolledError } from "@/lib/tournament-free-join";
import { withWalletFocusParam } from "@/lib/wallet-focus-href";
import { useAuthStore } from "@/store/auth";
import { isCashRmgChromeReady } from "@/types/cash-rmg";
import { isLegalChromeReady } from "@/types/legal-chrome";
import { isPaymentModalChromeReady } from "@/types/payment-modal-chrome";
import type { Tournament } from "@/types/tournament";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type PaymentEnrollModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournament: Tournament | null;
  prizePoolLabels?: PrizePoolCardLabels;
  /** Fired after successful enroll so list cards flip to Join → play. */
  onEnrolled?: (tournamentId: string) => void;
};

export function PaymentEnrollModal({
  open,
  onOpenChange,
  tournament,
  prizePoolLabels,
  onEnrolled,
}: PaymentEnrollModalProps) {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const chromeQuery = usePaymentModalChromeQuery(open);
  const chrome = isPaymentModalChromeReady(chromeQuery.data) ? chromeQuery.data : undefined;
  const legalQuery = useLegalChromeQuery(open);
  const legal = isLegalChromeReady(legalQuery.data) ? legalQuery.data : undefined;

  const geoQuery = useDetectBrowserCountryQuery(open && Boolean(token));
  const eligibilityQuery = useCashEligibilityQuery(token, open && Boolean(token));
  // Checkout/enroll gates use server GeoIP country (eligibility), not GPS invent.
  const country = (eligibilityQuery.data?.country_code || geoQuery.data || "").trim();
  const geoSettled =
    open &&
    Boolean(token) &&
    !geoQuery.isLoading &&
    !geoQuery.isFetching &&
    !eligibilityQuery.isLoading;
  const countryMissing = geoSettled && !country;

  const walletQuery = useWalletQuery(token, open && Boolean(token) && Boolean(country));
  const routeQuery = usePaymentRouteQuery(open && Boolean(country));
  const isManual = routeQuery.data?.provider === "manual_transfer";
  const flagsQuery = useRestFeatureFlagsQuery();
  const cashChromeQuery = useCashRmgChromeQuery(open && Boolean(token));
  const cashChrome = isCashRmgChromeReady(cashChromeQuery.data)
    ? cashChromeQuery.data.chrome
    : undefined;
  const cashPolicy = isCashRmgChromeReady(cashChromeQuery.data)
    ? cashChromeQuery.data.policy
    : undefined;
  const flagsSettled = !flagsQuery.isLoading && (flagsQuery.isFetched || flagsQuery.isError);
  const cashEnabled = flagsQuery.data?.cash_rmg_enabled === true;
  const disabledCountries = flagsQuery.data?.cash_rmg_disabled_countries;
  // Fail-closed only after flags settle - never treat "still loading" as cash-off (dormant modal).
  const cashLocked = Boolean(
    tournament &&
      !tournament.is_free &&
      isCashJurisdictionLocked({
        flagsSettled,
        cashEnabled,
        country,
        policy: cashPolicy,
        disabledCountryCodes: disabledCountries,
        eligibility: eligibilityQuery.data,
        eligibilityFetched: eligibilityQuery.isFetched,
      }),
  );
  const cashLockMessage = cashJurisdictionLockMessage(cashLocked, country, cashChrome, {
    cashEnabled,
    eligibility: eligibilityQuery.data,
  });

  const enroll = useTournamentEnrollMutation(token);
  const checkout = useCheckoutMutation(token);
  const [topUpAmount, setTopUpAmount] = useState("");
  /** Show DOB / phone gate after enroll returns age_required / phone_kyc (or eligibility). */
  const [forceAgeGate, setForceAgeGate] = useState(false);
  const [forcePhoneGate, setForcePhoneGate] = useState(false);
  const suggestedTopUpRef = useRef(false);

  /** Close enroll first, then open wallet top-up - avoids stacked-dialog glitch. */
  const openWalletTopUp = useCallback(
    (href: string) => {
      const target = withWalletFocusParam(href, "topup");
      if (!target) return;
      closeDialogThen(
        () => onOpenChange(false),
        () => router.push(target),
      );
    },
    [onOpenChange, router],
  );

  useEffect(() => {
    if (!open) {
      setTopUpAmount("");
      suggestedTopUpRef.current = false;
      setForceAgeGate(false);
      setForcePhoneGate(false);
    }
  }, [open]);

  const eligibilityKey = (eligibilityQuery.data?.error_key || "").trim();
  // Honor eligibility / force gates even when a free cup redirected here after phone/age.
  const ageBlocked =
    Boolean(tournament) &&
    (forceAgeGate || (eligibilityQuery.isFetched && eligibilityKey === "age_required"));
  const phoneBlocked =
    Boolean(tournament) &&
    !ageBlocked &&
    (forcePhoneGate || (eligibilityQuery.isFetched && eligibilityKey === "phone_kyc"));
  /** Form copy only - never surface age/phone *_required_error (looks like raw API English). */
  const ageGateBlurb = (cashChrome?.age_gate_blurb || "").trim();
  const phoneGateBlurb = (cashChrome?.phone_kyc_blurb || "").trim();

  // Suggest shortfall once wallet is known (never while still loading → fake "0" balance).
  useEffect(() => {
    if (!open || !tournament || tournament.is_free) return;
    if (!walletQuery.data || suggestedTopUpRef.current) return;
    const fee = tournament.entry_fee_amount;
    const bal = walletQuery.data.balance;
    if (typeof bal !== "number") return;
    if (bal >= fee) return;
    const shortfall = Math.max(fee - bal, fee > 0 ? fee : 0);
    if (shortfall > 0) {
      suggestedTopUpRef.current = true;
      setTopUpAmount(sanitizeDecimalInput(String(shortfall)));
    }
  }, [open, tournament, walletQuery.data]);

  if (!open) return null;

  if (chromeQuery.isLoading) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--dama-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-6 shadow-xl focus:outline-none">
            <ShimmerBlock className="h-24 w-full rounded-md" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  if (!chrome) {
    const unavailable = (chromeQuery.data?.payment_modal_unavailable || "").trim();
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--dama-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-6 shadow-xl focus:outline-none">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="sr-only">{unavailable}</Dialog.Title>
              <p className="text-sm text-[var(--dama-danger)]">{unavailable}</p>
              <Dialog.Close className="rounded-md p-1 text-[var(--dama-muted)] hover:bg-[var(--dama-surface)]">
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  if (!tournament) {
    return null;
  }

  if (!token) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--dama-overlay)]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-6 shadow-xl focus:outline-none">
            <Dialog.Title className="font-display text-xl font-bold">
              {softPaymentModalTitle(chrome.title)}
            </Dialog.Title>
            <p className="mt-2 text-sm">
              <SignInLink className="text-[var(--dama-gold)] underline" />
            </p>
            <Dialog.Close asChild>
              <Button type="button" variant="outline" className="mt-4">
                {softHostingCancelAction(chrome.cancel_action)}
              </Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  const fee = tournament.is_free ? 0 : tournament.entry_fee_amount;
  const feeCurrency = tournament.entry_fee_currency;
  const balanceRaw = walletQuery.data?.balance;
  const balanceReady = typeof balanceRaw === "number";
  const balance = balanceReady ? balanceRaw : null;
  const balanceCurrency = (walletQuery.data?.currency || "").trim();
  const resolving =
    !tournament.is_free &&
    (!flagsSettled ||
      !geoSettled ||
      !eligibilityQuery.isFetched ||
      cashChromeQuery.isLoading ||
      (Boolean(country) && (walletQuery.isLoading || !balanceReady)));
  const canAfford = tournament.is_free || (balanceReady && balance != null && balance >= fee);
  const topUpValid = parsePositiveDecimal(topUpAmount) != null;

  const onEnroll = () => {
    if (cashLocked) {
      if (cashLockMessage) toast.error(cashLockMessage);
      return;
    }
    if (ageBlocked || phoneBlocked) {
      // Gate already visible - no toast (never enroll_failed / API JSON).
      return;
    }
    enroll.mutate(
      {
        id: tournament.id,
        countryCode: country || undefined,
        joinCode: officialJoinCodeFor(tournament.id) || undefined,
      },
      {
        onSuccess: () => {
          onEnrolled?.(tournament.id);
          toast.success(softCommunityJoinStatusMessage(chrome.enroll_success));
          onOpenChange(false);
          // Industry marketplace: paid seat confirmed → cup lobby (not bare Play home).
          latchEnrolledTournamentId(tournament.id);
          router.replace(freeJoinPlayHref(tournament.id));
        },
        onError: (err: unknown) => {
          if (isAlreadyEnrolledError(err)) {
            onEnrolled?.(tournament.id);
            onOpenChange(false);
            latchEnrolledTournamentId(tournament.id);
            router.replace(freeJoinPlayHref(tournament.id));
            return;
          }
          if (isAgeRequiredError(err)) {
            // Open DOB gate in-modal; never toast enroll_failed or API JSON.
            setForceAgeGate(true);
            return;
          }
          if (isPhoneKycRequiredError(err)) {
            // Open phone KYC in-modal; never toast phone_kyc JSON / API English.
            setForcePhoneGate(true);
            return;
          }
          const msg = tournamentEnrollErrorChrome(err, chrome, cashChrome);
          if (msg) chromeOnlyToastError(msg, { id: "enroll-error" });
        },
      },
    );
  };

  const onCheckout = () => {
    if (cashLocked) {
      if (cashLockMessage) toast.error(cashLockMessage);
      return;
    }
    const n = parsePositiveDecimal(topUpAmount);
    if (n == null || !country) return;
    checkout.mutate({
      amount: n,
      purpose: "wallet_topup",
      country_code: country,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--dama-overlay)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-6 shadow-xl focus:outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]">
          <Dialog.Title className="font-display text-xl font-bold">
            {softPaymentModalTitle(chrome.title)}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-[var(--dama-muted)]">
            {ageBlocked
              ? ageGateBlurb || softCommunityJoinStatusMessage(chrome.blurb)
              : phoneBlocked
                ? phoneGateBlurb || softCommunityJoinStatusMessage(chrome.blurb)
                : cashLocked
                  ? cashLockMessage || softCommunityJoinStatusMessage(chrome.blurb)
                  : resolving
                    ? chrome.balance_pending
                    : countryMissing
                      ? chrome.country_required_hint
                      : canAfford
                        ? softCommunityJoinStatusMessage(chrome.blurb)
                        : softCommunityJoinStatusMessage(chrome.insufficient_blurb)}
          </Dialog.Description>

          {cashLocked && !ageBlocked && !phoneBlocked ? (
            <p className="mt-4 text-sm text-[var(--dama-danger)]">
              {cashLockMessage || cashChrome?.cash_rmg_unavailable || ""}
            </p>
          ) : null}

          <div className="mt-4 space-y-2 text-sm">
            <p>
              <span className="text-[var(--dama-muted)]">{chrome.fee_label}</span>
              {prizePoolLabels?.metaSeparator ?? null}
              <span className="font-medium text-[var(--dama-gold)]">
                {(() => {
                  // DB often stores a single space - never trim for join/presence.
                  const sep = chrome.amount_currency_separator ?? "";
                  if (tournament.is_free) return "";
                  if (typeof fee === "number" && feeCurrency && sep.length > 0) {
                    return `${fee}${sep}${feeCurrency}`;
                  }
                  // Fee unknown: leave blank (do not misuse balance_pending).
                  return "";
                })()}
              </span>
            </p>
            {(() => {
              if (prizePoolLabels == null) return null;
              const poolLines = tournamentPrizePoolLines(tournament, prizePoolLabels);
              if (poolLines.length === 0) return null;
              return (
                <p className="text-xs text-[var(--dama-muted)]">
                  {poolLines.join(prizePoolLabels.metaSeparator)}
                </p>
              );
            })()}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-[var(--dama-muted)]">{chrome.balance_label}</span>
              {prizePoolLabels?.metaSeparator != null &&
              prizePoolLabels.metaSeparator.length > 0 ? (
                <span className="text-[var(--dama-muted)]">{prizePoolLabels.metaSeparator}</span>
              ) : null}
              {resolving ? (
                <ShimmerBlock className="inline-block h-4 w-20 rounded" />
              ) : countryMissing ? (
                <span className="text-[var(--dama-muted)]">{chrome.balance_pending}</span>
              ) : balanceReady &&
                balanceCurrency &&
                (chrome.amount_currency_separator ?? "").length > 0 ? (
                <span className="font-medium">
                  {balance}
                  {chrome.amount_currency_separator}
                  {balanceCurrency}
                </span>
              ) : (
                <span className="text-[var(--dama-muted)]">{chrome.balance_pending}</span>
              )}
            </div>
          </div>

          {ageBlocked ? (
            <div className="mt-6 space-y-3">
              <AgeGateForm
                onVerified={() => {
                  setForceAgeGate(false);
                  void eligibilityQuery.refetch();
                }}
              />
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : phoneBlocked ? (
            <div className="mt-6 space-y-3">
              <PhoneKycForm
                onVerified={() => {
                  setForcePhoneGate(false);
                  void eligibilityQuery.refetch();
                }}
              />
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : cashLocked ? (
            <div className="mt-6">
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : resolving ? (
            <div className="mt-6 space-y-3">
              <ShimmerBlock className="h-10 w-full rounded-md" />
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : countryMissing ? (
            <div className="mt-6 space-y-3">
              <p className="text-sm text-[var(--dama-danger)]">{chrome.country_required_hint}</p>
              <Button
                type="button"
                variant="gold"
                onClick={() => openWalletTopUp(chrome.top_up_href)}
              >
                {chrome.top_up_action}
              </Button>
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : canAfford ? (
            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="gold"
                disabled={!tournament.is_free && !country}
                isLoading={enroll.isPending}
                pendingLabel={chrome.confirm_pending}
                onClick={onEnroll}
              >
                {chrome.confirm_action}
              </Button>
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <p className="font-medium text-[var(--dama-gold)]">{chrome.insufficient_title}</p>
              {isManual ? (
                <div className="space-y-2">
                  <p className="text-sm text-[var(--dama-muted)]">{chrome.methods_blurb}</p>
                  {(chrome.top_up_href || "").trim() ? (
                    <Button
                      type="button"
                      variant="gold"
                      onClick={() => openWalletTopUp(chrome.top_up_href)}
                    >
                      {chrome.top_up_action}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-medium">{chrome.methods_title}</p>
                  <p className="text-sm text-[var(--dama-muted)]">{chrome.methods_blurb}</p>
                  <Field id="enroll-topup-amount" label={chrome.amount_label}>
                    <AmountInput
                      id="enroll-topup-amount"
                      value={topUpAmount}
                      onValueChange={setTopUpAmount}
                      placeholder={chrome.amount_placeholder}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="gold"
                      disabled={!country || !topUpValid}
                      isLoading={checkout.isPending}
                      pendingLabel={chrome.checkout_pending}
                      onClick={onCheckout}
                    >
                      {chrome.checkout_action}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openWalletTopUp(chrome.top_up_href)}
                    >
                      {chrome.top_up_action}
                    </Button>
                  </div>
                </div>
              )}
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  {softHostingCancelAction(chrome.cancel_action)}
                </Button>
              </Dialog.Close>
            </div>
          )}

          {legal ? (
            <nav className="mt-6 flex flex-wrap gap-3 border-t border-[var(--dama-border)] pt-4 text-xs text-[var(--dama-muted)]">
              <Link
                href="/privacy"
                className="hover:text-[var(--dama-gold)] underline-offset-2 hover:underline"
              >
                {legal.privacy_nav_label}
              </Link>
              <Link
                href="/terms"
                className="hover:text-[var(--dama-gold)] underline-offset-2 hover:underline"
              >
                {legal.terms_nav_label}
              </Link>
              <Link
                href="/refunds"
                className="hover:text-[var(--dama-gold)] underline-offset-2 hover:underline"
              >
                {legal.refunds_nav_label}
              </Link>
            </nav>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
