import { useEffect } from "react";
import { useLocation } from "wouter";
import { useOnboarding } from "@/lib/onboardingContext";
import { PageLoader } from "@/components/page-loader";

/** Starts the multi-page hub tour and returns to the dashboard. */
export default function HubTourEntryPage() {
  const { startTour, state } = useOnboarding();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!state.call_booked || state.tour_completed) {
      setLocation("/");
      return;
    }
    startTour();
    setLocation("/");
  }, [state.call_booked, state.tour_completed, startTour, setLocation]);

  return <PageLoader variant="dashboard" text="Starting tour..." />;
}
