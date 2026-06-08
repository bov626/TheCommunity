import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { User } from "@shared/models/auth";
import { isUiPreviewMode, PREVIEW_USER } from "@/lib/previewMode";
import { signOutAndClearSession } from "@/lib/authSession";

function mapSupabaseUser(supabaseUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
  created_at: string;
}): User {
  return {
    id: supabaseUser.id,
    email: supabaseUser.email || "",
    firstName:
      (supabaseUser.user_metadata?.first_name as string | undefined) ||
      (supabaseUser.user_metadata?.firstName as string | undefined) ||
      null,
    lastName:
      (supabaseUser.user_metadata?.last_name as string | undefined) ||
      (supabaseUser.user_metadata?.lastName as string | undefined) ||
      null,
    profileImageUrl:
      (supabaseUser.user_metadata?.avatar_url as string | undefined) || null,
    createdAt: new Date(supabaseUser.created_at),
    updatedAt: new Date(),
  };
}

async function fetchUser(): Promise<User | null> {
  if (await isUiPreviewMode()) {
    return PREVIEW_USER;
  }

  if (!supabase) {
    return null;
  }

  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error || !session?.user) {
    return null;
  }
  return mapSupabaseUser(session.user);
}

/** Sign out and hard-navigate to login (always runs, even if signOut throws). */
export async function performLogout(): Promise<void> {
  await signOutAndClearSession();
  window.location.replace("/");
}

export function useAuth() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Tab focus refreshes the token — never invalidate or clear cached auth.
      if (
        event === "TOKEN_REFRESHED" ||
        event === "INITIAL_SESSION" ||
        event === "SIGNED_IN"
      ) {
        if (session?.user) {
          queryClient.setQueryData(
            ["supabase-auth-user"],
            mapSupabaseUser(session.user),
          );
        }
        return;
      }
      if (event === "SIGNED_OUT") {
        queryClient.setQueryData(["supabase-auth-user"], null);
      }
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);

  const { data: user, isPending } = useQuery<User | null>({
    queryKey: ["supabase-auth-user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
  });

  const logout = () => {
    void performLogout();
  };

  return {
    user,
    isLoading: isPending,
    isAuthenticated: !!user,
    logout,
  };
}
