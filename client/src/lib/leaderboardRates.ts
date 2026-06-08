import type { LeaderboardEntry } from "@shared/schema";

export function entryRates(entry: LeaderboardEntry) {
  const apps = entry.applicationCount || 1;
  const interviewRate = Math.round((entry.interviews / apps) * 100);
  const responseRate = Math.round(
    ((entry.interviews + entry.denials) / apps) * 100,
  );
  return { interviewRate, responseRate };
}
