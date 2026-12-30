"use client";

import { AmountInput } from "@/components/ui/amount-input";
import { Input } from "@/components/ui/input";
import { sanitizeIntegerInput } from "@/lib/sanitize-integer-input";
import { type ComponentProps, useState } from "react";

type NumberInputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "onChange" | "inputMode"
> & {
  value: number | null | undefined;
  onValueChange: (next: number | null) => void;
};

/** Digits only. Empty means no value. */
export function CampaignIntegerInput({ value, onValueChange, ...props }: NumberInputProps) {
  return (
    <Input
      maxLength={9}
      autoComplete="off"
      {...props}
      type="text"
      inputMode="numeric"
      value={value == null ? "" : String(value)}
      onChange={(e) => {
        const digits = sanitizeIntegerInput(e.target.value);
        onValueChange(digits ? Number(digits) : null);
      }}
    />
  );
}

/**
 * Digits and one decimal point. Keeps the typed text so "1." can become "1.5",
 * and shows the parent value again whenever the form is reset or reloaded.
 */
export function CampaignDecimalInput({ value, onValueChange, ...props }: NumberInputProps) {
  const [text, setText] = useState("");
  const external = value ?? null;
  const typed = text === "" ? null : Number(text);
  const shown = typed === external ? text : external == null ? "" : String(external);
  return (
    <AmountInput
      {...props}
      value={shown}
      onValueChange={(next) => {
        setText(next);
        onValueChange(next === "" ? null : Number(next));
      }}
    />
  );
}
