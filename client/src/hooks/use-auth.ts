import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { User } from "@shared/models/auth";
import { isUiPreviewMode, PREVIEW_USER } from "@/lib/previewMode";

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
  const supabaseUser = session.user;
  return {
    id: supabaseUser.id,
    email: supabaseUser.email || "",
    firstName:
      supabaseUser.user_metadata?.first_name ||
      supabaseUser.user_metadata?.firstName ||
      null,
    lastName:
      supabaseUser.user_metadata?.last_name ||
      supabaseUser.user_metadata?.lastName ||
      null,
    profileImageUrl: supabaseUser.user_metadata?.avatar_url || null,
    createdAt: new Date(supabaseUser.created_at),
    updatedAt: new Date(),
  };
}

async function logout(): Promise<void> {
  if (await isUiPreviewMode()) {
    window.location.href = "/";
    return;
  }
  if (supabase) {
    await supabase.auth.signOut();
  }
  window.location.href = "/";
}

export function useAuth() {
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["supabase-auth-user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(["supabase-auth-user"], null);
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
