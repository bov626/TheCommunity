import { cn } from "@/lib/utils";

type LeaderboardLoaderProps = {
  className?: string;
};

export function LeaderboardLoader({ className }: LeaderboardLoaderProps) {
  return <div className={cn("leaderboard-loader", className)} aria-hidden />;
}
