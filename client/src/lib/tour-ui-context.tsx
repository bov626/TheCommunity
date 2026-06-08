import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import { useLocation } from "wouter";
import { HUB_TOUR_STEPS } from "@/lib/hub-tour-steps";
import { getTourStepRoute } from "@/lib/hub-tour-utils";
import { useTour } from "@/hooks/use-tour";

type HubTourContextValue = ReturnType<typeof useTour>;

const HubTourContext = createContext<HubTourContextValue | null>(null);

/** Academy-style tour state — no auto-navigation; user clicks nav to advance. */
export function TourUIProvider({
  children,
  active,
  onComplete,
}: {
  children: ReactNode;
  active: boolean;
  onComplete: () => void;
}) {
  const tour = useTour({
    steps: HUB_TOUR_STEPS,
    onComplete,
    autoStart: false,
  });

  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (active) {
      tour.startTour();
    } else {
      tour.stopTour();
    }
  }, [active, tour.startTour, tour.stopTour]);

  /** Sync URL for TourRouteGuard — never auto-jump on sidebar nav transitions (user clicks nav). */
  useEffect(() => {
    if (!active || !tour.isRunning) return;
    const step = HUB_TOUR_STEPS[tour.stepIndex];
    const route = getTourStepRoute(tour.stepIndex);
    if (step?.isTransition && step.actionRequired) {
      if (location !== route) setLocation(route);
      return;
    }
    if (location !== route) setLocation(route);
  }, [active, tour.isRunning, tour.stepIndex, location, setLocation]);

  return (
    <HubTourContext.Provider value={tour}>{children}</HubTourContext.Provider>
  );
}

export function useTourUI() {
  return useContext(HubTourContext);
}
