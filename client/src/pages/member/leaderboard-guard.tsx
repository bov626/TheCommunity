import { Redirect } from "wouter";
import { useOnboarding } from "@/lib/onboardingContext";
import LeaderboardPage from "@/pages/leaderboard";

export default function MemberLeaderboardPage() {
  const { hubUnlocked } = useOnboarding();
  if (!hubUnlocked) {
    return <Redirect to="/" />;
  }
  return <LeaderboardPage />;
}
