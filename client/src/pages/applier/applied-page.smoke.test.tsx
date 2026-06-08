import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  applicationDraftKey,
  emptyApplicationDraft,
} from "@/lib/application-draft";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("ldrs/react", () => ({ Metronome: () => null }));
vi.mock("ldrs/react/Metronome.css", () => ({}));

vi.mock("@/components/resume-tailor-step", () => ({
  ResumeTailorStep: () => <div data-testid="tailor-step" />,
}));

vi.mock("@/lib/userContext", () => ({
  useUser: () => ({
    currentUser: {
      id: "member-1",
      role: "Member",
      firstName: "Test",
      lastName: "User",
      isJunior: false,
    },
  }),
}));

vi.mock("@/lib/authSession", () => ({
  getSessionMemberId: () => "member-1",
}));

vi.mock("@/hooks/use-hub-tour-applied", () => ({
  useHubTourAppliedPage: () => ({
    tourWorkspace: false,
    activeView: "app" as const,
    selectedJobIndex: null,
    indeedAllowedActions: new Set<string>(),
    canSwitchApp: false,
    canSwitchBoard: false,
    handleSwitchView: vi.fn(),
    handleSelectJob: vi.fn(),
    handleCopyJD: vi.fn(),
    handleMemberTabChange: vi.fn(),
    fireworks: false,
    tourWizardStep: 1 as const,
    complete: vi.fn(),
    runTourFilter: vi.fn(),
    onTourSubmit: vi.fn(),
    isTourRunning: false,
    tourRequireWizardNoQuestionsNext: false,
    copyStepActive: false,
  }),
}));

vi.mock("@/lib/tour-ui-context", () => ({
  useTourUI: () => null,
}));

vi.mock("@/hooks/use-member-stats", () => ({
  useMemberStats: () => ({
    stats: {
      dailyApps: 0,
      dailyGoal: 10,
      streakDays: 0,
      weeklyApps: 0,
      timeWorked: "0:00",
      avgTimePerApp: "-",
      projectedFinish: "-",
      weeklyEarnings: 0,
      dailyEarnings: 0,
      estimatedBasePay: 0,
      interviewRate: 0,
      responseRate: 0,
      jobsWaiting: 0,
      totalApps: 0,
    },
    isStatsReady: true,
    isFetching: false,
    refetch: vi.fn(),
  }),
  refreshMemberStats: vi.fn(),
}));

vi.mock("wouter", () => ({
  useSearch: () => "",
  useLocation: () => ["", vi.fn()] as const,
}));

vi.mock("@/lib/api", () => ({
  fetchApplications: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  apiFetch: vi.fn(),
  fetchClient: vi.fn(),
  fetchClientDocuments: vi.fn(),
  filterJobDescription: vi.fn(),
  askClientGPTAnswer: vi.fn(),
  askClientGPTAnswers: vi.fn(),
}));

vi.mock("@/hooks/use-resume-tailor", () => ({
  prefetchResumeTailor: vi.fn(),
}));

import AppliedPage from "./applied";

function renderAppliedPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AppliedPage />
    </QueryClientProvider>,
  );
}

describe("AppliedPage smoke", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem("community_session_member_id", "member-1");
  });

  it("mounts with no saved draft", () => {
    renderAppliedPage();
    expect(screen.getAllByRole("heading", { name: "Applications" }).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Add application").length).toBeGreaterThan(0);
  });

  it("mounts when restoring an abandoned mid-application draft", () => {
    sessionStorage.setItem(
      applicationDraftKey("member-1"),
      JSON.stringify({
        ...emptyApplicationDraft(),
        filterJD: "Senior Engineer role at Acme Corp",
        step: 3,
        memberView: "add",
        filterResult: {
          decision: "CONTINUE",
          match_strength: "strong",
          company: "Acme Corp",
          job_title: "Senior Engineer",
          reason: "Good fit",
          skip_category: "",
        },
      }),
    );

    renderAppliedPage();
    expect(screen.getAllByText("Add application").length).toBeGreaterThan(0);
  });

  it("mounts when restoring step-4 draft with manual entry fields", () => {
    sessionStorage.setItem(
      applicationDraftKey("member-1"),
      JSON.stringify({
        ...emptyApplicationDraft(),
        filterJD: "Product manager JD…",
        step: 4,
        manualEntry: {
          job_title: "Product Manager",
          company_name: "Acme",
          job_url: "https://linkedin.com/jobs/123",
        },
        filterResult: {
          decision: "CONTINUE",
          match_strength: "moderate",
          company: "Acme",
          job_title: "Product Manager",
          reason: "Apply",
          skip_category: "",
        },
      }),
    );

    renderAppliedPage();
    expect(screen.getAllByText("Log application").length).toBeGreaterThan(0);
  });
});
