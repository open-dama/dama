"use client";

import { SignInLink } from "@/components/auth/SignInLink";
import { Button } from "@/components/ui/button";
import { HostDoorScanSkeleton } from "@/components/ui/shimmer-skeletons";
import { authHeaders, restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

type Chrome = Record<string, string | undefined>;

type DoorCup = {
  entity_kind: string;
  entity_id: string;
  title: string;
  visibility: string;
  join_code?: string;
};

type DoorResolve = {
  owner_kind?: string;
  host_name?: string;
  result?: string;
  cups?: DoorCup[];
  signed_in?: boolean;
  chrome?: Chrome;
};

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

function cupHref(cup: DoorCup): string {
  if (cup.entity_kind === "event") {
    const code = (cup.join_code || "").trim();
    if (code) {
      return `/?view=tournaments&source=community&code=${encodeURIComponent(code)}`;
    }
    return `/?view=tournaments&source=community&id=${encodeURIComponent(cup.entity_id)}`;
  }
  return `/?view=tournaments&source=official&id=${encodeURIComponent(cup.entity_id)}`;
}

export function HostDoorPanel() {
  const token = useAuthStore((s) => s.token);
  const router = useRouter();
  const searchParams = useSearchParams();
  const doorToken = (searchParams.get("token") || "").trim();
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const query = useQuery({
    queryKey: ["host-door", doorToken, token ?? ""],
    enabled: Boolean(doorToken),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<DoorResolve>(
        `/host-doors/${encodeURIComponent(doorToken)}`,
        { headers: token ? authHeaders(token) : undefined },
      );
      return data;
    },
  });
  const data = query.data;
  const chrome = data?.chrome || chromeQuery.data;
  const cups = data?.cups || [];

  useEffect(() => {
    if (data?.result === "one" && cups[0]) {
      router.replace(cupHref(cups[0]));
    }
  }, [cups, data?.result, router]);

  if (!doorToken) {
    const msg = label(chrome, "door_invalid");
    return msg ? <p className="p-4 text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (!data && !query.isError) return <HostDoorScanSkeleton />;
  if (data && !chrome && chromeQuery.isLoading) return <HostDoorScanSkeleton />;
  if (query.isError || !data) {
    const msg = label(chrome, "door_invalid") || label(chrome, "unavailable");
    return msg ? <p className="p-4 text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }

  const title =
    data.owner_kind === "official"
      ? label(chrome, "door_official_scan_title")
      : label(chrome, "door_scan_title");

  return (
    <section className="mx-auto w-full max-w-xl space-y-3 p-4">
      {title ? <h1 className="text-lg font-semibold">{title}</h1> : null}
      {(data.host_name || "").trim() ? (
        <p className="text-sm text-[var(--dama-muted)]">{data.host_name}</p>
      ) : null}
      {!token && label(chrome, "door_sign_in") ? (
        <p className="text-sm">
          <SignInLink className="text-[var(--dama-gold)] underline" />{" "}
          {label(chrome, "door_sign_in")}
        </p>
      ) : null}
      {data.result === "none" ? (
        <div className="space-y-1">
          {label(chrome, "door_none") ? (
            <p className="text-sm font-medium">{label(chrome, "door_none")}</p>
          ) : null}
          {label(chrome, "door_none_blurb") ? (
            <p className="text-sm text-[var(--dama-muted)]">{label(chrome, "door_none_blurb")}</p>
          ) : null}
        </div>
      ) : null}
      {data.result === "list" || (data.result === "one" && cups.length === 1) ? (
        <div className="space-y-2">
          {label(chrome, "door_list_title") ? (
            <p className="text-sm font-medium">{label(chrome, "door_list_title")}</p>
          ) : null}
          <ul className="space-y-2">
            {cups.map((cup) => (
              <li
                key={`${cup.entity_kind}-${cup.entity_id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--dama-border)] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{cup.title}</p>
                  <p className="text-xs text-[var(--dama-muted)]">
                    {cup.visibility === "private" || cup.visibility === "Private"
                      ? label(chrome, "door_private_badge")
                      : label(chrome, "door_public_badge")}
                  </p>
                </div>
                {label(chrome, "door_open_cup") ? (
                  <Button asChild size="sm">
                    <Link href={cupHref(cup)}>{label(chrome, "door_open_cup")}</Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
