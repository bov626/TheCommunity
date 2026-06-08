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
  loadOnboardingLocal,
  saveOnboardingLocal,
} from "./onboarding";

type OnboardingContextType = {
  state: OnboardingState;
  isLoading: boolean;
  hubUnlocked: boolean;
  tourActive: boolean;
  completeQuestionnaire: () => Promise<void>;
  confirmCallBooked: () => Promise<void>;
  completeTour: () => Promise<void>;
  startTour: () => void;
  refresh: () => Promise<void>;
};

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined,
);

const defaultState: OnboardingState = {
  questionnaire_completed: false,
  call_booked: false,
  tour_completed: false,
};

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { currentUser, isLoading: userLoading } = useUser();
  const [state, setState] = useState<OnboardingState>(defaultState);
  const [isLoading, setIsLoading] = useState(false);
  const [tourActive, setTourActive] = useState(false);

  // Hydrate from localStorage immediately when the member id is known.
  useEffect(() => {
    if (!currentUser?.id) {
      setState(defaultState);
      setIsLoading(false);
      return;
    }
    setState(loadOnboardingLocal(currentUser.id));
  }, [currentUser?.id]);

  const refresh = useCallback(async () => {
    if (!currentUser?.id) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const s = await fetchOnboarding(currentUser.id);
      setState(s);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (userLoading) return;
    void refresh();
  }, [refresh, userLoading]);

  const completeQuestionnaire = async () => {
    if (!currentUser?.id) return;
    setState((prev) => {
      const optimistic = { ...prev, questionnaire_completed: true };
      saveOnboardingLocal(currentUser.id, optimistic);
      return optimistic;
    });
    const next = await updateOnboarding(currentUser.id, {
      questionnaire_completed: true,
    });
    setState({ ...next, questionnaire_completed: true });
  };

  const confirmCallBooked = async () => {
    if (!currentUser?.id) return;
    const next = await updateOnboarding(currentUser.id, {
      call_booked: true,
    });
    setState(next);
  };

  const completeTour = async () => {
    if (!currentUser?.id) return;
    setState((prev) => ({ ...prev, tour_completed: true }));
    setTourActive(false);
    const next = await updateOnboarding(currentUser.id, {
      tour_completed: true,
    });
    setState(next);
  };

  const startTour = () => {
    if (!state.call_booked || state.tour_completed) return;
    setTourActive(true);
  };

  return (
    <OnboardingContext.Provider
      value={{
        state,
        isLoading,
        hubUnlocked: isHubUnlocked(state),
        tourActive,
        completeQuestionnaire,
        confirmCallBooked,
        completeTour,
        startTour,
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
