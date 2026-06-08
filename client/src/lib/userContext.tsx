import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./api";
import {
  setLoginNoticeNoMember,
  signOutAndClearSession,
  getSessionMemberId,
  loadCachedMemberProfile,
  saveCachedMemberProfile,
  clearSessionMemberCache,
  type CachedMemberProfile,
} from "./authSession";
import { isUiPreviewMode, PREVIEW_MEMBER_ID } from "./previewMode";
import {
  PREVIEW_ACCOUNTS,
  getStoredPreviewAccountId,
  setStoredPreviewAccountId,
  clearPreviewOnboardingLocalStorage,
} from "./previewAccounts";

import { isAdminEmail } from "@shared/adminAccess";

type AppUser = {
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

interface UserContextType {
  currentUser: AppUser | null;
  logout: () => void;
  updateProfile: (firstName: string, lastName: string) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPreviewMode: boolean;
  previewAccountId: string | null;
  switchPreviewAccount: (id: string) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

function splitDisplayName(name: string): { firstName: string; lastName: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Member", lastName: "—" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "—" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function appUserFromMember(
  member: {
    id: string;
    first_name?: string;
    last_name?: string;
    email: string;
  },
  avatar: string | null,
  adminEmail?: string | null,
): AppUser {
  const firstName = member.first_name?.trim() || "Member";
  const lastName = member.last_name?.trim() || "—";
  const user: AppUser = {
    id: member.id,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.trim(),
    email: member.email,
    role: "Member",
    avatar,
  };
  if (isAdminEmail(adminEmail ?? member.email)) {
    user.isAdmin = true;
  }
  return user;
}

function appUserFromAdminAuth(
  authUser: { id: string; email: string },
  avatar: string | null,
): AppUser {
  return {
    id: authUser.id,
    firstName: "Admin",
    lastName: "",
    name: "Admin",
    email: authUser.email,
    role: "Admin",
    isAdmin: true,
    avatar,
  };
}

function normalizeCachedProfile(cached: CachedMemberProfile): AppUser {
  if (cached.firstName) {
    return {
      ...cached,
      name: `${cached.firstName} ${cached.lastName}`.trim(),
    };
  }
  const { firstName, lastName } = splitDisplayName(cached.name);
  return { ...cached, firstName, lastName };
}

function previewUserForId(id: string): AppUser {
  const account = PREVIEW_ACCOUNTS.find((a) => a.id === id) ?? PREVIEW_ACCOUNTS[0];
  const { firstName, lastName } = splitDisplayName(account.name);
  return {
    id: account.id,
    firstName,
    lastName,
    name: account.name,
    email: account.email,
    role: "Member",
    avatar: null,
  };
}

export function UserProvider({ children }: { children: ReactNode }) {
  const {
    user: authUser,
    isLoading: authLoading,
    isAuthenticated: authAuthenticated,
    logout: authLogout,
  } = useAuth();
  const queryClient = useQueryClient();
  const [appUser, setAppUser] = useState<AppUser | null>(() => {
    const sessionMemberId = getSessionMemberId();
    if (!sessionMemberId) return null;
    const cached = loadCachedMemberProfile(sessionMemberId);
    return cached ? normalizeCachedProfile(cached) : null;
  });
  const [roleLoading, setRoleLoading] = useState(() => {
    const sessionMemberId = getSessionMemberId();
    if (!sessionMemberId) return true;
    return loadCachedMemberProfile(sessionMemberId) === null;
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [previewAccountId, setPreviewAccountId] = useState<string | null>(null);
  const loadedMemberIdRef = useRef<string | null>(
    (() => {
      const sessionMemberId = getSessionMemberId();
      if (!sessionMemberId) return null;
      return loadCachedMemberProfile(sessionMemberId) ? sessionMemberId : null;
    })(),
  );

  const switchPreviewAccount = useCallback(
    (id: string) => {
      setStoredPreviewAccountId(id);
      clearPreviewOnboardingLocalStorage();
      setPreviewAccountId(id);
      setAppUser(previewUserForId(id));
      queryClient.clear();
      window.location.href = "/";
    },
    [queryClient],
  );

  useEffect(() => {
    const load = async () => {
      const preview = await isUiPreviewMode();
      setPreviewMode(preview);

      if (preview) {
        const id = getStoredPreviewAccountId();
        setPreviewAccountId(id);
        setAppUser(previewUserForId(id));
        setRoleLoading(false);
        return;
      }

      if (!authUser?.email) {
        if (authLoading) {
          return;
        }
        loadedMemberIdRef.current = null;
        setAppUser(null);
        setRoleLoading(false);
        return;
      }

      if (loadedMemberIdRef.current === authUser.id) {
        return;
      }

      const cached = loadCachedMemberProfile(authUser.id);
      if (cached) {
        setAppUser(normalizeCachedProfile(cached));
        loadedMemberIdRef.current = cached.id;
        setRoleLoading(false);
      } else {
        setRoleLoading(true);
      }

      try {
        const res = await apiFetch("/api/me");
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          console.error(
            "Failed to load member profile:",
            res.status,
            (body as { error?: string }).error ?? res.statusText,
          );
          if (res.status === 403 && isAdminEmail(authUser.email)) {
            const nextUser = appUserFromAdminAuth(
              { id: authUser.id, email: authUser.email },
              authUser.profileImageUrl ?? null,
            );
            setAppUser(nextUser);
            loadedMemberIdRef.current = authUser.id;
            return;
          }
          setAppUser(null);
          loadedMemberIdRef.current = null;
          clearSessionMemberCache();
          // Valid Supabase login but no members row — clear session to avoid a stuck loop
          if (res.status === 403) {
            setLoginNoticeNoMember();
            await signOutAndClearSession();
            queryClient.setQueryData(["supabase-auth-user"], null);
          }
        } else {
          const member = await res.json();
          const nextUser = appUserFromMember(
            member,
            authUser.profileImageUrl ?? null,
            authUser.email,
          );
          setAppUser(nextUser);
          loadedMemberIdRef.current = member.id;
          saveCachedMemberProfile(nextUser);
        }
      } catch (error) {
        console.error("Error loading member:", error);
        if (!cached) {
          setAppUser(null);
        }
      } finally {
        setRoleLoading(false);
      }
    };

    load();
  }, [authUser?.id, authUser?.email, authLoading, queryClient]);

  const updateProfile = useCallback((firstName: string, lastName: string) => {
    setAppUser((prev) => {
      if (!prev) return prev;
      const nextUser: AppUser = {
        ...prev,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`.trim(),
      };
      saveCachedMemberProfile(nextUser);
      return nextUser;
    });
  }, []);

  const logout = () => {
    loadedMemberIdRef.current = null;
    setAppUser(null);
    clearSessionMemberCache();
    queryClient.clear();
    authLogout(); // performLogout → signOut + window.location.replace("/")
  };

  return (
    <UserContext.Provider
      value={{
        currentUser: appUser,
        logout,
        updateProfile,
        isAuthenticated: previewMode || authAuthenticated,
        isLoading: authLoading || roleLoading,
        isPreviewMode: previewMode,
        previewAccountId,
        switchPreviewAccount,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
