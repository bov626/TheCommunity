import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Zap, Flame, TrendingUp, BarChart3, PartyPopper } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ApplierStats } from "@/lib/api";

type DailyProgressCardProps = {
  stats: ApplierStats;
  className?: string;
  showGoalReached?: boolean;
  /** Brief +1 flash when an application is submitted (questionnaire-style). */
  appsDelta?: number | null;
  /** Pin to bottom of viewport (applications page). */
  fixed?: boolean;
  /** Minimal bar for applications page footer */
  variant?: "full" | "compact";
  id?: string;
  /** Opens daily goal picker (dashboard). */
  onClick?: () => void;
};

export function DailyProgressCard({
  stats,
  className,
  showGoalReached = false,
  appsDelta = null,
  fixed = false,
  variant = "full",
  id,
  onClick,
}: DailyProgressCardProps) {
  const [pulseGoal, setPulseGoal] = useState(showGoalReached);

  useEffect(() => {
    if (!showGoalReached) return;
    setPulseGoal(true);
    const t = window.setTimeout(() => setPulseGoal(false), 8000);
    return () => window.clearTimeout(t);
  }, [showGoalReached]);

  const percentComplete =
    stats.dailyGoal > 0 ? (stats.dailyApps / stats.dailyGoal) * 100 : 0;
  const avgAppsPerDay =
    stats.weeklyApps > 0 ? (stats.weeklyApps / 7).toFixed(1) : "0";
  const goalMet = stats.dailyGoal > 0 && stats.dailyApps >= stats.dailyGoal;

  const interactiveClass = onClick
    ? "cursor-pointer hover:border-white/20 hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    : "";

  if (variant === "compact") {
    const dock = (
      <Card
        id={id}
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={cn(
          "border-white/10 bg-[#111] transition-shadow duration-500",
          interactiveClass,
          fixed
            ? "rounded-xl shadow-lg shadow-black/40"
            : "rounded-none md:rounded-t-xl",
          pulseGoal && "ring-2 ring-inset ring-green-500/60",
          !fixed && pulseGoal && "shadow-lg shadow-green-500/20",
          className,
        )}
      >
        <CardContent className="py-3 px-4 md:px-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Zap className="w-4 h-4 text-warning fill-warning shrink-0" />
              <span className="font-medium">Daily Performance</span>
            </div>
            <div
              className="flex items-center gap-1.5 text-sm text-muted-foreground"
              title="Consecutive days hitting your daily apply goal"
            >
              <Flame className="w-4 h-4 text-orange-500 fill-orange-500/30 shrink-0" />
              <span className="font-semibold text-white tabular-nums">
                {stats.streakDays ?? 0}
              </span>
            </div>
          </div>
          {pulseGoal && goalMet ? (
            <p className="text-xs font-medium text-green-400 text-center animate-in fade-in duration-200">
              Daily goal reached — nice work!
            </p>
          ) : null}
          <div className="flex justify-between items-end gap-3">
            <div className="tabular-nums">
              <span className="relative inline-block align-baseline">
                <span className="text-4xl font-bold text-white tabular-nums">
                  {stats.dailyApps}
                </span>
                {appsDelta != null && appsDelta > 0 && (
                  <span
                    className="absolute -top-4 left-full ml-1 text-xs font-bold text-green-400 tabular-nums whitespace-nowrap animate-in fade-in slide-in-from-bottom-1 duration-300 pointer-events-none"
                    aria-hidden
                  >
                    +{appsDelta}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground ml-2">
                / {stats.dailyGoal} apps
              </span>
            </div>
            <span className="text-sm font-medium text-primary tabular-nums shrink-0">
              {Math.round(percentComplete)}% Complete
            </span>
          </div>
          <Progress
            value={Math.min(100, percentComplete)}
            className="h-4 rounded-full bg-white/5"
          />
        </CardContent>
      </Card>
    );

    if (fixed) {
      return (
        <div
          className="fixed bottom-0 left-0 right-0 z-30 md:left-64 pointer-events-none pb-4"
          data-testid="daily-progress-dock"
        >
          <div className="container max-w-6xl mx-auto px-4 md:px-8 pointer-events-auto">
            {dock}
          </div>
        </div>
      );
    }

    return dock;
  }

  return (
    <Card
      id={id}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "border-white/10 bg-[#111] transition-all duration-500",
        interactiveClass,
        pulseGoal && "ring-2 ring-green-500/60 shadow-lg shadow-green-500/20",
        className,
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="flex items-center gap-2 text-lg text-muted-foreground">
          <Zap className="w-5 h-5 text-warning fill-warning" />
          Daily Performance
        </CardTitle>
        <div
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
          title="Consecutive days hitting your daily apply goal"
        >
          <Flame className="w-4 h-4 text-orange-500 fill-orange-500/30 shrink-0" />
          <span className="font-semibold text-white tabular-nums">
            {stats.streakDays ?? 0}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {pulseGoal && goalMet && (
          <div className="flex items-center gap-2 rounded-lg border border-green-500/40 bg-green-500/15 px-4 py-3 text-green-400 animate-in fade-in zoom-in duration-300">
            <PartyPopper className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-semibold text-white">Daily goal crushed!</p>
              <p className="text-sm text-green-200/90">
                You hit {stats.dailyGoal} applications today. Keep the momentum.
              </p>
            </div>
          </div>
        )}
        <div className="space-y-2">
          <div className="flex justify-between items-end">
            <div>
              <span className="text-4xl font-bold text-white tabular-nums">
                {stats.dailyApps}
              </span>
              <span className="text-muted-foreground ml-2">
                / {stats.dailyGoal} apps
              </span>
            </div>
            <span className="text-sm font-medium text-primary tabular-nums">
              {Math.round(percentComplete)}% Complete
            </span>
          </div>
          <Progress
            value={Math.min(100, percentComplete)}
            className="h-4 rounded-full bg-white/5"
          />
          <p className="text-sm text-muted-foreground">
            {goalMet ? (
              <span className="font-medium text-green-400">
                Daily goal complete — nice work.
              </span>
            ) : (
              <>
                <span className="font-medium text-white tabular-nums">
                  {Math.max(0, stats.dailyGoal - stats.dailyApps)} more
                </span>{" "}
                to hit your daily goal
              </>
            )}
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
  );
}
