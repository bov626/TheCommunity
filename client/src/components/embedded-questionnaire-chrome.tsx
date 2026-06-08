import { ChevronLeft, ChevronRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared top chrome: ONBOARDING label, points, progress bar — same position on every step. */
export function EmbeddedQuestionnaireHeader({
  progress,
  points,
  pointsDelta,
  className,
}: {
  progress: number;
  points: number;
  pointsDelta?: number | null;
  className?: string;
}) {
  return (
    <header className={cn("mb-8 shrink-0 md:mb-10", embeddedContentClass, className)}>
      <div className="flex items-start justify-between gap-4 mb-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Onboarding
        </span>
        <div className="text-right min-h-5 flex items-center justify-end">
          <span className="text-sm font-semibold text-amber-400/90 tabular-nums leading-none">
            {points.toLocaleString()} pts
            {pointsDelta != null && pointsDelta > 0 && (
              <span className="ml-1.5 text-xs font-medium text-green-400/90 tabular-nums">
                +{pointsDelta}
              </span>
            )}
          </span>
        </div>
      </div>
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-zinc-950"
        role="progressbar"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-red-700/90 transition-[width] duration-300 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
    </header>
  );
}

const embeddedIntroShellClass =
  "relative flex flex-col h-full min-h-0 justify-center w-full";
/** Fills parent height so footer stays put; only the body scrolls. */
const embeddedShellClass =
  "relative flex flex-col h-full min-h-0 w-full";
const embeddedContentClass = "mx-auto w-full max-w-2xl px-2 md:px-4";
const embeddedBodyClass = `flex-1 min-h-0 overflow-y-auto py-4 md:py-6 ${embeddedContentClass}`;
const embeddedFooterClass = `shrink-0 pt-5 pb-2 border-t border-zinc-800/50 ${embeddedContentClass}`;
const embeddedHeadingClass =
  "mx-auto mb-8 max-w-2xl text-balance text-pretty text-center text-2xl font-semibold tracking-tight text-white md:text-3xl";

type Props = {
  progress: number;
  points: number;
  pointsDelta?: number | null;
  children: React.ReactNode;
  onBack?: () => void;
  onContinue?: () => void;
  onSubmit?: () => void;
  continueDisabled?: boolean;
  submitting?: boolean;
  isLastStep?: boolean;
  showBack?: boolean;
  /** When false, step provides its own action button (e.g. name confirmation). */
  showFooter?: boolean;
  /** Brief flash above the nav row (e.g. cover letter nudge). */
  footerMessage?: string | null;
  /** Persistent hint above Continue (e.g. Enter shortcut). */
  footerHint?: string | null;
  /** Random "Wow" / cheer burst above Continue. */
  cheerMessage?: string | null;
};

export function EmbeddedQuestionnaireChrome({
  progress,
  points,
  pointsDelta,
  children,
  onBack,
  onContinue,
  onSubmit,
  continueDisabled,
  submitting,
  isLastStep,
  showBack,
  showFooter = true,
  footerMessage,
  footerHint,
  cheerMessage,
}: Props) {
  return (
    <div className={embeddedShellClass}>
      <EmbeddedQuestionnaireHeader
        progress={progress}
        points={points}
        pointsDelta={pointsDelta}
      />

      <div className={embeddedBodyClass}>{children}</div>

      {showFooter && (
        <div className={embeddedFooterClass}>
          <div className="relative mb-3 h-5 shrink-0">
            {footerMessage ? (
              <p className="absolute inset-x-0 top-0 text-center text-sm font-medium text-amber-400/90 animate-in fade-in duration-200">
                {footerMessage}
              </p>
            ) : footerHint ? (
              <p className="absolute inset-x-0 top-0 text-center text-xs text-zinc-500 animate-in fade-in duration-300">
                {footerHint}
              </p>
            ) : null}
          </div>
          <div className="flex justify-between items-center w-full gap-4">
            <Button
              type="button"
              variant="ghost"
              onClick={onBack}
              disabled={!showBack || !onBack}
              className="gap-2 text-zinc-400 hover:text-white hover:bg-zinc-800/50 disabled:opacity-30 shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>

            <div className="relative shrink-0">
              {cheerMessage && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap animate-in fade-in zoom-in duration-200">
                  <Sparkles className="h-4 w-4 text-yellow-400" />
                  <span className="text-sm font-medium text-yellow-400">{cheerMessage}</span>
                  <Sparkles className="h-4 w-4 text-yellow-400" />
                </div>
              )}
              {isLastStep ? (
                <Button
                  type="button"
                  onClick={onSubmit}
                  disabled={submitting}
                  className="gap-2 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white border-0 shadow-lg shadow-red-500/20 disabled:opacity-50 px-8"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={onContinue}
                  disabled={continueDisabled}
                  className="gap-2 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white border-0 shadow-lg shadow-red-500/20 disabled:opacity-30 disabled:shadow-none px-8"
                >
                  Continue
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function EmbeddedQuestionnaireIntro({
  onStart,
  points = 0,
  pointsDelta,
}: {
  onStart: () => void;
  points?: number;
  pointsDelta?: number | null;
}) {
  return (
    <div className={embeddedIntroShellClass}>
      <EmbeddedQuestionnaireHeader
        progress={0}
        points={points}
        pointsDelta={pointsDelta}
      />

      <div className={embeddedBodyClass}>
        <div className="w-full space-y-6 text-center">
          <div className="space-y-3">
            <h2 className="text-balance text-pretty text-xl font-medium leading-snug tracking-tight text-white md:text-2xl">
              The quality of your answers directly influences the quality of your resume.
            </h2>
            <p className="text-sm text-muted-foreground md:text-base">
              This will take ~20 minutes.
            </p>
          </div>

          <Button
            type="button"
            onClick={onStart}
            className={cn(
              "mx-auto h-12 w-full max-w-md rounded-md font-medium",
              "bg-red-950 hover:bg-red-900 border border-red-800/80",
              "text-red-300/90",
            )}
          >
            I understand, lets go.
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Step 1 (resume) uses EmbeddedStepHeading with easter-egg title instead. */
export const EMBEDDED_STEP_HEADINGS: Record<number, string> = {
  2: "What is your Linkedin?",
  3: "Do you have a cover letter?",
  4: "Tell us about your career",
  5: "Your career story",
  6: "Palate cleanser",
  7: "Your impact",
  8: "How you think",
  9: "Quick trivia",
  10: "More about you",
  11: "Anything else?",
  12: "Your score",
};

type EmbeddedStepHeadingProps = {
  step: number;
  easterEggClaimed: boolean;
  onEasterEggClick: () => void;
};

export function EmbeddedStepHeading({
  step,
  easterEggClaimed,
  onEasterEggClick,
}: EmbeddedStepHeadingProps) {
  if (step === 0) return null;

  if (step === 1) {
    return (
      <h2 className={embeddedHeadingClass}>
        Now, let&apos;s determine a&nbsp;starting&nbsp;
        <span
          role="button"
          tabIndex={0}
          onClick={onEasterEggClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onEasterEggClick();
          }}
          className={`cursor-pointer transition-colors whitespace-nowrap ${easterEggClaimed ? "text-emerald-400" : "text-zinc-300 hover:text-zinc-100"}`}
          style={{
            animation: easterEggClaimed ? "none" : "subtle-sparkle 2s ease-in-out infinite",
          }}
        >
          point
        </span>
        .
        <style>{`
          @keyframes subtle-sparkle {
            0%, 100% { text-shadow: 0 0 2px rgba(255, 255, 255, 0.4), 0 0 6px rgba(255, 215, 0, 0.3); }
            50% { text-shadow: 0 0 6px rgba(255, 255, 255, 0.7), 0 0 12px rgba(255, 215, 0, 0.5); }
          }
        `}</style>
      </h2>
    );
  }

  const title = EMBEDDED_STEP_HEADINGS[step];
  if (!title) return null;

  return (
    <h2 className={embeddedHeadingClass}>{title}</h2>
  );
}
