import { motion, AnimatePresence } from "framer-motion";
import { AppWindow, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { FakeIndeed } from "@/components/tour/FakeIndeed";
import { TOUR_INDEED_JOBS } from "@/lib/tour-indeed-jobs";
import type { ReactNode } from "react";

type TourApplicationsWorkspaceProps = {
  activeView: "app" | "board";
  canSwitchApp: boolean;
  canSwitchBoard: boolean;
  onSwitchView: (view: "app" | "board") => void;
  selectedJobIndex: number | null;
  onSelectJob: (index: number) => void;
  onCopyJD: (text: string) => void;
  indeedAllowedActions: Set<string>;
  isFiltering?: boolean;
  copyStepActive?: boolean;
  reduceMotion?: boolean;
  wizard: ReactNode;
};

export function TourApplicationsWorkspace({
  activeView,
  canSwitchApp,
  canSwitchBoard,
  onSwitchView,
  selectedJobIndex,
  onSelectJob,
  onCopyJD,
  indeedAllowedActions,
  isFiltering = false,
  copyStepActive = false,
  reduceMotion = false,
  wizard,
}: TourApplicationsWorkspaceProps) {
  return (
    <div id="tour-applications-workspace" className="relative space-y-4 overflow-visible">
      {/* Fixed height slot so hiding the toggle during filter never shifts content */}
      <div
        id="tour-view-toggle"
        className="flex h-[38px] items-center justify-center"
        aria-hidden={isFiltering}
      >
        <div
          className={cn(
            "inline-flex rounded-lg border border-white/10 bg-[#111] p-0.5 transition-opacity duration-300",
            isFiltering && "pointer-events-none opacity-0",
          )}
        >
          <button
            id="tour-view-app-btn"
            type="button"
            onClick={() => canSwitchApp && onSwitchView("app")}
            className={cn(
              "flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
              activeView === "app"
                ? "bg-white text-black"
                : canSwitchApp
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 cursor-not-allowed",
            )}
          >
            <AppWindow className="w-3.5 h-3.5" />
            Lab
          </button>
          <button
            id="tour-view-board-btn"
            type="button"
            onClick={() => canSwitchBoard && onSwitchView("board")}
            className={cn(
              "flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
              activeView === "board"
                ? "bg-[#2164f3] text-white"
                : canSwitchBoard
                  ? "text-gray-400 hover:text-white"
                  : "text-gray-600 cursor-not-allowed",
            )}
          >
            <Monitor className="w-3.5 h-3.5" />
            Job Board
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {activeView === "app" ? (
          <motion.div
            key="tour-app-view"
            initial={reduceMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: 16 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            id="tour-wizard-panel"
            className="bg-[#111] border border-white/10 rounded-xl p-4"
          >
            {wizard}
          </motion.div>
        ) : (
          <motion.div
            key="tour-board-view"
            className="overflow-visible"
            initial={reduceMotion ? false : { opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -16 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            <FakeIndeed
              jobs={[...TOUR_INDEED_JOBS]}
              selectedJobIndex={selectedJobIndex}
              onSelectJob={onSelectJob}
              onCopyJD={onCopyJD}
              allowedActions={indeedAllowedActions}
              copyStepActive={copyStepActive}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
