import { useState, useCallback, useMemo, useEffect } from "react";
import type { Step, CallBackProps } from "react-joyride";
import { waitForTourTarget } from "@/lib/hub-tour-utils";

export type TourSection =
  | "dashboard"
  | "job-criteria"
  | "documents"
  | "applications"
  | "interviews"
  | "leaderboard";

export interface TourStep extends Step {
  section: TourSection;
  actionRequired?: string;
  /** Sidebar / view-switch steps — not counted in section progress; minimal tooltip only */
  isTransition?: boolean;
  /** Intro/tooltip-only step — no dim overlay or red highlight (Academy welcome) */
  noHighlight?: boolean;
  isExplainer?: boolean;
  scrollTo?: string;
  /** Navigate here when this step becomes active */
  route?: string;
  /** Side effect when the user clicks Next on this step */
  tourOnNext?: "fireworks-tour-app";
}

interface UseTourOptions {
  steps: TourStep[];
  onComplete?: () => void;
  autoStart?: boolean;
}

export function useTour({ steps, onComplete, autoStart = true }: UseTourOptions) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [completedActions, setCompletedActions] = useState<Set<string>>(
    new Set(),
  );

  const currentStep = steps[stepIndex] as TourStep | undefined;

  const startTour = useCallback(() => {
    setStepIndex(0);
    setCompletedActions(new Set());
    setIsRunning(true);
  }, []);

  const stopTour = useCallback(() => {
    setIsRunning(false);
  }, []);

  const completeAction = useCallback(
    (actionId: string) => {
      setCompletedActions((prev) => {
        if (prev.has(actionId)) return prev;
        const next = new Set(prev);
        next.add(actionId);
        const step = steps[stepIndex];
        if (step?.actionRequired === actionId) {
          if (stepIndex < steps.length - 1) {
            setStepIndex(stepIndex + 1);
          } else {
            void Promise.resolve(onComplete?.()).finally(() => {
              setIsRunning(false);
            });
          }
        }
        return next;
      });
    },
    [stepIndex, steps, onComplete],
  );

  const handleJoyrideCallback = useCallback(
    (data: CallBackProps) => {
      const { action, index, status, type } = data;

      if (status === ("finished" as string) || status === ("skipped" as string)) {
        setIsRunning(false);
        onComplete?.();
        return;
      }

      if (type === "step:after") {
        const step = steps[index] as TourStep;
        if (action === "prev" && index > 0) {
          setStepIndex(index - 1);
          return;
        }
        if (
          step?.actionRequired &&
          !completedActions.has(step.actionRequired)
        ) {
          return;
        }
        if (action === "next") {
          if (step?.tourOnNext) {
            window.dispatchEvent(
              new CustomEvent("hub-tour:step-next", {
                detail: { effect: step.tourOnNext, stepIndex: index },
              }),
            );
          }
          setStepIndex(index + 1);
        }
      }
    },
    [steps, completedActions, onComplete],
  );

  // Academy-style: red ring on the target element (Joyride overlay disabled in hub-tour-runner)
  useEffect(() => {
    if (!isRunning) {
      document
        .querySelectorAll(".tour-highlight, .tour-highlight-fading")
        .forEach((el) => {
          el.classList.remove("tour-highlight", "tour-highlight-fading");
        });
      return;
    }
    const step = steps[stepIndex];
    if (!step?.target || typeof step.target !== "string") return;
    if (step.noHighlight) return;

    const prevStep = stepIndex > 0 ? steps[stepIndex - 1] : null;
    const sameTarget = prevStep?.target === step.target;
    const isGmail = step.target === "#tour-gmail-notification";

    let cancelled = false;
    let highlightTimer: ReturnType<typeof setTimeout> | undefined;

    const applyHighlight = () => {
      const el = document.querySelector(step.target as string);
      if (el) el.classList.add("tour-highlight");
    };

    const scheduleHighlight = () => {
      if (document.querySelector(step.target as string)) {
        applyHighlight();
        return;
      }
      void waitForTourTarget(step.target as string, 5000).then((found) => {
        if (!cancelled && found) applyHighlight();
      });
    };

    highlightTimer = window.setTimeout(
      scheduleHighlight,
      isGmail ? 520 : sameTarget ? 80 : 120,
    );

    return () => {
      cancelled = true;
      if (highlightTimer != null) window.clearTimeout(highlightTimer);
      const nextStep = steps[stepIndex + 1];
      if (nextStep?.target === step.target) return;

      const removeHighlight = () => {
        const el = document.querySelector(step.target as string);
        if (el) {
          el.classList.add("tour-highlight-fading");
          el.classList.remove("tour-highlight");
          window.setTimeout(
            () => el.classList.remove("tour-highlight-fading"),
            400,
          );
        }
      };

      const nextTarget =
        nextStep?.target && typeof nextStep.target === "string"
          ? (nextStep.target as string)
          : null;
      if (nextTarget) {
        void waitForTourTarget(nextTarget, 2000).then((found) => {
          if (found) {
            document.querySelector(nextTarget)?.classList.add("tour-highlight");
          }
          removeHighlight();
        });
      } else {
        window.setTimeout(removeHighlight, 180);
      }
    };
  }, [stepIndex, isRunning, steps]);

  useEffect(() => {
    if (!isRunning) return;
    const step = steps[stepIndex] as TourStep | undefined;
    if (!step?.scrollTo) return;
    const timer = setTimeout(() => {
      document
        .querySelector(step.scrollTo!)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    return () => clearTimeout(timer);
  }, [stepIndex, isRunning, steps]);

  const joyrideSteps: Step[] = useMemo(
    () =>
      steps.map((s) => ({
        ...s,
        disableBeacon: true,
        hideCloseButton: true,
        spotlightClicks: Boolean(
          s.actionRequired && !completedActions.has(s.actionRequired),
        ),
        disableOverlayClose: true,
        hideFooter:
          !!s.actionRequired && !completedActions.has(s.actionRequired),
      })),
    [steps, completedActions],
  );

  const goBack = useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    }
  }, [stepIndex]);

  return {
    stepIndex,
    isRunning,
    startTour,
    stopTour,
    completeAction,
    completedActions,
    currentStep,
    joyrideSteps,
    handleJoyrideCallback,
    totalSteps: steps.length,
    goBack,
    setIsRunning,
    setStepIndex,
  };
}
