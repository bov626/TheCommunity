import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Zap,
  TrendingUp,
  ArrowRight,
  Trophy,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HoverCardWrapper } from "@/components/hover-card-wrapper";
import { useUser } from "@/lib/userContext";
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

export default function DashboardPage() {
  const { currentUser } = useUser();
  const [stats, setStats] = useState<ApplierStats>(EMPTY_STATS);
  const [topPerformers, setTopPerformers] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
            <Card className="h-full border-white/10 shadow-lg relative overflow-hidden bg-[#111]">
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
                  <Progress
                    value={percentComplete}
                    className="h-4 rounded-full bg-white/5"
                  />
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
                      <TrendingUp className="w-3 h-3" /> Avg/App
                    </div>
                    <div className="font-mono font-bold text-lg text-white">
                      {stats.avgTimePerApp}
                    </div>
                  </div>
                  <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <ArrowRight className="w-3 h-3" /> Finish In
                    </div>
                    <div className="font-mono font-bold text-lg text-white">
                      {stats.projectedFinish}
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
              <Send className="w-10 h-10 mb-4" />
              <h3 className="text-2xl font-bold mb-2">Log applications</h3>
              <p className="text-white/90 text-sm mb-6 max-w-[220px]">
                Track every application you submit and build your streak.
              </p>
              <Link href="/applications" className="w-full">
                <Button
                  size="lg"
                  className="w-full bg-white text-[#c9352e] hover:bg-white/90 font-bold"
                >
                  GO TO APPLICATIONS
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
                topPerformers.map((entry, i) => (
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
