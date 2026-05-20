import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  TrendingUp,
  BarChart3,
  Trophy,
  ClipboardList,
  Calendar,
  Lock,
  CheckCircle2,
  Circle,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HoverCardWrapper } from "@/components/hover-card-wrapper";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { useState, useEffect } from "react";
import { fetchApplierStats, fetchLeaderboard, type ApplierStats } from "@/lib/api";
import { Grid } from "ldrs/react";
import "ldrs/react/Grid.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";
import type { LeaderboardEntry } from "@shared/schema";

const EMPTY_STATS: ApplierStats = {
  dailyApps: 0,
  dailyGoal: 25,
  timeWorked: "0:00",
  avgTimePerApp: "-",
  projectedFinish: "-",
  weeklyApps: 0,
  weeklyEarnings: 0,
  dailyEarnings: 0,
  estimatedBasePay: 0,
  interviewRate: 0,
  jobsWaiting: 0,
  totalApps: 0,
};

function OnboardingDashboard() {
  const { currentUser } = useUser();
  const { state, hubUnlocked } = useOnboarding();
  const firstName = currentUser?.name?.split(" ")[0] || "there";

  const steps = [
    {
      id: "questionnaire",
      title: "Complete the onboarding questionnaire",
      description:
        "Tell us about your background, target roles, and goals so we can tailor your resume rewrite.",
      done: state.questionnaire_completed,
      href: "/onboarding/questionnaire",
      icon: ClipboardList,
      locked: false,
    },
    {
      id: "schedule",
      title: "Book your resume rewrite call",
      description:
        "Schedule your consultation. Once booked, the full hub unlocks and you can explore every feature.",
      done: state.call_booked,
      href: "/onboarding/schedule",
      icon: Calendar,
      locked: !state.questionnaire_completed,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Welcome, {firstName}
        </h1>
        <p className="text-muted-foreground mt-2 max-w-xl">
          The first step is to complete your onboarding questionnaire, then book
          your resume rewrite call. After that, your application hub opens up.
        </p>
      </div>

      <div className="grid gap-4">
        {steps.map((step, index) => (
          <Card
            key={step.id}
            className={cn(
              "bg-[#111] border-white/10 transition-opacity",
              step.locked && "opacity-50",
            )}
          >
            <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex gap-4 items-start">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                    step.done
                      ? "bg-green-500/20 text-green-400"
                      : step.locked
                        ? "bg-white/5 text-muted-foreground"
                        : "bg-primary/20 text-primary",
                  )}
                >
                  {step.done ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <span className="font-bold">{index + 1}</span>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-white flex items-center gap-2">
                    {step.title}
                    {step.locked && <Lock className="w-4 h-4 text-muted-foreground" />}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 max-w-lg">
                    {step.description}
                  </p>
                </div>
              </div>
              {!step.done && !step.locked && (
                <Link href={step.href}>
                  <Button className="bg-red-600 hover:bg-red-700 shrink-0">
                    Start
                  </Button>
                </Link>
              )}
              {step.done && (
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                  Done
                </Badge>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!hubUnlocked && (
        <Card className="border-dashed border-white/10 bg-transparent">
          <CardContent className="py-8 text-center text-muted-foreground text-sm">
            <Lock className="w-8 h-8 mx-auto mb-3 opacity-40" />
            Applications, job criteria, documents, and leaderboard stay locked until
            your call is booked.
          </CardContent>
        </Card>
      )}

      {hubUnlocked && (
        <Card className="bg-primary/10 border-primary/30">
          <CardContent className="p-6 flex items-center gap-4">
            <Sparkles className="w-8 h-8 text-primary shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-white">Your hub is unlocked</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Explore applications, set your job criteria, and track your
                progress. A guided tour is coming soon.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ActiveDashboard() {
  const { currentUser } = useUser();
  const [stats, setStats] = useState<ApplierStats>(EMPTY_STATS);
  const [topPerformers, setTopPerformers] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showUnlockBanner, setShowUnlockBanner] = useState(true);

  useEffect(() => {
    if (!currentUser?.id) return;
    setIsLoading(true);
    Promise.all([
      fetchApplierStats(currentUser.id),
      fetchLeaderboard(currentUser.id, "week").catch(() => null),
    ])
      .then(([s, lb]) => {
        setStats(s);
        if (lb) setTopPerformers(lb.currentWeek.entries.slice(0, 3));
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [currentUser]);

  const percentComplete =
    stats.dailyGoal > 0 ? (stats.dailyApps / stats.dailyGoal) * 100 : 0;

  const avgAppsPerDay =
    stats.weeklyApps > 0
      ? (stats.weeklyApps / 7).toFixed(1)
      : "0";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <AnnotatedLoader text="Loading your dashboard...">
          <Grid {...ldrsAnimDefaults} size={58} speed={0.9} />
        </AnnotatedLoader>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {showUnlockBanner && (
        <Card className="bg-primary/10 border-primary/30">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <p className="text-sm text-white">
              Your hub is live. Start with{" "}
              <strong>Job Criteria</strong> to define your search, then log
              applications as you go.
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 text-muted-foreground"
              onClick={() => setShowUnlockBanner(false)}
            >
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      <div>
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
            <Card className="h-full border-white/10 bg-[#111]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-muted-foreground">
                  <Zap className="w-5 h-5 text-warning fill-warning" />
                  Daily Performance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-4xl font-bold text-white">
                        {stats.dailyApps}
                      </span>
                      <span className="text-muted-foreground ml-2">
                        / {stats.dailyGoal} apps
                      </span>
                    </div>
                    <span className="text-sm font-medium text-primary">
                      {Math.round(percentComplete)}% Complete
                    </span>
                  </div>
                  <Progress value={percentComplete} className="h-4 rounded-full bg-white/5" />
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-white">
                      {Math.max(0, stats.dailyGoal - stats.dailyApps)} more
                    </span>{" "}
                    to hit your daily goal
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <TrendingUp className="w-3 h-3" /> Avg time per apply
                    </div>
                    <div className="font-mono font-bold text-lg text-white">
                      {stats.avgTimePerApp}
                    </div>
                  </div>
                  <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <BarChart3 className="w-3 h-3" /> Avg apps / day
                    </div>
                    <div className="font-mono font-bold text-lg text-white">
                      {avgAppsPerDay}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </HoverCardWrapper>
        </div>

        <div className="md:col-span-4">
          <HoverCardWrapper>
            <Card className="h-full border-none bg-[#c9352e] text-white flex flex-col justify-center items-center text-center p-8">
              <Zap className="w-10 h-10 mb-4" />
              <h3 className="text-2xl font-bold mb-2">Keep applying</h3>
              <p className="text-white/90 text-sm mb-6 max-w-[220px]">
                Log each application and build momentum toward your goal.
              </p>
              <Link href="/applications" className="w-full">
                <Button
                  size="lg"
                  className="w-full bg-white text-[#c9352e] hover:bg-white/90 font-bold"
                >
                  Track applications
                </Button>
              </Link>
            </Card>
          </HoverCardWrapper>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <HoverCardWrapper>
          <Card className="bg-[#111] border-white/10">
            <CardHeader>
              <CardTitle className="text-base text-white">This Week</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-sm text-muted-foreground">Total Apps</span>
                <span className="font-mono font-bold text-white">
                  {stats.weeklyApps}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-sm text-muted-foreground">
                  Interview Rate
                </span>
                <Badge
                  variant="outline"
                  className="bg-success/10 text-success border-success/20"
                >
                  {stats.interviewRate}%
                </Badge>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-sm text-muted-foreground">All Time</span>
                <span className="font-mono font-bold text-white">
                  {stats.totalApps}
                </span>
              </div>
            </CardContent>
          </Card>
        </HoverCardWrapper>

        <HoverCardWrapper>
          <Card className="bg-[#111] border-white/10">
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
                        interviews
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
  const { hubUnlocked, isLoading } = useOnboarding();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Grid {...ldrsAnimDefaults} size={40} />
      </div>
    );
  }

  if (!hubUnlocked) {
    return <OnboardingDashboard />;
  }

  return <ActiveDashboard />;
}
