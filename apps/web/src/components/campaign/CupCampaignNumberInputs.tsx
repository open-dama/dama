"use client";

import { sanitizeDecimalInput } from "@/lib/sanitize-decimal-input";
import { sanitizeIntegerInput } from "@/lib/sanitize-integer-input";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp } from "lucide-react";
import { type ComponentProps, type KeyboardEvent, useState } from "react";

type Chrome = Record<string, string | undefined>;

type NumberInputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "onChange" | "inputMode"
> & {
  value: number | null | undefined;
  onValueChange: (next: number | null) => void;
  min?: number;
  step?: number | "any";
  allowNegative?: boolean;
  chrome?: Chrome;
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

function chromeLabel(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

/**
 * Native type=number with always-visible up/down arrows.
 * Shared Dama Input is `flex`, and Windows Chrome native spinners stay tiny, so
 * campaign fields keep a real number input plus visible shadcn-style steppers.
 */
export const CAMPAIGN_NUMBER_INPUT_CLASS =
  "block h-10 w-full rounded-md border border-[var(--dama-border)] bg-[var(--dama-input)] py-2 pl-3 pr-10 text-sm text-[var(--dama-text)] tabular-nums transition-colors placeholder:text-[var(--dama-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dama-brand)] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[var(--dama-danger)] aria-[invalid=true]:focus-visible:ring-[var(--dama-danger)] accent-[var(--dama-brand)] scheme-light dark:scheme-dark [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

function NumberSteppers({
  chrome,
  disabled,
  onStep,
}: {
  chrome?: Chrome;
  disabled?: boolean;
  onStep: (dir: 1 | -1) => void;
}) {
  const up = chromeLabel(chrome, "number_increase");
  const down = chromeLabel(chrome, "number_decrease");
  return (
    <div className="absolute inset-y-px right-px z-10 flex w-9 flex-col overflow-hidden rounded-r-[5px] border-l border-[var(--dama-border)] bg-[var(--dama-input)]">
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label={up || undefined}
        title={up || undefined}
        className="flex h-5 w-full items-center justify-center text-[var(--dama-text)] hover:bg-[var(--dama-surface)] disabled:opacity-50"
        onClick={() => onStep(1)}
      >
        <ChevronUp className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label={down || undefined}
        title={down || undefined}
        className="flex h-5 w-full items-center justify-center border-t border-[var(--dama-border)] text-[var(--dama-text)] hover:bg-[var(--dama-surface)] disabled:opacity-50"
        onClick={() => onStep(-1)}
      >
        <ChevronDown className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function steppedValue(
  current: number | null | undefined,
  dir: 1 | -1,
  step: number,
  min: number | undefined,
  allowNegative: boolean,
): number {
  const floor = allowNegative ? undefined : (min ?? 0);
  const base = current == null ? (dir > 0 ? (floor ?? 0) - step : (floor ?? 0)) : current;
  let next = base + dir * step;
  if (floor != null && next < floor) next = floor;
  return next;
}

/** Whole numbers. Empty means no value. Native number input with up/down arrows. */
export function CampaignIntegerInput({
  value,
  onValueChange,
  min = 0,
  step = 1,
  allowNegative = false,
  className,
  chrome,
  onKeyDown,
  onPaste,
  onBeforeInput,
  style,
  disabled,
  ...props
}: NumberInputProps) {
  const shown = value == null ? "" : String(value);
  const stepN = typeof step === "number" ? step : 1;
  const apply = (raw: string) => {
    const digits = sanitizeIntegerInput(raw, { allowNegative });
    onValueChange(digits && digits !== "-" ? Number(digits) : null);
  };
  return (
    <div className="relative w-full">
      <input
        autoComplete="off"
        {...props}
        disabled={disabled}
        className={cn(CAMPAIGN_NUMBER_INPUT_CLASS, className)}
        style={{ display: "block", ...style }}
        type="number"
        inputMode="numeric"
        min={allowNegative ? undefined : min}
        step={stepN}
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
      <NumberSteppers
        chrome={chrome}
        disabled={disabled}
        onStep={(dir) => onValueChange(steppedValue(value, dir, stepN, min, allowNegative))}
      />
    </div>
  );
}

/**
 * Digits and one decimal point. Native number input with up/down arrows.
 * Keeps the typed text so "1." can become "1.5".
 */
export function CampaignDecimalInput({
  value,
  onValueChange,
  min = 0,
  step = 0.1,
  className,
  chrome,
  onKeyDown,
  onPaste,
  onBeforeInput,
  style,
  disabled,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState("");
  const external = value ?? null;
  const typed = text === "" ? null : Number(text);
  const shown = typed === external ? text : external == null ? "" : String(external);
  const stepN = typeof step === "number" ? step : 0.1;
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
    <div className="relative w-full">
      <input
        autoComplete="off"
        {...props}
        disabled={disabled}
        className={cn(CAMPAIGN_NUMBER_INPUT_CLASS, className)}
        style={{ display: "block", ...style }}
        type="number"
        inputMode="decimal"
        min={min}
        step={stepN}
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
      <NumberSteppers
        chrome={chrome}
        disabled={disabled}
        onStep={(dir) => {
          const next = steppedValue(value, dir, stepN, min, false);
          setText(String(next));
          onValueChange(next);
        }}
      />
    </div>
  );
}
