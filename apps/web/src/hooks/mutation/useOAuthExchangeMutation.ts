import { apiRestUrl } from "@/lib/env";
import { mapRestAuthUser } from "@/lib/map-rest-auth-user";
import type { AuthUser } from "@/types/auth";
import { useMutation } from "@tanstack/react-query";

export type OAuthExchangeResult = {
  accessToken: string;
  user: AuthUser;
};

/** Public mint: bypass the session interceptor so a leftover JWT cannot bounce this POST. */
export function useOAuthExchangeMutation() {
  return useMutation({
    mutationFn: async (accessToken: string): Promise<OAuthExchangeResult> => {
      const res = await fetch(`${apiRestUrl()}/auth/oauth/supabase`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({ access_token: accessToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        access_token?: string;
        user?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error((data.error || "").trim());
      }
      const accessTokenOut = (data.access_token || "").trim();
      const user = mapRestAuthUser(data.user);
      if (!accessTokenOut || !user.id) {
        throw new Error((data.error || "").trim());
      }
      return {
        accessToken: accessTokenOut,
        user,
      };
    },
  });
}
