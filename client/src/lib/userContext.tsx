import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./api";
import { isUiPreviewMode, PREVIEW_MEMBER_ID } from "./previewMode";

type AppUser = {
  id: string;
  name: string;
  email: string;
  role: "Member";
  avatar: string | null;
  isJunior?: boolean;
};

interface UserContextType {
  currentUser: AppUser | null;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPreviewMode: boolean;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const {
    user: authUser,
    isLoading: authLoading,
    isAuthenticated: authAuthenticated,
    logout: authLogout,
  } = useAuth();
  const queryClient = useQueryClient();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    const load = async () => {
      const preview = await isUiPreviewMode();
      setPreviewMode(preview);

      if (preview) {
        setAppUser({
          id: PREVIEW_MEMBER_ID,
          name: "Alex Rivera",
          email: "preview@jumpseat.com",
          role: "Member",
          avatar: null,
        });
        setRoleLoading(false);
        return;
      }

      if (!authUser?.email) {
        setAppUser(null);
        setRoleLoading(false);
        return;
      }

      setRoleLoading(true);
      try {
        const res = await apiFetch("/api/me");
        if (!res.ok) {
          setAppUser(null);
          return;
        }
        const member = await res.json();
        setAppUser({
          id: member.id,
          name: `${member.first_name} ${member.last_name}`.trim(),
          email: member.email,
          role: "Member",
          avatar: authUser.profileImageUrl ?? null,
        });
      } catch (error) {
        console.error("Error loading member:", error);
        setAppUser(null);
      }
      setRoleLoading(false);
    };

    load();
  }, [authUser]);

  const logout = () => {
    setAppUser(null);
    queryClient.clear();
    authLogout();
  };

  return (
    <UserContext.Provider
      value={{
        currentUser: appUser,
        logout,
        isAuthenticated: previewMode || (authAuthenticated && appUser !== null),
        isLoading: authLoading || roleLoading,
        isPreviewMode: previewMode,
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
