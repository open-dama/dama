import { restClient } from "@/lib/api";
import { peekCupInviteRef, rememberCupInviteRef } from "@/lib/cup-invite-ref";
import { invalidateMe, invalidateTournaments, invalidateWallet } from "@/lib/invalidate";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useTournamentEnrollMutation(token: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; countryCode?: string; joinCode?: string }) => {
      const countryCode = vars.countryCode?.trim();
      const joinCode = (vars.joinCode || "").trim();
      const body: { country_code?: string; join_code?: string; referrer_id?: string } = {};
      if (countryCode) body.country_code = countryCode.toUpperCase();
      if (joinCode) body.join_code = joinCode;
      const live =
        typeof window !== "undefined"
          ? (new URLSearchParams(window.location.search).get("ref") || "").trim()
          : "";
      rememberCupInviteRef(live);
      const ref = peekCupInviteRef();
      if (ref) body.referrer_id = ref;
      const { data } = await restClient.post(`/tournaments/${vars.id}/enroll`, body, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data as { is_free?: boolean; charged?: number };
    },
    onSuccess: () => {
      if (typeof window !== "undefined") sessionStorage.removeItem("dama_cup_ref");
      void invalidateTournaments(qc);
      void invalidateWallet(qc);
      void invalidateMe(qc, token);
    },
  });
}
