import { Redirect, useLocation } from "wouter";
import Questions1Form from "@/pages/member/questions1-form";
import { useOnboarding } from "@/lib/onboardingContext";
import { useUser } from "@/lib/userContext";

export default function OnboardingQuestionnairePage() {
  const { state, completeQuestionnaire } = useOnboarding();
  const { currentUser } = useUser();
  const [, setLocation] = useLocation();

  if (state.questionnaire_completed || state.tour_completed) {
    return <Redirect to="/" />;
  }

  const handleComplete = async () => {
    await completeQuestionnaire();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 py-6 md:px-8 md:py-8">
      <Questions1Form
        embedded
        memberId={currentUser?.id ?? ""}
        memberDisplayName={currentUser?.name ?? ""}
        defaultFirstName={currentUser?.name?.split(/\s+/)[0] ?? ""}
        onComplete={handleComplete}
        onFinished={() => setLocation("/")}
      />
    </div>
  );
}
