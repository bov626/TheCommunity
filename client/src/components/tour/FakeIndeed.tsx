import { useState } from "react";
import { cn } from "@/lib/utils";
import { MapPin, Clock, Copy, Check } from "lucide-react";

interface Job {
  title: string;
  company: string;
  location: string;
  salary: string;
  posted: string;
  description: string;
}

interface FakeIndeedProps {
  jobs: Job[];
  selectedJobIndex: number | null;
  onSelectJob: (index: number) => void;
  onCopyJD: (jdText: string) => void;
  allowedActions?: Set<string>;
  /** Tour copy step — show a persistent Copy button (hover overlay is unreliable under Joyride) */
  copyStepActive?: boolean;
}

export function FakeIndeed({
  jobs,
  selectedJobIndex,
  onSelectJob,
  onCopyJD,
  allowedActions,
  copyStepActive = false,
}: FakeIndeedProps) {
  const [justCopied, setJustCopied] = useState(false);
  const isAllowed = (actionId: string) =>
    !allowedActions || allowedActions.has(actionId);
  const canCopy = copyStepActive || isAllowed("copy-jd");
  const selectedJob =
    selectedJobIndex !== null ? jobs[selectedJobIndex] : null;

  return (
    <div
      id="indeed-board-panel"
      className="overflow-visible rounded-xl border border-white/10 bg-[#0a0a0a]"
    >
      <div className="flex items-center gap-2 overflow-hidden rounded-t-xl border-b border-white/10 bg-[#1a1a1a] px-4 py-2.5">
        <div className="flex gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-500/80" />
          <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
          <div className="h-3 w-3 rounded-full bg-green-500/80" />
        </div>
        <div className="ml-2 flex-1 rounded-md bg-[#0a0a0a] px-3 py-1 font-mono text-xs text-gray-400">
          indeed.com/jobs?q=data+engineer
        </div>
      </div>

      <div className="border-b border-white/10 bg-[#111] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-[#2164f3]">indeed</span>
          <span className="ml-2 text-xs text-gray-500">
            {jobs.length} jobs found for &quot;data engineer&quot;
          </span>
        </div>
      </div>

      <div className="flex h-[500px]">
        <div
          id="indeed-job-list"
          className="w-[35%] shrink-0 overflow-y-auto border-r border-white/10"
        >
          {jobs.map((job, i) => (
            <button
              key={i}
              type="button"
              id={`indeed-job-${i + 1}`}
              onClick={() =>
                isAllowed(`click-job-${i + 1}`) && onSelectJob(i)
              }
              className={cn(
                "w-full border-b border-white/5 px-4 py-3 text-left transition-colors",
                selectedJobIndex === i
                  ? "border-l-2 border-l-[#2164f3] bg-[#2164f3]/10"
                  : "border-l-2 border-l-transparent hover:bg-white/5",
              )}
            >
              <h4 className="truncate text-sm font-semibold text-white">
                {job.title}
              </h4>
              <p className="mt-0.5 text-xs text-gray-400">{job.company}</p>
              <div className="mt-1.5 flex items-center gap-2 text-[10px] text-gray-500">
                <span className="flex items-center gap-0.5">
                  <MapPin className="h-2.5 w-2.5" /> {job.location}
                </span>
                <span>{job.salary}</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[10px] text-gray-500">
                <Clock className="h-2.5 w-2.5" /> {job.posted}
              </div>
            </button>
          ))}
        </div>

        <div className="w-[65%] min-w-0 overflow-hidden flex flex-col">
          {selectedJob ? (
            <div
              id="indeed-jd-section"
              className="relative flex h-full flex-col overflow-hidden p-4"
            >
              {canCopy && (
                <div className="mb-3 flex shrink-0 justify-end">
                  <button
                    type="button"
                    id="indeed-copy-btn"
                    onClick={() => {
                      if (!canCopy || justCopied) return;
                      void navigator.clipboard.writeText(
                        selectedJob.description,
                      );
                      onCopyJD(selectedJob.description);
                      setJustCopied(true);
                      window.setTimeout(() => setJustCopied(false), 2000);
                    }}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors",
                      justCopied
                        ? "bg-green-600 text-white"
                        : "bg-[#2164f3] text-white hover:bg-[#1a53d0]",
                    )}
                  >
                    {justCopied ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy Job Description
                      </>
                    )}
                  </button>
                </div>
              )}

              <h3 className="mb-1 shrink-0 text-lg font-bold text-white">
                {selectedJob.title}
              </h3>
              <p className="mb-3 shrink-0 text-sm text-gray-400">
                {selectedJob.company} - {selectedJob.location}
              </p>
              <p className="mb-3 shrink-0 text-xs font-medium text-[#2164f3]">
                {selectedJob.salary}
              </p>
              <pre className="min-h-0 flex-1 overflow-hidden whitespace-pre-wrap font-sans text-xs leading-relaxed text-gray-300">
                {selectedJob.description}
              </pre>
            </div>
          ) : (
            <div className="flex h-full min-h-[280px] items-center justify-center text-sm text-gray-500">
              Select a job to view details
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
