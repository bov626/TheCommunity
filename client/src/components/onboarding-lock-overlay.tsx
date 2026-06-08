import { Link, useLocation } from "wouter";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { isRouteAllowedDuringTour } from "@/lib/hub-tour-utils";

export function OnboardingLockOverlay({
  children,
}: {
  children: React.ReactNode;
}) {
  const { hubUnlocked, tourActive, isLoading } = useOnboarding();
  const tour = useTourUI();
  const [location] = useLocation();

  if (isLoading) {
    return <>{children}</>;
  }

  if (hubUnlocked) {
    return <>{children}</>;
  }

  if (tourActive && tour && isRouteAllowedDuringTour(location, tour.stepIndex)) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-[50vh]">
      <div className="opacity-35 pointer-events-none select-none blur-[0.5px]">
        {children}
      </div>
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-[2px] rounded-lg">
        <div className="text-center px-6 py-8 max-w-sm">
          <Lock className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
          <p className="text-lg font-semibold text-white">
            Complete Onboarding First
          </p>
          <p className="text-sm text-muted-foreground mt-2 mb-6">
            Finish your questionnaire, book your resume call, and complete the
            hub tour to unlock this page.
          </p>
          <Link href="/">
            <Button className="bg-red-600 hover:bg-red-700">
              Go to dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
