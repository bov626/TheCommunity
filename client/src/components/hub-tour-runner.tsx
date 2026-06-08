import { useEffect, useState } from "react";
import Joyride, { type CallBackProps, EVENTS } from "react-joyride";
import { TourTooltip } from "@/components/tour/TourTooltip";
import { TourGmailNotification } from "@/components/tour/TourGmailNotification";
import { HUB_TOUR_STEPS } from "@/lib/hub-tour-steps";
import {
  attachTourClickGuard,
  getTourAllowedClickSelectors,
  syncTourClickableMarkers,
} from "@/lib/hub-tour-click-guard";
import {
  getTourStepTarget,
  isTourInteractionLocked,
  shouldShowTourGmailBanner,
  TOUR_STEP_GMAIL_LOOK,
  waitForTourTarget,
} from "@/lib/hub-tour-utils";
import { useTourUI } from "@/lib/tour-ui-context";
import { useOnboarding } from "@/lib/onboardingContext";

function useTourStepTargetReady(stepIndex: number, isRunning: boolean) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isRunning) {
      setReady(false);
      return;
    }

    const target = getTourStepTarget(stepIndex);
    if (!target || target === "body") {
      setReady(true);
      return;
    }

    const isGmail = target === "#tour-gmail-notification";
    const isDailyGoalModal = target === "#tour-daily-goal-speed-run";
    const isIndeedBoard = target === "#indeed-board-panel";
    const isViewToggle = target === "#tour-view-toggle";
    const isGeneratePrep = target === "#tour-generate-prep";

    const check = () => {
      if (document.querySelector(target)) {
        setReady(true);
        return true;
      }
      return false;
    };

    if (check()) return;

    setReady(false);
    let cancelled = false;

    const startWait = () => {
      void waitForTourTarget(target, 8000).then((found) => {
        if (!cancelled) setReady(found);
      });
    };

    if (isGmail) {
      window.setTimeout(startWait, 480);
    } else if (isDailyGoalModal) {
      window.setTimeout(startWait, 200);
    } else if (isIndeedBoard) {
      window.setTimeout(startWait, 250);
    } else if (isViewToggle) {
      window.setTimeout(startWait, 200);
    } else if (isGeneratePrep) {
      window.setTimeout(startWait, 200);
    } else {
      startWait();
    }

    return () => {
      cancelled = true;
    };
  }, [stepIndex, isRunning]);

  return ready;
}

/** Academy-style tour: Joyride tooltips only; dim + red ring via CSS on targets. */
export function HubTourSpotlight() {
  const tour = useTourUI();
  const { tourActive } = useOnboarding();
  const locked = isTourInteractionLocked(tourActive, tour);
  const stepIndex = tour?.stepIndex ?? 0;
  const isRunning = tour?.isRunning ?? false;
  const targetReady = useTourStepTargetReady(stepIndex, isRunning);
  const noHighlight = HUB_TOUR_STEPS[stepIndex]?.noHighlight;
  const stepTarget = getTourStepTarget(stepIndex);
  const canRunStep =
    noHighlight || !stepTarget || stepTarget === "body" || targetReady;

  useEffect(() => {
    document.body.classList.toggle("hub-tour-active", locked);
    const main = document.getElementById("hub-tour-main");
    main?.classList.toggle("hub-tour-dimmed", locked && !noHighlight);
    return () => {
      document.body.classList.remove("hub-tour-active");
      main?.classList.remove("hub-tour-dimmed");
    };
  }, [locked, noHighlight]);

  useEffect(() => {
    if (!locked) return;
    const detachGuard = attachTourClickGuard(true, stepIndex);
    const resync = () =>
      syncTourClickableMarkers(getTourAllowedClickSelectors(stepIndex));
    const observer = new MutationObserver(resync);
    observer.observe(document.body, { childList: true, subtree: true });
    const t = window.setTimeout(resync, 150);
    return () => {
      detachGuard();
      observer.disconnect();
      window.clearTimeout(t);
    };
  }, [locked, stepIndex]);

  useEffect(() => {
    if (!locked) return;
    const target = getTourStepTarget(stepIndex);
    if (
      target === "#tour-gmail-notification" ||
      target?.startsWith("#tour-prep-") ||
      target === "#tour-daily-goal-speed-run"
    ) {
      return;
    }
    const mainScroll = document.querySelector(
      "#hub-tour-main .hub-tour-main-content",
    );
    mainScroll?.scrollTo({ top: 0, behavior: "smooth" });
  }, [stepIndex, locked]);

  const handleCallback = (data: CallBackProps) => {
    if (data.type === EVENTS.TARGET_NOT_FOUND) {
      const selector = getTourStepTarget(data.index);
      if (selector) {
        void waitForTourTarget(selector, 3000);
      }
    }
    tour?.handleJoyrideCallback(data);
  };

  const showGmailBanner = shouldShowTourGmailBanner(stepIndex);
  const isPrepDialogStep = stepTarget?.startsWith("#tour-prep-") ?? false;
  const isDailyGoalDialogStep = stepTarget === "#tour-daily-goal-speed-run";
  const isDialogTourStep = isPrepDialogStep || isDailyGoalDialogStep;

  useEffect(() => {
    document.body.classList.toggle("hub-tour-prep-dialog", locked && isPrepDialogStep);
    return () => document.body.classList.remove("hub-tour-prep-dialog");
  }, [locked, isPrepDialogStep]);

  useEffect(() => {
    document.body.classList.toggle(
      "hub-tour-daily-goal-dialog",
      locked && isDailyGoalDialogStep,
    );
    return () => document.body.classList.remove("hub-tour-daily-goal-dialog");
  }, [locked, isDailyGoalDialogStep]);

  if (!locked || !tour) return null;

  return (
    <>
      <TourGmailNotification
        visible={showGmailBanner && stepIndex >= TOUR_STEP_GMAIL_LOOK}
        prefetch={showGmailBanner && stepIndex < TOUR_STEP_GMAIL_LOOK}
      />
      <Joyride
      key={`hub-tour-step-${stepIndex}`}
      steps={tour.joyrideSteps}
      stepIndex={stepIndex}
      run={isRunning && canRunStep}
      continuous
      disableOverlay
      showSkipButton={false}
      disableScrolling
      scrollToFirstStep={false}
      disableCloseOnEsc
      disableOverlayClose
      disableScrollParentFix
      spotlightClicks
      callback={handleCallback}
      tooltipComponent={TourTooltip}
      floaterProps={{
        styles: {
          floater: { zIndex: 10060 },
        },
        options: {
          preventOverflow: {
            boundariesElement: "viewport",
            padding: 24,
          },
          offset: isDialogTourStep ? 24 : 12,
        },
        hideArrow: noHighlight,
      }}
      styles={{
        options: { zIndex: 10000, arrowColor: "#1a1a1a" },
      }}
    />
    </>
  );
}
