import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy,
  Medal,
  Crown,
  Clock,
  Briefcase,
  XCircle,
  HandshakeIcon,
  Gift,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Send,
  Users,
} from "lucide-react";
import { fetchLeaderboard } from "@/lib/api";
import { Grid } from "ldrs/react";
import "ldrs/react/Grid.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";
import { useUser } from "@/lib/userContext";
import type { LeaderboardResponse, LeaderboardEntry } from "@shared/schema";

type TabValue = "current" | "last" | "alltime";

const EXPLAINER_STORAGE_KEY = "leaderboard-explainer-dismissed";

function formatWeekRange(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${s.toLocaleDateString("en-US", opts)} - ${e.toLocaleDateString("en-US", opts)}`;
}

function ExplainerCard() {
  const [open, setOpen] = useState(false);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!next) {
      localStorage.setItem(EXPLAINER_STORAGE_KEY, "true");
    }
  };

  return (
    <Card className="bg-[#111] border-white/10">
      <button
        onClick={toggle}
        className="w-full px-6 py-4 flex items-center gap-2 text-left"
      >
        <span className="text-sm font-medium text-white">
          What do we track &amp; why?
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>
      {open && (
        <CardContent className="pt-0 pb-5 px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Send className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Applications</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  More shots on goal means more chances for your client to land
                  interviews.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <XCircle className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Denials</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Denials are a good sign&mdash;they mean your applications are
                  actually being read by recruiters.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Interviews</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  The ultimate goal. Proof that your applications are landing and
                  making an impact.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Avg Time/App</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Speed creates opportunity. The faster each app takes, the more
                  chances you create for your client.
                </p>
              </div>
            </div>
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

        <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
          <div className="flex items-center gap-1.5 justify-center text-muted-foreground">
            <Briefcase className="w-3.5 h-3.5" />
            <span>{entry.interviews} interviews</span>
          </div>
          <div className="flex items-center gap-1.5 justify-center text-muted-foreground">
            <XCircle className="w-3.5 h-3.5" />
            <span>{entry.denials} denials</span>
          </div>
          <div className="flex items-center gap-1.5 justify-center text-muted-foreground">
            <HandshakeIcon className="w-3.5 h-3.5" />
            <span>{entry.offers} offers</span>
          </div>
          <div className="flex items-center gap-1.5 justify-center text-muted-foreground">
            <Clock className="w-3.5 h-3.5" />
            <span>{entry.avgTimePerApp}/app</span>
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
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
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
              <th className="text-right py-3 px-4 font-medium">Apps</th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Interviews
              </th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Denials
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Offers
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Avg Time
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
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
                  {entry.offers}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {entry.avgTimePerApp}
                </td>
              </tr>
            ))}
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
              <th className="text-right py-3 px-4 font-medium">Apps</th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Interviews
              </th>
              <th className="text-right py-3 px-4 font-medium hidden sm:table-cell">
                Denials
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Offers
              </th>
              <th className="text-right py-3 px-4 font-medium hidden md:table-cell">
                Avg Time
              </th>
            </tr>
          </thead>
          <tbody>
            {remaining.map((entry) => (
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
                  {entry.offers}
                </td>
                <td className="py-3 px-4 text-right text-muted-foreground hidden md:table-cell">
                  {entry.avgTimePerApp}
                </td>
              </tr>
            ))}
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
                {myEntry.offers} offers
              </td>
              <td className="py-4 px-4 text-right text-muted-foreground hidden md:table-cell">
                {myEntry.avgTimePerApp}/app
              </td>
            </tr>
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-64 bg-white/5" />
      <Skeleton className="h-16 w-full bg-white/5" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Skeleton className="h-64 bg-white/5" />
        <Skeleton className="h-72 bg-white/5" />
        <Skeleton className="h-56 bg-white/5" />
      </div>
      <Skeleton className="h-48 bg-white/5" />
    </div>
  );
}

export default function LeaderboardPage() {
  const { currentUser } = useUser();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [fullData, setFullData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingAllTime, setLoadingAllTime] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabValue>("current");

  const loadWeekData = () => {
    setLoading(true);
    setError(null);
    fetchLeaderboard(currentUser?.id, "week")
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadWeekData(); }, [currentUser?.id]);

  if (loading) return <LoadingSkeleton />;

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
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
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>

      {/* Weekly Bonus Banner */}
      <Card className="bg-[#111] border-yellow-400/30">
        <CardContent className="py-4 flex items-center gap-3">
          <Gift className="w-6 h-6 text-yellow-400 shrink-0" />
          <p className="text-sm text-white">
            <span className="font-semibold text-yellow-400">
              Weekly Performance Bonus
            </span>{" "}
            &mdash; The #1 applier each week earns a bonus when pay goes out
            Sunday at 10PM ET!
          </p>
        </CardContent>
      </Card>

      {/* Explainer Card */}
      <ExplainerCard />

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
        {tab === "last" && (
          <Badge variant="outline" className="ml-2 text-xs self-center">
            Final Results
          </Badge>
        )}
      </div>

      {/* Content based on tab */}
      {tab === "alltime" ? (
        loadingAllTime ? (
          <div className="flex items-center justify-center py-32">
            <AnnotatedLoader text="Loading all-time data...">
              <Grid {...ldrsAnimDefaults} size={58} speed={0.9} />
            </AnnotatedLoader>
          </div>
        ) : <FullRankingsTable entries={allTimeEntries} />
      ) : (
        <>
          {/* Podium */}
          <PodiumSection entries={weekEntries} />

          {/* Your stats row (when not in top 3) */}
          <YourStatsRow entries={weekEntries} />

          {/* Rankings Table (#4+) */}
          <RankingsTable entries={weekEntries} />
        </>
      )}

      {/* Team Total Card */}
      {data?.teamTotal && (
        <Card className="bg-[#111] border-white/10">
          <CardContent className="py-6">
            <div className="flex items-center gap-2 mb-5">
              <Send className="w-4 h-4 text-primary" />
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Team Applications Sent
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
