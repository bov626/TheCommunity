import { Redirect } from "wouter";
import { useOnboarding } from "@/lib/onboardingContext";
import AppliedPage from "@/pages/applier/applied";

export default function MemberApplicationsPage() {
  const { hubUnlocked } = useOnboarding();
  if (!hubUnlocked) {
    return <Redirect to="/" />;
  }
  return <AppliedPage />;
}
