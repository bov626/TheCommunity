import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import RoadmapPage from "@/pages/member/roadmap";

export default function MemberRoadmapPage() {
  return (
    <OnboardingLockOverlay>
      <RoadmapPage />
    </OnboardingLockOverlay>
  );
}
