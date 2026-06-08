import type { TooltipRenderProps } from "react-joyride";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTourUI } from "@/lib/tour-ui-context";
import { getTourSectionProgress, HUB_TOUR_STEPS } from "@/lib/hub-tour-steps";

export function TourTooltip({
  continuous,
  index,
  step,
  backProps,
  primaryProps,
  tooltipProps,
  isLastStep,
}: TooltipRenderProps) {
  const tour = useTourUI();
  const hubStep = HUB_TOUR_STEPS[index];
  const isTransition = hubStep?.isTransition;
  const isActionGated = step.hideFooter;
  const canGoBack = index > 0 && !isTransition;
  const showProgress = !isTransition;
  const { position, total } = getTourSectionProgress(index);

  if (isTransition && isActionGated) {
    return (
      <div
        {...tooltipProps}
        tabIndex={-1}
        className="bg-[#1a1a1a] border border-white/10 rounded-xl p-4 shadow-2xl max-w-sm"
        data-testid="tour-tooltip"
      >
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse shrink-0" />
          <span className="text-xs text-yellow-500 font-medium">
            Complete the action to continue
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      {...tooltipProps}
      tabIndex={-1}
      className="bg-[#1a1a1a] border border-white/10 rounded-xl p-4 shadow-2xl max-w-sm"
      data-testid="tour-tooltip"
    >
      {step.title ? (
        <h3 className="font-semibold text-white text-sm mb-1">
          {step.title as string}
        </h3>
      ) : null}
      {step.content ? (
        <div
          className={
            step.title
              ? "text-sm text-gray-300 leading-relaxed whitespace-pre-line"
              : "text-sm text-white leading-relaxed whitespace-pre-line"
          }
        >
          {step.content}
        </div>
      ) : null}

      {!isActionGated && (
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-white/10">
          {canGoBack ? (
            <Button
              {...backProps}
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs h-7 px-2 text-muted-foreground hover:text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
              Back
            </Button>
          ) : (
            <span className="w-[52px]" />
          )}
          {showProgress ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {position} / {total}
            </span>
          ) : (
            <span />
          )}
          {continuous ? (
            <Button
              {...primaryProps}
              tabIndex={-1}
              size="sm"
              className="text-xs h-7 bg-red-600 hover:bg-red-700"
            >
              {isLastStep ? "Got it" : "Next"}
            </Button>
          ) : (
            <span className="w-[52px]" />
          )}
        </div>
      )}

      {isActionGated && !isTransition && (
        <div className="mt-3 pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {canGoBack ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs h-7 px-2 text-muted-foreground hover:text-white"
                onClick={() => tour?.goBack()}
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                Back
              </Button>
            ) : (
              <span className="w-[52px]" />
            )}
            {showProgress ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {position} / {total}
              </span>
            ) : (
              <span />
            )}
            <span className="w-[52px]" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse" />
            <span className="text-xs text-yellow-500 font-medium">
              Complete the action to continue
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
