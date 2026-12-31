"use client";

import { Input } from "@/components/ui/input";
import { sanitizeDecimalInput } from "@/lib/sanitize-decimal-input";
import { sanitizeIntegerInput } from "@/lib/sanitize-integer-input";
import { type ComponentProps, type KeyboardEvent, useState } from "react";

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

const NAV_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

function blockNonNumericKey(
  e: KeyboardEvent<HTMLInputElement>,
  opts: { allowDecimal?: boolean; allowNegative?: boolean; current: string },
) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (NAV_KEYS.has(e.key)) return;
  if (opts.allowNegative && e.key === "-") {
    if (opts.current.includes("-") || (e.currentTarget.selectionStart ?? 0) > 0) {
      e.preventDefault();
    }
    return;
  }
  if (opts.allowDecimal && (e.key === "." || e.key === ",")) {
    if (opts.current.includes(".")) e.preventDefault();
    return;
  }
  if (!/^\d$/.test(e.key)) e.preventDefault();
}

/** Whole numbers. Empty means no value. Matches progression text fields and AmountInput guards. */
export function CampaignIntegerInput({
  value,
  onValueChange,
  min: _min = 0,
  step: _step = 1,
  allowNegative = false,
  onKeyDown,
  onPaste,
  onBeforeInput,
  ...props
}: NumberInputProps) {
  const shown = value == null ? "" : String(value);
  const apply = (raw: string) => {
    const digits = sanitizeIntegerInput(raw, { allowNegative });
    onValueChange(digits && digits !== "-" ? Number(digits) : null);
  };
  return (
    <Input
      autoComplete="off"
      {...props}
      type="text"
      inputMode="numeric"
      value={shown}
      onChange={(e) => apply(e.target.value)}
      onBeforeInput={(e) => {
        onBeforeInput?.(e);
        if (e.defaultPrevented) return;
        const data = (e.nativeEvent as InputEvent).data;
        if (!data) return;
        if (allowNegative && data === "-") return;
        if (/[^\d]/.test(data)) e.preventDefault();
      }}
      onPaste={(e) => {
        onPaste?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        apply(e.clipboardData.getData("text"));
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        blockNonNumericKey(e, { allowNegative, current: shown });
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
  min: _min = 0,
  step: _step = "any",
  onKeyDown,
  onPaste,
  onBeforeInput,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState("");
  const external = value ?? null;
  const typed = text === "" ? null : Number(text);
  const shown = typed === external ? text : external == null ? "" : String(external);
  const apply = (raw: string) => {
    const next = sanitizeDecimalInput(raw, 4);
    setText(next);
    if (next.trim() === "" || next === ".") {
      onValueChange(null);
      return;
    }
    const n = Number(next);
    onValueChange(Number.isFinite(n) ? n : null);
  };
  return (
    <Input
      autoComplete="off"
      {...props}
      type="text"
      inputMode="decimal"
      value={shown}
      onChange={(e) => apply(e.target.value)}
      onBeforeInput={(e) => {
        onBeforeInput?.(e);
        if (e.defaultPrevented) return;
        const data = (e.nativeEvent as InputEvent).data;
        if (data && /[^\d.,]/.test(data)) e.preventDefault();
      }}
      onPaste={(e) => {
        onPaste?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        apply(e.clipboardData.getData("text"));
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        blockNonNumericKey(e, { allowDecimal: true, current: shown });
      }}
    />
  );
}
