import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { BrowserChrome } from "@/components/BrowserChrome";
import { TOUR_MOCK_JOB_DESCRIPTION } from "@/lib/hub-tour-mock-jd";

type TourJobBoardProps = {
  boardActive: boolean;
  onSwitchBoard: () => void;
  onSelectJob: () => void;
  onCopyJd: () => void;
};

export function TourJobBoard({
  boardActive,
  onSwitchBoard,
  onSelectJob,
  onCopyJd,
}: TourJobBoardProps) {
  const [selected, setSelected] = useState(false);

  const handleSelectJob = () => {
    setSelected(true);
    onSelectJob();
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(TOUR_MOCK_JOB_DESCRIPTION);
    toast.success("Job description copied");
    onCopyJd();
  };

  return (
    <BrowserChrome url="jobs.example.com/search?q=senior+data+engineer">
      <div className="p-3 space-y-3 min-h-[320px]">
        <div id="tour-view-toggle" className="flex gap-2 border-b border-white/10 pb-2">
          <button
            type="button"
            className={cn(
              "px-3 py-1.5 rounded text-xs font-medium",
              !boardActive
                ? "bg-white/10 text-white"
                : "text-muted-foreground hover:text-white",
            )}
          >
            Jumpseat
          </button>
          <button
            type="button"
            id="tour-job-board-tab"
            className={cn(
              "px-3 py-1.5 rounded text-xs font-medium",
              boardActive
                ? "bg-primary/20 text-primary"
                : "text-muted-foreground hover:text-white",
            )}
            onClick={onSwitchBoard}
          >
            Job Board
          </button>
        </div>

        {boardActive && (
          <div className="grid grid-cols-1 gap-3">
            <div id="tour-job-list" className="space-y-2">
              <button
                type="button"
                id="tour-job-listing"
                onClick={handleSelectJob}
                className={cn(
                  "w-full text-left rounded-lg border p-3 transition-colors",
                  selected
                    ? "border-primary bg-primary/10"
                    : "border-white/10 hover:border-white/25 bg-white/5",
                )}
              >
                <p className="text-sm font-semibold text-white">
                  Senior Data Engineer
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Vertex Solutions · Remote
                </p>
              </button>
            </div>

            {selected && (
              <div id="tour-job-description-panel" className="rounded-lg border border-white/10 p-3 space-y-3">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Job description
                </p>
                <pre className="text-xs text-white/80 whitespace-pre-wrap font-sans max-h-32 overflow-y-auto">
                  {TOUR_MOCK_JOB_DESCRIPTION}
                </pre>
                <Button
                  type="button"
                  id="tour-copy-jd-btn"
                  size="sm"
                  className="w-full bg-red-600 hover:bg-red-700"
                  onClick={() => void handleCopy()}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Job Description
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </BrowserChrome>
  );
}
