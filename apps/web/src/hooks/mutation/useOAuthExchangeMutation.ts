import { restClient } from "@/lib/api";
import { mapRestAuthUser } from "@/lib/map-rest-auth-user";
import type { AuthUser } from "@/types/auth";
import { useMutation } from "@tanstack/react-query";

export type OAuthExchangeResult = {
  accessToken: string;
  user: AuthUser;
};

/** Public mint: Axios keeps API `error_key` after interceptor normalization. */
export function useOAuthExchangeMutation() {
  return useMutation({
    mutationFn: async (accessToken: string): Promise<OAuthExchangeResult> => {
      const { data } = await restClient.post<{
        access_token?: string;
        user?: Record<string, unknown>;
      }>("/auth/oauth/supabase", { access_token: accessToken });
      const accessTokenOut = (data.access_token || "").trim();
      const user = mapRestAuthUser(data.user);
      if (!accessTokenOut || !user.id) {
        throw new Error("");
      }
      return {
        accessToken: accessTokenOut,
        user,
      };
    },
  });
}
