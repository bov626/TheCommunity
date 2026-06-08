import { useLocation } from "wouter";
import { Lock } from "lucide-react";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { isRouteAllowedDuringTour } from "@/lib/hub-tour-utils";

export function TourRouteGuard({ children }: { children: React.ReactNode }) {
  const { hubUnlocked, tourActive } = useOnboarding();
  const tour = useTourUI();
  const [location] = useLocation();

  if (hubUnlocked || !tourActive || !tour) {
    return <>{children}</>;
  }

  if (isRouteAllowedDuringTour(location, tour.stepIndex)) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-[50vh] flex items-center justify-center">
      <div className="text-center px-6 py-12 max-w-md">
        <Lock className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
        <p className="text-lg font-semibold text-white">This section is locked</p>
        <p className="text-sm text-muted-foreground mt-2">
          {tour.currentStep?.actionRequired
            ? "Click the highlighted item in the sidebar to continue the tour."
            : "Use Next in the tour tooltip, or open the section shown in the sidebar when prompted."}
        </p>
      </div>
    </div>
  );
}
