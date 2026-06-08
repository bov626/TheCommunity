import { cn } from "@/lib/utils";

type JobCriteriaLoaderProps = {
  className?: string;
};

export function JobCriteriaLoader({ className }: JobCriteriaLoaderProps) {
  return <div className={cn("job-criteria-loader", className)} aria-hidden />;
}
