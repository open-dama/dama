"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";

type Chrome = Record<string, string | undefined>;

type Member = {
  user_id: string;
  username?: string;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

/** Points adjust: host or admin picks a campaign player by username. */
export function CupCampaignAdjustUserField({
  chrome,
  members,
  userId,
  userName,
  onChange,
}: {
  chrome: Chrome | undefined;
  members: Member[] | undefined;
  userId: string;
  userName?: string;
  onChange: (next: { userId: string; userName: string }) => void;
}) {
  const title = label(chrome, "adjust_user_label");
  const placeholder = label(chrome, "adjust_user_placeholder");
  const emptyLabel = label(chrome, "adjust_user_empty");
  const clearLabel = label(chrome, "adjust_user_clear");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!needle) return [];
    return (members || [])
      .filter((row) => (row.username || "").trim().toLowerCase().includes(needle))
      .slice(0, 8);
  }, [members, needle]);
  if (!title || !placeholder) return null;
  const selected = (userName || "").trim();

  return (
    <Field
      id="adj-user"
      label={title}
      description={label(chrome, "adjust_user_blurb") || undefined}
      descriptionWrap
    >
      {selected ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm">{selected}</p>
          {clearLabel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQ("");
                onChange({ userId: "", userName: "" });
              }}
            >
              {clearLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
      <Input
        id="adj-user"
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {needle && matches.length === 0 && emptyLabel ? (
        <p className="text-xs text-[var(--dama-muted)]">{emptyLabel}</p>
      ) : null}
      {matches.length > 0 ? (
        <ul className="space-y-1">
          {matches.map((row) => {
            const name = (row.username || "").trim();
            if (!name || !(row.user_id || "").trim()) return null;
            return (
              <li key={row.user_id}>
                <button
                  type="button"
                  className="w-full rounded-md border border-[var(--dama-border)] px-3 py-2 text-left text-sm"
                  onClick={() => {
                    setQ("");
                    onChange({ userId: row.user_id, userName: name });
                  }}
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <input type="hidden" value={userId} readOnly />
    </Field>
  );
}
