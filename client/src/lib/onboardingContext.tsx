import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { useUser } from "./userContext";
import {
  type OnboardingState,
  fetchOnboarding,
  updateOnboarding,
  isHubUnlocked,
} from "./onboarding";

type OnboardingContextType = {
  state: OnboardingState;
  isLoading: boolean;
  hubUnlocked: boolean;
  completeQuestionnaire: () => Promise<void>;
  confirmCallBooked: () => Promise<void>;
  refresh: () => Promise<void>;
};

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined,
);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useUser();
  const [state, setState] = useState<OnboardingState>({
    questionnaire_completed: false,
    call_booked: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!currentUser?.id) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const s = await fetchOnboarding(currentUser.id);
    setState(s);
    setIsLoading(false);
  }, [currentUser?.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const completeQuestionnaire = async () => {
    if (!currentUser?.id) return;
    const next = await updateOnboarding(currentUser.id, {
      questionnaire_completed: true,
    });
    setState(next);
  };

  const confirmCallBooked = async () => {
    if (!currentUser?.id) return;
    const next = await updateOnboarding(currentUser.id, {
      call_booked: true,
    });
    setState(next);
  };

  return (
    <OnboardingContext.Provider
      value={{
        state,
        isLoading,
        hubUnlocked: isHubUnlocked(state),
        completeQuestionnaire,
        confirmCallBooked,
        refresh,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return ctx;
}
