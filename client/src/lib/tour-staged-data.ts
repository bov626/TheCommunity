import type { LeaderboardEntry, LeaderboardResponse } from "@shared/schema";

/** Fixed top performers shown during the hub tour — same on dashboard and leaderboard. */
export const TOUR_TOP_PERFORMERS: LeaderboardEntry[] = [
  {
    rank: 1,
    applierId: "tour-lb-1",
    name: "Johnny Test",
    applicationCount: 1337,
    interviews: 26,
    denials: 217,
    offers: 0,
    avgTimePerApp: "6:42",
    isCurrentUser: false,
  },
  {
    rank: 2,
    applierId: "tour-lb-2",
    name: "Test Osterone",
    applicationCount: 420,
    interviews: 69,
    denials: 0,
    offers: 0,
    avgTimePerApp: "7:05",
    isCurrentUser: false,
  },
  {
    rank: 3,
    applierId: "tour-lb-3",
    name: "Test Icle",
    applicationCount: 67,
    interviews: 9,
    denials: 10,
    offers: 0,
    avgTimePerApp: "7:28",
    isCurrentUser: false,
  },
];

function tourWeekRange(offsetWeeks = 0) {
  const end = new Date();
  end.setDate(end.getDate() - offsetWeeks * 7);
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: end.toISOString().split("T")[0],
  };
}

/** Staged leaderboard for the hub tour — top 3 are fixed; current user has 1 app / 1 interview. */
export function buildTourLeaderboardResponse(
  memberName: string,
): LeaderboardResponse {
  const firstName = memberName.split(" ")[0] || "You";
  const currentUserEntry: LeaderboardEntry = {
    rank: 4,
    applierId: "tour-current-user",
    name: firstName,
    applicationCount: 1,
    interviews: 1,
    denials: 0,
    offers: 0,
    avgTimePerApp: "8:12",
    isCurrentUser: true,
  };

  const currentWeekEntries = [...TOUR_TOP_PERFORMERS, currentUserEntry];
  const weekApps = currentWeekEntries.reduce(
    (sum, entry) => sum + entry.applicationCount,
    0,
  );

  const currentRange = tourWeekRange(0);
  const lastRange = tourWeekRange(1);

  return {
    currentWeek: {
      ...currentRange,
      entries: currentWeekEntries,
    },
    lastWeek: {
      ...lastRange,
      entries: TOUR_TOP_PERFORMERS.map((entry) => ({ ...entry })),
    },
    allTime: {
      entries: currentWeekEntries.map((entry) => ({ ...entry })),
    },
    teamTotal: {
      week: weekApps,
      month: weekApps + 842,
      allTime: 128_450,
    },
    currentUserRank: 4,
  };
}
