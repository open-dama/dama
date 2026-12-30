"use client";

import { Input } from "@/components/ui/input";
import { sanitizeIntegerInput } from "@/lib/sanitize-integer-input";
import { type ComponentProps, useState } from "react";

type NumberInputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "onChange" | "inputMode"
> & {
  value: number | null | undefined;
  onValueChange: (next: number | null) => void;
  min?: number;
  step?: number | "any";
  allowNegative?: boolean;
};

/** Whole numbers. Empty means no value. Matches progression and Arena number fields. */
export function CampaignIntegerInput({
  value,
  onValueChange,
  min = 0,
  step = 1,
  allowNegative = false,
  ...props
}: NumberInputProps) {
  return (
    <Input
      autoComplete="off"
      {...props}
      type="number"
      min={allowNegative ? undefined : min}
      step={step}
      inputMode="numeric"
      value={value == null ? "" : String(value)}
      onChange={(e) => {
        const digits = sanitizeIntegerInput(e.target.value, { allowNegative });
        onValueChange(digits && digits !== "-" ? Number(digits) : null);
      }}
    />
  );
}

/**
 * Digits and one decimal point. Keeps the typed text so "1." can become "1.5",
 * and shows the parent value again whenever the form is reset or reloaded.
 */
export function CampaignDecimalInput({
  value,
  onValueChange,
  min = 0,
  step = "any",
  ...props
}: NumberInputProps) {
  const [text, setText] = useState("");
  const external = value ?? null;
  const typed = text === "" ? null : Number(text);
  const shown = typed === external ? text : external == null ? "" : String(external);
  return (
    <Input
      autoComplete="off"
      {...props}
      type="number"
      min={min}
      step={step}
      inputMode="decimal"
      value={shown}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        if (next.trim() === "") {
          onValueChange(null);
          return;
        }
        const n = Number(next);
        onValueChange(Number.isFinite(n) ? n : null);
      }}
    />
  );
}
