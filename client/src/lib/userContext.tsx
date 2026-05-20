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

  useEffect(() => {
    if (!authUser?.email) {
      setAppUser(null);
      setRoleLoading(false);
      return;
    }

    const loadMember = async () => {
      setRoleLoading(true);
      try {
        const res = await apiFetch("/api/me");
        if (!res.ok) {
          setAppUser(null);
          setRoleLoading(false);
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

    loadMember();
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
        isAuthenticated: authAuthenticated && appUser !== null,
        isLoading: authLoading || roleLoading,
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
