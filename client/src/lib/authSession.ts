import { supabase } from "@/lib/supabase";
import { clearUiPreviewModeCache, isUiPreviewMode } from "@/lib/previewMode";

/** Remove Supabase auth tokens from localStorage (all projects). */
function clearSupabaseAuthStorage(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("sb-") && key.includes("auth")) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    /* ignore */
  }
}

/** Fully clear auth so the user can log in again (never leaves a stale session). */
export async function signOutAndClearSession(): Promise<void> {
  clearUiPreviewModeCache();
  clearSessionMemberCache();

  if (await isUiPreviewMode()) {
    return;
  }

  try {
    if (supabase) {
      await supabase.auth.signOut({ scope: "local" });
    }
  } catch (e) {
    console.warn("[auth] signOut failed, clearing storage anyway", e);
  }

  clearSupabaseAuthStorage();
}

export const LOGIN_NOTICE_NO_MEMBER_KEY = "login_notice_no_member";

export function setLoginNoticeNoMember(): void {
  try {
    sessionStorage.setItem(
      LOGIN_NOTICE_NO_MEMBER_KEY,
      "No community account exists for that login. Sign in with an invited account or contact support.",
    );
  } catch {
    /* ignore */
  }
}

const SESSION_MEMBER_ID_KEY = "community_session_member_id";

export function getSessionMemberId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_MEMBER_ID_KEY);
  } catch {
    return null;
  }
}

export function setSessionMemberId(memberId: string): void {
  try {
    sessionStorage.setItem(SESSION_MEMBER_ID_KEY, memberId);
  } catch {
    /* ignore */
  }
}

const MEMBER_PROFILE_PREFIX = "community_member_profile_";

export type CachedMemberProfile = {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "Member" | "Admin";
  avatar: string | null;
  isJunior?: boolean;
  isAdmin?: boolean;
};

export function loadCachedMemberProfile(
  memberId: string,
): CachedMemberProfile | null {
  try {
    const raw = sessionStorage.getItem(`${MEMBER_PROFILE_PREFIX}${memberId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedMemberProfile;
  } catch {
    return null;
  }
}

export function saveCachedMemberProfile(profile: CachedMemberProfile): void {
  try {
    sessionStorage.setItem(
      `${MEMBER_PROFILE_PREFIX}${profile.id}`,
      JSON.stringify(profile),
    );
    setSessionMemberId(profile.id);
  } catch {
    /* ignore */
  }
}

export function clearSessionMemberCache(): void {
  try {
    const memberId = getSessionMemberId();
    sessionStorage.removeItem(SESSION_MEMBER_ID_KEY);
    if (memberId) {
      sessionStorage.removeItem(`${MEMBER_PROFILE_PREFIX}${memberId}`);
    }
  } catch {
    /* ignore */
  }
}
