"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ListRowsSkeleton } from "@/components/ui/shimmer-skeletons";
import { useAdminUsersQuery } from "@/hooks/query/useAdminUsersQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useState } from "react";

type Chrome = Record<string, string | undefined>;

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

/** Official tournament prize payer. Admin searches a real account instead of typing a user ID. */
export function CupCampaignSponsorPayerField({
  token,
  chrome,
  userId,
  userName,
  onChange,
}: {
  token?: string | null;
  chrome: Chrome | undefined;
  userId: string;
  userName?: string;
  onChange: (next: { userId: string; userName: string }) => void;
}) {
  const title = label(chrome, "sponsor_user_label");
  const placeholder = label(chrome, "sponsor_user_placeholder");
  const blurb = label(chrome, "sponsor_user_blurb");
  const clearLabel = label(chrome, "sponsor_user_clear");
  const emptyLabel = label(chrome, "sponsor_user_empty");
  const [q, setQ] = useState("");
  const qDebounced = useDebouncedValue(q);
  const usersQuery = useAdminUsersQuery(
    token,
    Boolean(token) && qDebounced.trim().length > 0,
    0,
    8,
    { q: qDebounced },
  );
  if (!title || !placeholder) return null;
  const selected = (userName || "").trim();
  const users = usersQuery.data?.users || [];

  return (
    <Field
      id="camp-sponsor-user"
      label={title}
      description={blurb || undefined}
      descriptionWrap
      className="md:col-span-2"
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
        id="camp-sponsor-user"
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {qDebounced.trim() && usersQuery.isLoading && !usersQuery.data ? (
        <ListRowsSkeleton count={3} />
      ) : null}
      {qDebounced.trim() && usersQuery.isFetched && users.length === 0 && emptyLabel ? (
        <p className="text-xs text-[var(--dama-muted)]">{emptyLabel}</p>
      ) : null}
      {users.length > 0 ? (
        <ul className="space-y-1">
          {users.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                className="w-full rounded-md border border-[var(--dama-border)] px-3 py-2 text-left text-sm"
                onClick={() => {
                  setQ("");
                  onChange({
                    userId: user.id,
                    userName: (user.username || "").trim(),
                  });
                }}
              >
                {(user.username || "").trim()}
                {(user.email || "").trim() ? ` ${(user.email || "").trim()}` : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input type="hidden" value={userId} readOnly />
    </Field>
  );
}
