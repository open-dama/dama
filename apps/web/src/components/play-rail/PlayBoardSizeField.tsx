"use client";

import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShimmerBlock } from "@/components/ui/shimmer-skeletons";
import { allowedBoardSizes, boardSizeChromeLabel } from "@/lib/board-size-choice";
import type { BoardRulesConfig } from "@/types/game";
import type { PlayRailChromeReady } from "@/types/play-rail-chrome";
import { useEffect } from "react";

type Props = {
  id: string;
  chrome: PlayRailChromeReady;
  rules: BoardRulesConfig | null | undefined;
  loading?: boolean;
  value: number | null;
  onChange: (size: number) => void;
  disabled?: boolean;
};

export function PlayBoardSizeField({
  id,
  chrome,
  rules,
  loading = false,
  value,
  onChange,
  disabled = false,
}: Props) {
  const options = allowedBoardSizes(rules);
  const defaultSize =
    typeof rules?.size === "number" && options.includes(rules.size) ? rules.size : null;
  const labelsReady = options.every((size) => Boolean(boardSizeChromeLabel(size, chrome)));

  useEffect(() => {
    if (defaultSize == null) return;
    if (value != null && options.includes(value)) return;
    onChange(defaultSize);
  }, [defaultSize, onChange, options, value]);

  if (loading && options.length === 0) {
    return (
      <div className="space-y-1.5" aria-busy="true" aria-label={chrome.board_size_label}>
        <ShimmerBlock className="h-3 w-20" />
        <ShimmerBlock className="h-11 w-full rounded-md" />
      </div>
    );
  }

  if (options.length === 0 || !labelsReady) {
    return <p className="text-sm text-[var(--dama-muted)]">{chrome.board_size_required}</p>;
  }

  return (
    <Field id={id} label={chrome.board_size_label}>
      <Select
        value={value != null && options.includes(value) ? String(value) : undefined}
        onValueChange={(v) => {
          const next = Number.parseInt(v, 10);
          if (options.includes(next)) onChange(next);
        }}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="h-11" aria-label={chrome.board_size_label}>
          <SelectValue placeholder={chrome.board_size_label} />
        </SelectTrigger>
        <SelectContent>
          {options.map((size) => {
            const label = boardSizeChromeLabel(size, chrome);
            if (!label) return null;
            return (
              <SelectItem key={size} value={String(size)}>
                {label}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      <p className="mt-1 text-xs text-[var(--dama-muted)]">{chrome.board_size_blurb}</p>
    </Field>
  );
}
