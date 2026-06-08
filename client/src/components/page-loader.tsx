import { cn } from "@/lib/utils";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";
import { JobCriteriaLoader } from "@/components/JobCriteriaLoader";
import { LeaderboardLoader } from "@/components/LeaderboardLoader";
import { Grid } from "ldrs/react";
import "ldrs/react/Grid.css";
import { Metronome } from "ldrs/react";
import "ldrs/react/Metronome.css";
import { Trio } from "ldrs/react";
import "ldrs/react/Trio.css";
import { Orbit } from "ldrs/react";
import "ldrs/react/Orbit.css";

/** Matches loaders used on applier / client hub pages (ldrs + AnnotatedLoader). */
export type PageLoaderVariant =
  | "dashboard"
  | "applications"
  | "documents"
  | "interviews"
  | "criteria"
  | "leaderboard"
  | "default";

type LoaderConfig = {
  text: string;
  render: () => React.ReactNode;
};

const variantConfig: Record<PageLoaderVariant, LoaderConfig> = {
  dashboard: {
    text: "Loading your dashboard...",
    render: () => <Grid {...ldrsAnimDefaults} size={58} speed={0.9} />,
  },
  applications: {
    text: "Loading applications...",
    render: () => <Metronome {...ldrsAnimDefaults} size={40} speed={1.5} />,
  },
  documents: {
    text: "Loading documents...",
    render: () => <Trio {...ldrsAnimDefaults} speed={1.1} />,
  },
  interviews: {
    text: "Loading interviews...",
    render: () => <Orbit {...ldrsAnimDefaults} speed={1.1} />,
  },
  criteria: {
    text: "Loading job criteria...",
    render: () => <JobCriteriaLoader />,
  },
  leaderboard: {
    text: "Loading leaderboard...",
    render: () => <LeaderboardLoader />,
  },
  default: {
    text: "Loading...",
    render: () => <Grid {...ldrsAnimDefaults} size={48} speed={0.9} />,
  },
};

type PageLoaderProps = {
  variant?: PageLoaderVariant;
  /** Override default message for this variant */
  text?: string;
  className?: string;
  /** Shorter min-height for embedded panels (e.g. PDF viewer) */
  compact?: boolean;
};

export function PageLoader({
  variant = "default",
  text,
  className,
  compact = false,
}: PageLoaderProps) {
  const cfg = variantConfig[variant];
  return (
    <div
      className={cn(
        "flex items-center justify-center w-full",
        compact ? "py-12" : "min-h-[40vh] py-24",
        className,
      )}
    >
      <AnnotatedLoader text={text ?? cfg.text}>{cfg.render()}</AnnotatedLoader>
    </div>
  );
}

/** Inline loader for PDFs, modals, and small panels */
export function InlineLoader({
  text = "Loading...",
  className,
}: {
  text?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-center py-8", className)}>
      <AnnotatedLoader text={text}>
        <Grid {...ldrsAnimDefaults} size={36} speed={0.9} />
      </AnnotatedLoader>
    </div>
  );
}
