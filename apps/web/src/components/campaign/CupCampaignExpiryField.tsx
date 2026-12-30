"use client";

import { CampaignIntegerInput } from "@/components/campaign/CupCampaignNumberInputs";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useState } from "react";

type Chrome = Record<string, string | undefined>;

export type OfferExpiryUnit = "hours" | "days" | "weeks" | "months";

const UNITS: OfferExpiryUnit[] = ["hours", "days", "weeks", "months"];
const MONTH_MINUTES = 30 * 1440;

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function unitMinutes(unit: OfferExpiryUnit): number {
  switch (unit) {
    case "hours":
      return 60;
    case "days":
      return 1440;
    case "weeks":
      return 10080;
    case "months":
      return MONTH_MINUTES;
  }
}

function unitLabel(chrome: Chrome | undefined, unit: OfferExpiryUnit): string {
  switch (unit) {
    case "hours":
      return label(chrome, "offer_expiry_unit_hours");
    case "days":
      return label(chrome, "offer_expiry_unit_days");
    case "weeks":
      return label(chrome, "offer_expiry_unit_weeks");
    case "months":
      return label(chrome, "offer_expiry_unit_months");
  }
}

export function splitExpiryMinutes(minutes: number): { amount: string; unit: OfferExpiryUnit } {
  if (!Number.isFinite(minutes) || minutes < 1) return { amount: "", unit: "days" };
  const whole = Math.trunc(minutes);
  if (whole % MONTH_MINUTES === 0) return { amount: String(whole / MONTH_MINUTES), unit: "months" };
  if (whole % 10080 === 0) return { amount: String(whole / 10080), unit: "weeks" };
  if (whole % 1440 === 0) return { amount: String(whole / 1440), unit: "days" };
  if (whole % 60 === 0) return { amount: String(whole / 60), unit: "hours" };
  return { amount: String(whole / 60), unit: "hours" };
}

export function minutesFromExpiryAmount(
  amount: number | null,
  unit: OfferExpiryUnit,
): number | null {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  const minutes = Math.round(amount * unitMinutes(unit));
  return minutes >= 1 ? minutes : null;
}

/** Offer expiry: length plus unit, same pattern as Arena duration length. Empty means no expiry. */
export function CupCampaignExpiryField({
  chrome,
  minutes,
  onMinutesChange,
}: {
  chrome: Chrome | undefined;
  minutes: number | null | undefined;
  onMinutesChange: (next: number | null) => void;
}) {
  const split = splitExpiryMinutes(minutes ?? 0);
  const [amount, setAmount] = useState<number | null>(
    minutes == null || minutes < 1 ? null : Number(split.amount),
  );
  const [unit, setUnit] = useState<OfferExpiryUnit>(
    minutes == null || minutes < 1 ? "days" : split.unit,
  );

  useEffect(() => {
    if (minutes == null || minutes < 1) {
      setAmount(null);
      return;
    }
    const next = splitExpiryMinutes(minutes);
    setAmount(Number(next.amount));
    setUnit(next.unit);
  }, [minutes]);

  const unitReady = UNITS.every((u) => unitLabel(chrome, u));
  if (
    !label(chrome, "offer_expiry_label") ||
    !label(chrome, "offer_expiry_unit_label") ||
    !label(chrome, "offer_expiry_length_placeholder") ||
    !unitReady
  ) {
    return null;
  }

  function emit(nextAmount: number | null, nextUnit: OfferExpiryUnit) {
    onMinutesChange(minutesFromExpiryAmount(nextAmount, nextUnit));
  }

  return (
    <Field
      id="offer-exp"
      label={label(chrome, "offer_expiry_label")}
      description={label(chrome, "offer_expiry_blurb") || undefined}
      className="md:col-span-2"
    >
      <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
        <CampaignIntegerInput
          id="offer-exp"
          min={1}
          placeholder={label(chrome, "offer_expiry_length_placeholder")}
          value={amount}
          onValueChange={(next) => {
            setAmount(next);
            emit(next, unit);
          }}
        />
        <div>
          <label htmlFor="offer-exp-unit" className="sr-only">
            {label(chrome, "offer_expiry_unit_label")}
          </label>
          <Select
            value={unit}
            onValueChange={(next) => {
              if (!UNITS.includes(next as OfferExpiryUnit)) return;
              const picked = next as OfferExpiryUnit;
              setUnit(picked);
              emit(amount, picked);
            }}
          >
            <SelectTrigger
              id="offer-exp-unit"
              aria-label={label(chrome, "offer_expiry_unit_label")}
            >
              <SelectValue placeholder={label(chrome, "offer_expiry_unit_label")} />
            </SelectTrigger>
            <SelectContent>
              {UNITS.map((u) => (
                <SelectItem key={u} value={u}>
                  {unitLabel(chrome, u)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {amount == null && label(chrome, "offer_expiry_none") ? (
        <p className="text-xs text-[var(--dama-muted)]">{label(chrome, "offer_expiry_none")}</p>
      ) : null}
    </Field>
  );
}
