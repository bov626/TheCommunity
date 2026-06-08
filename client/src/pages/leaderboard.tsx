import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Trophy,
  Medal,
  Crown,
  Clock,
  Briefcase,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Send,
  Users,
} from "lucide-react";
import { fetchLeaderboard } from "@/lib/api";
import { PageLoader } from "@/components/page-loader";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { buildTourLeaderboardResponse } from "@/lib/tour-staged-data";
import type { LeaderboardResponse, LeaderboardEntry } from "@shared/schema";
import { entryRates } from "@/lib/leaderboardRates";
import { cn } from "@/lib/utils";

type TabValue = "current" | "last" | "alltime";

const EXPLAINER_STORAGE_KEY = "leaderboard-explainer-dismissed";

const TRACKED_METRICS = [
  {
    icon: Send,
    title: "Applications",
    description: "More shots on goal.",
  },
  {
    icon: XCircle,
    title: "Denials",
    description:
      "Any response is good, they mean your applications are being read.",
  },
  {
    icon: Briefcase,
    title: "Interviews",
    description: "Outside of offers, this is the ultimate goal.",
  },
  {
    icon: Clock,
    title: "TPM",
    description:
      "Time per application, speed is critical if we want volume.",
  },
] as const;

function parseLeaderboardDate(value: string | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatWeekRange(start: string, end: string): string {
  const s = parseLeaderboardDate(start);
  const e = parseLeaderboardDate(end);
  if (!s || !e) return "";
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
  };
  return `${s.toLocaleDateString("en-US", opts)} – ${e.toLocaleDateString("en-US", opts)}`;
}

function ExplainerCard({
  forceOpen,
  onOpen,
}: {
  forceOpen?: boolean;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (forceOpen && !open) {
      setOpen(true);
      onOpen?.();
    }
  }, [forceOpen, open, onOpen]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      onOpen?.();
    } else {
      localStorage.setItem(EXPLAINER_STORAGE_KEY, "true");
    }
  };

  return (
    <Card
      id="tour-leaderboard-metrics"
      className={cn(
        "bg-[#111] border-white/10",
        !open && "h-9 overflow-hidden",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        className="w-full h-9 px-3 flex items-center justify-between gap-2 text-left"
      >
        <span className="text-sm font-medium text-white">
          What do we track &amp; why?
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        )}
      </button>
      {open && (
        <CardContent className="pt-0 pb-5 px-6">
          <div className="flex flex-col gap-4 sm:grid sm:grid-cols-2 sm:gap-4 lg:flex lg:flex-row lg:gap-6 w-full">
            {TRACKED_METRICS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex gap-3 min-w-0 w-full sm:w-auto lg:flex-1 lg:basis-0"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white">{title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function PodiumCard({
  entry,
  rank,
}: {
  entry: LeaderboardEntry;
  rank: 1 | 2 | 3;
}) {
  const config = {
    1: {
      icon: Crown,
      color: "text-yellow-400",
      border: "border-yellow-400/40",
      bg: "bg-yellow-400/5",
      size: "py-8",
      iconSize: "w-10 h-10",
      nameSize: "text-xl",
      countSize: "text-4xl",
      label: "1st Place",
    },
    2: {
      icon: Trophy,
      color: "text-gray-300",
      border: "border-gray-300/30",
      bg: "bg-gray-300/5",
      size: "py-6",
      iconSize: "w-8 h-8",
      nameSize: "text-lg",
      countSize: "text-3xl",
      label: "2nd Place",
    },
    3: {
      icon: Medal,
      color: "text-amber-600",
      border: "border-amber-600/30",
      bg: "bg-amber-600/5",
      size: "py-5",
      iconSize: "w-7 h-7",
      nameSize: "text-base",
      countSize: "text-2xl",
      label: "3rd Place",
    },
  }[rank];

  const Icon = config.icon;

  return (
    <Card
      className={`${config.bg} ${config.border} border ${entry.isCurrentUser ? "ring-2 ring-primary" : ""}`}
    >
      <CardContent className={`${config.size} text-center`}>
        <div className="flex justify-center mb-3">
          <Icon className={`${config.iconSize} ${config.color}`} />
        </div>
        <p className="text-xs text-muted-foreground mb-1">{config.label}</p>
        <p className={`${config.nameSize} font-bold text-white`}>
          {entry.name}
          {entry.isCurrentUser && (
            <span className="text-primary text-sm ml-2">(you)</span>
          )}
        </p>
        <p className={`${config.countSize} font-black ${config.color} mt-2`}>
          {entry.applicationCount}
        </p>
        <p className="text-xs text-muted-foreground mt-1">applications</p>

        <p
          className={`${rank === 1 ? "text-2xl" : rank === 2 ? "text-xl" : "text-lg"} font-bold text-white mt-4`}
        >
          {entry.avgTimePerApp}
          <span className="text-sm font-normal text-muted-foreground">/app</span>
        </p>

        <div className="flex justify-center gap-6 mt-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" />
            <span>{entry.interviews} interviews</span>
          </div>
          <div className="flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" />
            <span>{entry.denials} denials</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PodiumSection({ entries }: { entries: LeaderboardEntry[] }) {
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];

  if (!first) {
    return (
      <Card className="bg-[#111] border-white/10">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Trophy className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">
            The race starts now!
          </h3>
          <p className="text-muted-foreground">
            Be the first to submit an application this week.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      id="tour-leaderboard-podium"
      className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
    >
      {/* #2 - Left */}
      <div className="order-2 md:order-1">
        {second ? <PodiumCard entry={second} rank={2} /> : <div />}
      </div>
      {/* #1 - Center (elevated) */}
      <div className="order-1 md:order-2">
        <PodiumCard entry={first} rank={1} />
      </div>
      {/* #3 - Right */}
      <div className="order-3">
        {third ? <PodiumCard entry={third} rank={3} /> : <div />}
      </div>
    </div>
  );
}

function FullRankingsTable({ entries }: { entries: LeaderboardEntry[] }) {
  if (entries.length === 0) {
    return (
      <Card className="bg-[#111] border-white/10">
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">No application data yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#111] border-white/10">
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-muted-foreground">
              <th className="text-left py-3 px-4 font-medium">Rank</th>
              <th className="text-left py-3 px-4 font-medium">Name</th>
              <th className="text-right py-3 px-4 font-medium">Applications</th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Interviews
              </th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Denials
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Int. rate
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Resp. rate
              </th>
              <th className="text-right py-3 px-4 font-medium hidden lg:table-cell">
                Avg Time
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const { interviewRate, responseRate } = entryRates(entry);
              return (
              <tr
                key={entry.applierId}
                className={`border-b border-white/5 ${entry.isCurrentUser ? "bg-primary/10" : ""}`}
              >
                <td className="py-3 px-4 text-white font-medium">
                  #{entry.rank}
                </td>
                <td className="py-3 px-4 text-white">
                  {entry.name}
                  {entry.isCurrentUser && (
                    <span className="text-primary text-xs ml-2">(you)</span>
                  )}
                </td>
                <td className="py-3 px-4 text-right text-white font-semibold">
                  {entry.applicationCount}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden sm:table-cell">
                  {entry.interviews}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden sm:table-cell">
                  {entry.denials}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {interviewRate}%
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {responseRate}%
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden lg:table-cell">
                  {entry.avgTimePerApp}
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function RankingsTable({ entries }: { entries: LeaderboardEntry[] }) {
  // Show entries ranked #4+ excluding current user (they have their own row)
  const remaining = entries.filter((e) => e.rank > 3 && !e.isCurrentUser);

  if (remaining.length === 0) return null;

  return (
    <Card className="bg-[#111] border-white/10">
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-muted-foreground">
              <th className="text-left py-3 px-4 font-medium">Rank</th>
              <th className="text-left py-3 px-4 font-medium">Name</th>
              <th className="text-right py-3 px-4 font-medium">Applications</th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Interviews
              </th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Denials
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Int. rate
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Resp. rate
              </th>
              <th className="text-right py-3 px-4 font-medium hidden lg:table-cell">
                Avg Time
              </th>
            </tr>
          </thead>
          <tbody>
            {remaining.map((entry) => {
              const { interviewRate, responseRate } = entryRates(entry);
              return (
              <tr
                key={entry.applierId}
                className="border-b border-white/5"
              >
                <td className="py-3 px-4 text-white font-medium">
                  #{entry.rank}
                </td>
                <td className="py-3 px-4 text-white">{entry.name}</td>
                <td className="py-3 px-4 text-right text-white font-semibold">
                  {entry.applicationCount}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden sm:table-cell">
                  {entry.interviews}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden sm:table-cell">
                  {entry.denials}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {interviewRate}%
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {responseRate}%
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden lg:table-cell">
                  {entry.avgTimePerApp}
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function YourStatsRow({ entries }: { entries: LeaderboardEntry[] }) {
  const myEntry = entries.find((e) => e.isCurrentUser);
  if (!myEntry || myEntry.rank <= 3) return null;
  const leader = entries[0];
  const gap = leader ? leader.applicationCount - myEntry.applicationCount : 0;
  const { interviewRate, responseRate } = entryRates(myEntry);

  return (
    <Card className="bg-[#111] border-white/10">
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-white/5">
              <td className="py-4 px-4 text-muted-foreground font-medium w-16">
                #{myEntry.rank}
              </td>
              <td className="py-4 px-4">
                <span className="text-white font-medium">{myEntry.name}</span>
                <span className="text-primary text-xs ml-2">(you)</span>
                {gap > 0 && (
                  <span className="text-muted-foreground text-xs ml-3">
                    {gap} apps behind #1
                  </span>
                )}
              </td>
              <td className="py-4 px-4 text-right text-white font-semibold">
                {myEntry.applicationCount}
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden sm:table-cell">
                {myEntry.interviews} interviews
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden sm:table-cell">
                {myEntry.denials} denials
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden md:table-cell">
                {interviewRate}% int.
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden md:table-cell">
                {responseRate}% resp.
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden lg:table-cell">
                {myEntry.avgTimePerApp}/app
              </td>
            </tr>
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export default function LeaderboardPage() {
  const { currentUser } = useUser();
  const { tourActive, hubUnlocked } = useOnboarding();
  const tour = useTourUI();
  const isTourExperience = tourActive && !hubUnlocked;
  const metricsTourOpen =
    tour?.completedActions.has("open-metrics") ||
    tour?.currentStep?.actionRequired === "open-metrics";
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [fullData, setFullData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAllTime, setLoadingAllTime] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabValue>("current");

  const loadWeekData = () => {
    if (isTourExperience) {
      setData(
        buildTourLeaderboardResponse(currentUser?.name ?? "You"),
      );
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    fetchLeaderboard(currentUser?.id, "week")
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWeekData();
  }, [currentUser?.id, isTourExperience]);

  if (loading) return <PageLoader variant="leaderboard" />;

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Leaderboard
          </h1>
          <p
            id="tour-leaderboard-bonus"
            className="text-muted-foreground mt-1"
          >
            #1 each week gets a bonus. Rankings reset Sunday at 10PM EST.
          </p>
        </div>
        <Card className="bg-[#111] border-white/10">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
            <p className="text-white mb-4">Failed to load leaderboard</p>
            <button
              onClick={loadWeekData}
              className="px-4 py-2 bg-primary text-white rounded-md text-sm"
            >
              Retry
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const weekEntries =
    tab === "current"
      ? data?.currentWeek.entries || []
      : tab === "last"
        ? data?.lastWeek.entries || []
        : [];
  const allTimeEntries = data?.allTime?.entries || [];

  return (
    <div id="tour-leaderboard-page" className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Leaderboard
        </h1>
        <p id="tour-leaderboard-bonus" className="text-muted-foreground mt-1">
          #1 each week gets a bonus. Rankings reset Sunday at 10PM EST.
        </p>
      </div>

      <ExplainerCard
        forceOpen={tourActive ? metricsTourOpen : undefined}
        onOpen={() => tour?.completeAction("open-metrics")}
      />

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setTab("current")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "current"
              ? "bg-primary text-white"
              : "bg-white/5 text-muted-foreground hover:text-white"
          }`}
        >
          This Week
          {tab === "current" && data?.currentWeek && (
            <span className="ml-2 text-xs opacity-70">
              {formatWeekRange(
                data.currentWeek.startDate,
                data.currentWeek.endDate,
              )}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("last")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "last"
              ? "bg-primary text-white"
              : "bg-white/5 text-muted-foreground hover:text-white"
          }`}
        >
          Last Week
          {tab === "last" && data?.lastWeek && (
            <span className="ml-2 text-xs opacity-70">
              {formatWeekRange(
                data.lastWeek.startDate,
                data.lastWeek.endDate,
              )}
            </span>
          )}
        </button>
        <button
          onClick={() => {
            setTab("alltime");
            if (isTourExperience) {
              setData(buildTourLeaderboardResponse(currentUser?.name ?? "You"));
              return;
            }
            if (!fullData) {
              setLoadingAllTime(true);
              fetchLeaderboard(currentUser?.id)
                .then((d) => { setFullData(d); setData(d); })
                .catch((err) => setError(err.message))
                .finally(() => setLoadingAllTime(false));
            } else {
              setData(fullData);
            }
          }}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "alltime"
              ? "bg-primary text-white"
              : "bg-white/5 text-muted-foreground hover:text-white"
          }`}
        >
          All Time
        </button>
      </div>

      {/* Content based on tab */}
      {tab === "alltime" ? (
        loadingAllTime ? (
          <PageLoader
            variant="leaderboard"
            text="Loading all-time data..."
            className="py-32"
          />
        ) : (
          <FullRankingsTable entries={allTimeEntries} />
        )
      ) : (
        <div className="space-y-4">
          <PodiumSection entries={weekEntries} />
          <div id="tour-leaderboard-table" className="space-y-4 min-h-[48px]">
            <YourStatsRow entries={weekEntries} />
            <RankingsTable entries={weekEntries} />
          </div>
        </div>
      )}

      {/* Team Total Card */}
      {data?.teamTotal && (
        <Card id="tour-leaderboard-team" className="bg-[#111] border-white/10">
          <CardContent className="py-6">
            <div className="flex items-center gap-2 mb-5">
              <Send className="w-4 h-4 text-primary" />
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Applications From Everyone
              </p>
            </div>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <p className="text-3xl font-black text-white">
                  {data.teamTotal.week.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  This Week
                </p>
              </div>
              <div>
                <p className="text-3xl font-black text-white">
                  {data.teamTotal.month.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  This Month
                </p>
              </div>
              <div>
                <p className="text-3xl font-black text-white">
                  {data.teamTotal.allTime.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  All Time
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
