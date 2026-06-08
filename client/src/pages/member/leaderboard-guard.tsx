import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import LeaderboardPage from "@/pages/leaderboard";

export default function MemberLeaderboardPage() {
  return (
    <OnboardingLockOverlay>
      <LeaderboardPage />
    </OnboardingLockOverlay>
  );
}
