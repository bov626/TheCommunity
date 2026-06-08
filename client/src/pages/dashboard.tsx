import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  Trophy,
  ClipboardList,
  Calendar,
  Lock,
  Circle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HoverCardWrapper } from "@/components/hover-card-wrapper";
import { DailyProgressCard } from "@/components/DailyProgressCard";
import { DailyGoalModal } from "@/components/daily-goal-modal";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { HUB_TOUR_ACTIONS } from "@/lib/hub-tour-actions";
import { useState, useEffect, useCallback } from "react";
import {
  fetchLeaderboard,
} from "@/lib/api";
import {
  EMPTY_MEMBER_STATS,
  useMemberStats,
} from "@/hooks/use-member-stats";
import { PageLoader } from "@/components/page-loader";
import type { LeaderboardEntry } from "@shared/schema";
import { TOUR_TOP_PERFORMERS } from "@/lib/tour-staged-data";

function OnboardingDashboard() {
  const { currentUser } = useUser();
  const { state, hubUnlocked, completeTour } = useOnboarding();
  const tour = useTourUI();
  const firstName = currentUser?.name?.split(" ")[0] || "there";

  const isTourChecklistPhase =
    tour?.isRunning &&
    (tour.currentStep?.target === "#tour-onboarding-finish" ||
      tour.currentStep?.actionRequired === HUB_TOUR_ACTIONS.ENTER_EXPERIENCE);

  const isTourEnterExperienceStep =
    tour?.isRunning &&
    tour.currentStep?.actionRequired === HUB_TOUR_ACTIONS.ENTER_EXPERIENCE;

  const welcomeSubtext = isTourChecklistPhase
    ? "All done, momma's happy."
    : !state.questionnaire_completed
      ? "You have a few chores to do...I don't mean to be your mother."
      : !state.call_booked
        ? "Good work, now the most important part."
        : "Last one, then I'm off your back.";

  const steps = [
    {
      id: "questionnaire",
      title: "Complete the onboarding questionnaire",
      description: "Time to get nosey.",
      done: isTourChecklistPhase || state.questionnaire_completed,
      href: "/onboarding/questionnaire",
      locked: isTourChecklistPhase || state.questionnaire_completed,
      actionLabel: "Start Onboarding",
    },
    {
      id: "schedule",
      title: "Book your resume rewrite call",
      description: "Lets turn that garbage into gold.",
      done: isTourChecklistPhase || state.call_booked,
      href: "/onboarding/schedule",
      locked:
        isTourChecklistPhase ||
        !state.questionnaire_completed ||
        state.call_booked,
      actionLabel: "Book call",
    },
    {
      id: "tour",
      title: "Take a tour",
      description: "Learn how everything works.",
      done: isTourChecklistPhase || state.tour_completed,
      href: "/onboarding/tour",
      locked:
        isTourChecklistPhase || !state.call_booked || state.tour_completed,
      actionLabel: "Start tour",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Welcome, {firstName}
        </h1>
        <p className="text-muted-foreground mt-2 max-w-xl">{welcomeSubtext}</p>
      </div>

      <div id="tour-onboarding-finish" className="grid gap-4">
        {steps.map((step, index) => (
          <Card
            key={step.id}
            className={cn(
              "transition-opacity bg-[#111] border-white/10",
              step.id === "tour" && !isTourChecklistPhase
                ? "border-dashed bg-transparent"
                : "",
              (step.locked || step.done) &&
                !isTourChecklistPhase &&
                "opacity-50",
            )}
          >
            <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex gap-4 items-start">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold",
                    step.done || step.locked
                      ? "bg-white/5 text-muted-foreground"
                      : "bg-primary/20 text-primary",
                  )}
                >
                  <span>{index + 1}</span>
                </div>
                <div>
                  <h3
                    className={cn(
                      "font-semibold flex items-center gap-2",
                      step.done
                        ? "text-muted-foreground line-through decoration-muted-foreground/60"
                        : "text-white",
                    )}
                  >
                    {step.title}
                    {step.locked && !step.done && (
                      <Lock className="w-4 h-4 text-muted-foreground" />
                    )}
                  </h3>
                  <p
                    className={cn(
                      "text-sm mt-1 max-w-lg",
                      step.done
                        ? "text-muted-foreground/80 line-through decoration-muted-foreground/50"
                        : "text-muted-foreground",
                    )}
                  >
                    {step.description}
                  </p>
                </div>
              </div>
              {isTourChecklistPhase ? (
                <Badge
                  variant="outline"
                  className="shrink-0 bg-green-500/10 text-green-400 border-green-500/30"
                >
                  Done
                </Badge>
              ) : !step.done && !step.locked && step.href ? (
                <Link href={step.href}>
                  <Button className="bg-red-600 hover:bg-red-700 shrink-0">
                    {step.actionLabel ?? "Continue"}
                  </Button>
                </Link>
              ) : step.done ? (
                <Badge
                  variant="outline"
                  className="shrink-0 bg-white/5 text-muted-foreground border-white/10"
                >
                  Done
                </Badge>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      {isTourEnterExperienceStep && (
        <div className="flex justify-center pt-2">
          <Button
            id="tour-enter-experience"
            className="bg-red-600 hover:bg-red-700 px-8"
            onClick={() => {
              void completeTour();
              tour?.completeAction(HUB_TOUR_ACTIONS.ENTER_EXPERIENCE);
            }}
          >
            Enter Experience
          </Button>
        </div>
      )}
    </div>
  );
}

function ActiveDashboard() {
  const { currentUser } = useUser();
  const { hubUnlocked, tourActive } = useOnboarding();
  const tour = useTourUI();
  const isTourExperience = tourActive && !hubUnlocked;
  const showLiveStats = hubUnlocked;
  const { stats } = useMemberStats(
    showLiveStats ? currentUser?.id : undefined,
  );
  const [topPerformers, setTopPerformers] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const tourOpenDailyGoal =
    isTourExperience &&
    tour?.isRunning &&
    tour.currentStep?.actionRequired === HUB_TOUR_ACTIONS.OPEN_DAILY_GOAL;

  const tourDailyGoalExplain =
    isTourExperience &&
    tour?.isRunning &&
    tour.currentStep?.target === "#tour-daily-goal-speed-run";

  const displayStats = showLiveStats ? stats : EMPTY_MEMBER_STATS;

  const handleDailyCardClick = () => {
    setGoalModalOpen(true);
    if (tourOpenDailyGoal) {
      tour?.completeAction(HUB_TOUR_ACTIONS.OPEN_DAILY_GOAL);
    }
  };

  useEffect(() => {
    if (!isTourExperience || !tour?.isRunning) return;
    const target = tour.currentStep?.target;
    const action = tour.currentStep?.actionRequired;
    if (target === "#tour-daily-goal-speed-run") {
      setGoalModalOpen(true);
    } else if (action !== HUB_TOUR_ACTIONS.OPEN_DAILY_GOAL) {
      setGoalModalOpen(false);
    }
  }, [
    isTourExperience,
    tour?.isRunning,
    tour?.stepIndex,
    tour?.currentStep?.target,
    tour?.currentStep?.actionRequired,
  ]);

  const loadLeaderboard = useCallback(async () => {
    if (!currentUser?.id || !showLiveStats) return;
    const lb = await fetchLeaderboard(currentUser.id, "week").catch(() => null);
    if (lb) setTopPerformers(lb.currentWeek.entries.slice(0, 3));
  }, [currentUser?.id, showLiveStats]);

  useEffect(() => {
    if (!currentUser?.id) return;
    if (isTourExperience) {
      setTopPerformers(TOUR_TOP_PERFORMERS);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    void (async () => {
      if (cancelled) return;
      try {
        await loadLeaderboard();
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, isTourExperience, loadLeaderboard]);

  const hasApplied = showLiveStats && displayStats.totalApps > 0;

  const appsForRates = displayStats.totalApps || 1;
  const rateLabel = (pct: number) =>
    !showLiveStats ? "—" : `${pct}%`;
  const interviewCount = displayStats.interviewCount ?? 0;
  const denialCount = displayStats.denialCount ?? 0;
  const interviewRate =
    displayStats.interviewRate !== undefined
      ? displayStats.interviewRate
      : Math.round((interviewCount / appsForRates) * 100);
  const responseRate =
    displayStats.responseRate !== undefined
      ? displayStats.responseRate
      : Math.round(((interviewCount + denialCount) / appsForRates) * 100);

  if (isLoading && !(tourActive && !hubUnlocked)) {
    return <PageLoader variant="dashboard" className="min-h-[60vh]" />;
  }

  return (
    <div id="tour-dashboard-page" className="space-y-6">
      <div id="tour-dashboard-welcome">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {currentUser?.name?.split(" ")[0] || "there"}.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-8">
          <HoverCardWrapper>
            <DailyProgressCard
              id="tour-dashboard-daily"
              stats={displayStats}
              className="h-full"
              onClick={
                showLiveStats || tourOpenDailyGoal
                  ? handleDailyCardClick
                  : undefined
              }
            />
          </HoverCardWrapper>
          {(showLiveStats && currentUser?.id) || isTourExperience ? (
            <DailyGoalModal
              open={goalModalOpen}
              onOpenChange={(open) => {
                if (
                  !open &&
                  isTourExperience &&
                  tour?.isRunning &&
                  (tourDailyGoalExplain || tourOpenDailyGoal)
                ) {
                  return;
                }
                setGoalModalOpen(open);
              }}
              memberId={currentUser?.id}
              stats={displayStats}
              tourPreview={isTourExperience}
            />
          ) : null}
        </div>

        <div className="md:col-span-4">
          <HoverCardWrapper>
            <Card className="h-full border-none bg-[#c9352e] text-white flex flex-col justify-center items-center text-center p-8">
              <Zap className="w-10 h-10 mb-4" />
              <h3 className="text-2xl font-bold mb-2">
                {hasApplied ? "Keep it up" : "Start Applying"}
              </h3>
              <p className="text-white/90 text-sm mb-6 max-w-[220px]">
                {hasApplied
                  ? "Volume is the name of the game."
                  : "Log each application and build some momentum."}
              </p>
              <Link href="/applications" className="w-full">
                <Button
                  size="lg"
                  className="w-full bg-white text-[#c9352e] hover:bg-white/90 font-bold"
                >
                  {hasApplied ? "Keep Applying" : "Let's go"}
                </Button>
              </Link>
            </Card>
          </HoverCardWrapper>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 md:items-stretch">
        <HoverCardWrapper className="h-full">
          <Card id="tour-dashboard-week" className="bg-[#111] border-white/10 h-full">
            <CardHeader>
              <CardTitle className="text-base text-white">
                Applications Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-sm text-muted-foreground">
                  Submitted this week
                </span>
                <span className="font-mono font-bold text-white">
                  {displayStats.weeklyApps}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-sm text-muted-foreground">
                  Response rate
                </span>
                <Badge
                  variant="outline"
                  className="bg-blue-500/10 text-blue-400 border-blue-500/20"
                >
                  {rateLabel(responseRate)}
                </Badge>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-sm text-muted-foreground">
                  Interview rate
                </span>
                <Badge
                  variant="outline"
                  className="bg-success/10 text-success border-success/20"
                >
                  {rateLabel(interviewRate)}
                </Badge>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-sm text-muted-foreground">
                  Total Applications
                </span>
                <span className="font-mono font-bold text-white">
                  {displayStats.totalApps}
                </span>
              </div>
            </CardContent>
          </Card>
        </HoverCardWrapper>

        <HoverCardWrapper className="h-full">
          <Card className="bg-[#111] border-white/10 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base text-white">
                Top Performers
              </CardTitle>
              <Link href="/leaderboard">
                <Button variant="ghost" size="sm" className="text-xs">
                  View All
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {topPerformers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No data yet this week
                </p>
              ) : (
                topPerformers.map((entry) => (
                  <div
                    key={entry.applierId}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 bg-white/5",
                      entry.isCurrentUser && "ring-1 ring-primary",
                    )}
                  >
                    <span className="font-bold text-primary w-6">
                      {entry.rank}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">
                        {entry.name}
                        {entry.isCurrentUser && (
                          <span className="text-primary text-xs ml-1">(you)</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.applicationCount} apps · {entry.interviews}{" "}
                        interviews · {entry.denials} denials
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </HoverCardWrapper>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { hubUnlocked, tourActive, isLoading } = useOnboarding();
  const tour = useTourUI();

  const isTourChecklistPhase =
    tourActive &&
    tour?.isRunning &&
    (tour.currentStep?.target === "#tour-onboarding-finish" ||
      tour.currentStep?.actionRequired === HUB_TOUR_ACTIONS.ENTER_EXPERIENCE);

  const isTourInProgress =
    tourActive && tour?.isRunning && !isTourChecklistPhase;

  if (isLoading) {
    return <PageLoader variant="dashboard" text="Loading..." />;
  }

  if (isTourChecklistPhase) {
    return <OnboardingDashboard />;
  }

  if (!hubUnlocked && isTourInProgress) {
    return <ActiveDashboard />;
  }

  if (!hubUnlocked) {
    return <OnboardingDashboard />;
  }

  return <ActiveDashboard />;
}
