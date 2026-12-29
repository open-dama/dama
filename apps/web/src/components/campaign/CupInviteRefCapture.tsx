"use client";

import { rememberCupInviteRef } from "@/lib/cup-invite-ref";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

export function CupInviteRefCapture() {
  const params = useSearchParams();
  useEffect(() => {
    rememberCupInviteRef(params.get("ref"));
  }, [params]);
  return null;
}
