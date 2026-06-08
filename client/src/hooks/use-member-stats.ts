import { useEffect } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { fetchApplierStats, type ApplierStats } from "@/lib/api";

const STATS_CACHE_PREFIX = "member-stats-cache:";

function readStatsCache(memberId: string): ApplierStats | undefined {
  try {
    const raw = sessionStorage.getItem(`${STATS_CACHE_PREFIX}${memberId}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as ApplierStats;
  } catch {
    return undefined;
  }
}

function writeStatsCache(memberId: string, stats: ApplierStats) {
  try {
    sessionStorage.setItem(
      `${STATS_CACHE_PREFIX}${memberId}`,
      JSON.stringify(stats),
    );
  } catch {
    // ignore quota / private mode
  }
}

async function fetchAndCacheMemberStats(
  memberId: string,
): Promise<ApplierStats> {
  const stats = await fetchApplierStats(memberId);
  writeStatsCache(memberId, stats);
  return stats;
}

export const EMPTY_MEMBER_STATS: ApplierStats = {
  dailyApps: 0,
  dailyGoal: 10,
  timeWorked: "0:00",
  avgTimePerApp: "-",
  projectedFinish: "-",
  weeklyApps: 0,
  weeklyEarnings: 0,
  dailyEarnings: 0,
  estimatedBasePay: 0,
  interviewRate: 0,
  responseRate: 0,
  jobsWaiting: 0,
  totalApps: 0,
  streakDays: 0,
};

export function memberStatsQueryKey(memberId: string) {
  return ["member-stats", memberId] as const;
}

export function useMemberStats(memberId: string | undefined) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: memberStatsQueryKey(memberId ?? ""),
    queryFn: () => fetchAndCacheMemberStats(memberId!),
    enabled: !!memberId,
    staleTime: 30_000,
    initialData: memberId ? readStatsCache(memberId) : undefined,
  });

  useEffect(() => {
    if (!memberId) return;
    const onStatsChanged = () => {
      void queryClient.invalidateQueries({
        queryKey: memberStatsQueryKey(memberId),
      });
    };
    window.addEventListener("member-stats-changed", onStatsChanged);
    return () =>
      window.removeEventListener("member-stats-changed", onStatsChanged);
  }, [memberId, queryClient]);

  return {
    stats: query.data ?? EMPTY_MEMBER_STATS,
    isStatsReady: query.isFetched || query.isError || query.data !== undefined,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}

export async function refreshMemberStats(
  queryClient: QueryClient,
  memberId: string,
): Promise<ApplierStats> {
  return queryClient.fetchQuery({
    queryKey: memberStatsQueryKey(memberId),
    queryFn: () => fetchAndCacheMemberStats(memberId),
  });
}

export function prefetchMemberStats(
  queryClient: QueryClient,
  memberId: string,
): Promise<void> {
  return queryClient.prefetchQuery({
    queryKey: memberStatsQueryKey(memberId),
    queryFn: () => fetchAndCacheMemberStats(memberId),
    staleTime: 30_000,
  });
}
