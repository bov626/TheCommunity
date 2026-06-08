import { useEffect, useState, useCallback, useMemo } from "react";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { HUB_TOUR_ACTIONS } from "@/lib/hub-tour-actions";
import {
  TOUR_FILTER_DURATION_MS,
  TOUR_MOCK_FILTER_RESULT,
  TOUR_MOCK_JOB_DESCRIPTION,
} from "@/lib/hub-tour-mock-jd";
import { TOUR_INDEED_JOB_INDEX } from "@/lib/tour-indeed-jobs";
import { tourStepIndex } from "@/lib/hub-tour-steps";
import { TOUR_STEP_TOUR_WORKSPACE } from "@/lib/hub-tour-utils";
import type { JobFilterResult } from "@/lib/api";

const BOARD_TARGETS = new Set([
  "#indeed-board-panel",
  "#indeed-job-list",
  "#indeed-job-2",
  "#indeed-copy-btn",
]);

export function useHubTourAppliedPage({
  setMemberView,
  setFilterJD,
  setFilterResult,
  setIsFiltering,
  filterJD,
  onTourAppSubmitted,
}: {
  setMemberView: (v: "add" | "all") => void;
  setFilterJD: (v: string) => void;
  setFilterResult: (r: JobFilterResult | null) => void;
  setIsFiltering: (v: boolean) => void;
  filterJD: string;
  onTourAppSubmitted?: () => void;
}) {
  const { tourActive } = useOnboarding();
  const tour = useTourUI();
  const [tourWorkspace, setTourWorkspace] = useState(false);
  const [activeView, setActiveView] = useState<"app" | "board">("app");
  const [selectedJobIndex, setSelectedJobIndex] = useState<number | null>(null);
  const [fireworks, setFireworks] = useState(false);
  const [tourWizardStep, setTourWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [tourAppCount, setTourAppCount] = useState(0);

  const stepIndex = tour?.stepIndex ?? -1;
  const action = tour?.currentStep?.actionRequired;
  const target = tour?.currentStep?.target ?? "";

  const wizardProceedIndex = tourStepIndex(
    (s) => s.target === "#tour-wizard-next",
  );
  const clientGptIntroIndex = tourStepIndex(
    (s) => s.title === "ClientGPT" && s.target === "#tour-clientgpt-panel",
  );
  const tailorIntroIndex = tourStepIndex(
    (s) => s.title === "Tailor resume" && s.target === "#tour-tailor-panel",
  );
  const addJobStepIndex = tourStepIndex(
    (s) => s.target === "#tour-add-job-fields" && s.title === "Log the job",
  );
  const myAppsTabIndex = tourStepIndex(
    (s) => s.actionRequired === HUB_TOUR_ACTIONS.SWITCH_MY_APPLICATIONS,
  );

  useEffect(() => {
    if (!tourActive || !tour?.isRunning) {
      setTourWorkspace(false);
      setActiveView("app");
      setSelectedJobIndex(null);
      setFireworks(false);
      setTourWizardStep(1);
      setTourAppCount(0);
      return;
    }

    setMemberView("add");

    if (stepIndex >= TOUR_STEP_TOUR_WORKSPACE) {
      setTourWorkspace(true);
    } else {
      setTourWorkspace(false);
      setActiveView("app");
      setSelectedJobIndex(null);
    }

    if (stepIndex >= addJobStepIndex) {
      setTourWizardStep(4);
    } else if (stepIndex >= clientGptIntroIndex) {
      setTourWizardStep(3);
    } else if (stepIndex >= tailorIntroIndex || stepIndex > wizardProceedIndex) {
      setTourWizardStep(2);
    } else {
      setTourWizardStep(1);
    }

    const switched = tour?.completedActions?.has(
      HUB_TOUR_ACTIONS.SWITCH_MY_APPLICATIONS,
    );
    if (stepIndex > myAppsTabIndex || (stepIndex === myAppsTabIndex && switched)) {
      setMemberView("all");
    }
  }, [
    tourActive,
    tour?.isRunning,
    stepIndex,
    setMemberView,
    wizardProceedIndex,
    clientGptIntroIndex,
    tailorIntroIndex,
    addJobStepIndex,
    myAppsTabIndex,
    tour?.completedActions,
  ]);

  useEffect(() => {
    if (!tourWorkspace || !tour?.isRunning) return;

    const switchedToBoard = tour?.completedActions?.has(
      HUB_TOUR_ACTIONS.SWITCH_JOB_BOARD,
    );

    if (
      target === "#tour-view-toggle" ||
      (target === "#tour-view-board-btn" && !switchedToBoard)
    ) {
      setActiveView("app");
      return;
    }

    if (typeof target === "string" && BOARD_TARGETS.has(target) && switchedToBoard) {
      setActiveView("board");
    }

    if (
      target === "#tour-wizard-panel" ||
      target === "#tour-filter-result" ||
      target === "#tour-tailor-panel" ||
      target === "#tour-clientgpt-panel" ||
      target === "#tour-add-job-fields" ||
      target === "#tour-submit-application"
    ) {
      setActiveView("app");
    }
  }, [tourWorkspace, tour?.isRunning, target, tour?.completedActions]);

  const allowedActions = useMemo(() => {
    const set = new Set(tour?.completedActions ?? []);
    if (action) set.add(action);
    return set;
  }, [tour?.completedActions, action]);

  const indeedAllowedActions = useMemo(() => {
    const set = new Set<string>();
    if (allowedActions.has(HUB_TOUR_ACTIONS.CLICK_TOUR_JOB)) {
      set.add(`click-job-${TOUR_INDEED_JOB_INDEX + 1}`);
    }
    if (allowedActions.has(HUB_TOUR_ACTIONS.COPY_TOUR_JD)) {
      set.add("copy-jd");
    }
    return set;
  }, [allowedActions]);

  const canSwitchBoard = allowedActions.has(HUB_TOUR_ACTIONS.SWITCH_JOB_BOARD);
  const canSwitchApp = allowedActions.has(HUB_TOUR_ACTIONS.SWITCH_TO_APP);
  const canSwitchMyApps = allowedActions.has(
    HUB_TOUR_ACTIONS.SWITCH_MY_APPLICATIONS,
  );

  const complete = useCallback(
    (id: string) => {
      tour?.completeAction(id);
    },
    [tour],
  );

  const onTourSubmit = useCallback(() => {
    setTourAppCount(1);
    onTourAppSubmitted?.();
    setFireworks(true);
    complete(HUB_TOUR_ACTIONS.TOUR_SUBMIT_APP);
    window.setTimeout(() => setFireworks(false), 1500);
  }, [onTourAppSubmitted, complete]);

  const runTourFilter = useCallback(() => {
    if (!filterJD.trim()) {
      setFilterJD(TOUR_MOCK_JOB_DESCRIPTION);
    }
    setFilterResult(null);
    setIsFiltering(true);
    window.setTimeout(() => {
      setFilterResult(TOUR_MOCK_FILTER_RESULT);
      setIsFiltering(false);
      complete(HUB_TOUR_ACTIONS.RUN_TOUR_FILTER);
    }, TOUR_FILTER_DURATION_MS);
  }, [
    filterJD,
    setFilterJD,
    setFilterResult,
    setIsFiltering,
    complete,
  ]);

  const handleSwitchView = useCallback(
    (view: "app" | "board") => {
      if (view === "board" && !canSwitchBoard) return;
      if (view === "app" && !canSwitchApp) return;
      setActiveView(view);
      if (view === "board") complete(HUB_TOUR_ACTIONS.SWITCH_JOB_BOARD);
      if (view === "app") complete(HUB_TOUR_ACTIONS.SWITCH_TO_APP);
    },
    [canSwitchBoard, canSwitchApp, complete],
  );

  const handleSelectJob = useCallback(
    (index: number) => {
      if (index !== TOUR_INDEED_JOB_INDEX) return;
      setSelectedJobIndex(index);
      complete(HUB_TOUR_ACTIONS.CLICK_TOUR_JOB);
    },
    [complete],
  );

  const handleCopyJD = useCallback(
    (text: string) => {
      void navigator.clipboard.writeText(text);
      complete(HUB_TOUR_ACTIONS.COPY_TOUR_JD);
    },
    [complete],
  );

  const handleMemberTabChange = useCallback(
    (view: "add" | "all") => {
      if (view === "all" && canSwitchMyApps) {
        setMemberView("all");
        complete(HUB_TOUR_ACTIONS.SWITCH_MY_APPLICATIONS);
        return;
      }
      if (!tourActive || !tour?.isRunning) {
        setMemberView(view);
      }
    },
    [canSwitchMyApps, complete, setMemberView, tourActive, tour?.isRunning],
  );

  const tourRequireWizardNoQuestionsNext =
    action === HUB_TOUR_ACTIONS.WIZARD_NO_QUESTIONS_NEXT;

  return {
    tourWorkspace,
    activeView,
    selectedJobIndex,
    indeedAllowedActions,
    canSwitchApp,
    canSwitchBoard,
    handleSwitchView,
    handleSelectJob,
    handleCopyJD,
    handleMemberTabChange,
    fireworks,
    tourWizardStep,
    complete,
    runTourFilter,
    onTourSubmit,
    tourStepIndex: stepIndex,
    tourAction: action,
    isTourRunning: Boolean(tourActive && tour?.isRunning),
    tourRequireWizardNoQuestionsNext,
    copyStepActive:
      Boolean(tourActive && tour?.isRunning) &&
      action === HUB_TOUR_ACTIONS.COPY_TOUR_JD,
    tourAppCount,
  };
}
