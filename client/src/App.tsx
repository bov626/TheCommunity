import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Layout from "@/components/layout";
import LoginPage from "@/pages/login";
import ResetPasswordPage from "@/pages/reset-password";
import DashboardPage from "@/pages/dashboard";
import LoadingScreen from "@/components/loading";
import { UserProvider, useUser } from "@/lib/userContext";
import { OnboardingProvider } from "@/lib/onboardingContext";
import { ApplicationsProvider } from "@/lib/applicationsContext";
import MemberJobCriteriaPage from "@/pages/member/job-criteria";
import MemberDocumentsPage from "@/pages/member/documents";
import MemberInterviewsPage from "@/pages/member/interviews";
import ApplicationsPage from "@/pages/member/applications";
import MemberLeaderboardPage from "@/pages/member/leaderboard-guard";
import OnboardingQuestionnairePage from "@/pages/member/onboarding-questionnaire";
import OnboardingSchedulePage from "@/pages/member/onboarding-schedule";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, currentUser, logout } = useUser();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md px-6">
          <h2 className="text-xl font-bold text-white">Account not found</h2>
          <p className="text-gray-400">
            Your login is valid but no community membership exists yet. Contact
            support to get access.
          </p>
          <button
            onClick={logout}
            className="text-sm text-gray-500 hover:text-gray-300 hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function Router() {
  return (
    <AuthGuard>
      <Layout>
        <Switch>
          <Route path="/" component={DashboardPage} />
          <Route
            path="/onboarding/questionnaire"
            component={OnboardingQuestionnairePage}
          />
          <Route path="/onboarding/schedule" component={OnboardingSchedulePage} />
          <Route path="/job-criteria" component={MemberJobCriteriaPage} />
          <Route path="/documents" component={MemberDocumentsPage} />
          <Route path="/interviews" component={MemberInterviewsPage} />
          <Route path="/applications" component={ApplicationsPage} />
          <Route path="/leaderboard" component={MemberLeaderboardPage} />
          <Route path="/applied">
            <Redirect to="/applications" />
          </Route>
          <Route path="/roadmap">
            <Redirect to="/" />
          </Route>
          <Route path="/client/job-criteria">
            <Redirect to="/job-criteria" />
          </Route>
          <Route path="/client/documents">
            <Redirect to="/documents" />
          </Route>
          <Route path="/client/interviews">
            <Redirect to="/interviews" />
          </Route>
          <Route component={NotFound} />
        </Switch>
      </Layout>
    </AuthGuard>
  );
}

function App() {
  if (window.location.hash.includes("type=recovery")) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <SonnerToaster />
          <ResetPasswordPage />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ApplicationsProvider>
          <UserProvider>
            <OnboardingProvider>
              <Toaster />
              <SonnerToaster />
              <Router />
            </OnboardingProvider>
          </UserProvider>
        </ApplicationsProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
