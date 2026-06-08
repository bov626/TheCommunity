import { cn } from "@/lib/utils";
import jobLabWordmarkUrl from "/job-lab-wordmark.png";

type JobLabWordmarkProps = {
  className?: string;
};

/** JOB LAB wordmark used on the login screen and other branded surfaces. */
export function JobLabWordmark({ className }: JobLabWordmarkProps) {
  return (
    <img
      src={jobLabWordmarkUrl}
      alt="Job Lab"
      className={cn("h-14 w-auto object-contain", className)}
      draggable={false}
    />
  );
}
