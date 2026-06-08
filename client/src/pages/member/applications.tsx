import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import { ApplyWorkflowErrorBoundary } from "@/components/apply-workflow-error-boundary";
import AppliedPage from "@/pages/applier/applied";
import { getSessionMemberId } from "@/lib/authSession";
import { useUser } from "@/lib/userContext";

export default function MemberApplicationsPage() {
  const { currentUser } = useUser();
  const memberId = currentUser?.id ?? getSessionMemberId();

  return (
    <ApplyWorkflowErrorBoundary memberId={memberId}>
      <OnboardingLockOverlay>
        <AppliedPage />
      </OnboardingLockOverlay>
    </ApplyWorkflowErrorBoundary>
  );
}
