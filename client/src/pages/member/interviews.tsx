import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Calendar,
  Briefcase,
  ExternalLink,
  Loader2,
  Sparkles,
  Download,
  RefreshCw,
  Eye,
} from "lucide-react";
import { useUser } from "@/lib/userContext";
import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { HUB_TOUR_ACTIONS } from "@/lib/hub-tour-actions";
import { tourStepIndex } from "@/lib/hub-tour-steps";
import { cn } from "@/lib/utils";
import { TOUR_MOCK_JOB_DESCRIPTION } from "@/lib/hub-tour-mock-jd";
import { HOOLI_PRESET_PREP_DOC } from "@shared/hooliPrepDoc";
import { apiFetch } from "@/lib/api";
import type { Application } from "@shared/schema";
import { toast } from "sonner";
import { downloadPrepDocPdf } from "@/lib/prepDocPdf";
import { PageLoader } from "@/components/page-loader";

const TOUR_INTERVIEWS_SECTION_START = tourStepIndex(
  (s) => s.route === "/interviews" && s.target === "#tour-interview-prep",
);
const TOUR_PREP_OPEN_INDEX = tourStepIndex(
  (s) => s.actionRequired === HUB_TOUR_ACTIONS.OPEN_PREP_DIALOG,
);
const TOUR_PREP_DIALOG_CONTENT_INDEX = tourStepIndex(
  (s) => s.target === "#tour-prep-jd",
);
const TOUR_PREP_CLOSE_INDEX = tourStepIndex(
  (s) => s.actionRequired === HUB_TOUR_ACTIONS.CLOSE_PREP_DIALOG,
);

const TOUR_HOOLI_INTERVIEW: Application = {
  id: "tour-hooli-interview",
  company_name: "Hooli",
  job_title: "Head Dreamer",
  status: "interview",
  applied_date: new Date().toISOString().split("T")[0],
  job_url: "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)",
} as Application;

function isTourHooliApp(app: { id?: string; company_name?: string | null }) {
  return (
    app.id === TOUR_HOOLI_INTERVIEW.id ||
    app.company_name?.toLowerCase() === "hooli"
  );
}

export default function MemberInterviewsPage() {
  const { currentUser } = useUser();
  const { tourActive } = useOnboarding();
  const tour = useTourUI();
  const queryClient = useQueryClient();
  const [generateFor, setGenerateFor] = useState<Application | null>(null);
  const [viewPrepFor, setViewPrepFor] = useState<Application | null>(null);
  const [jdText, setJdText] = useState("");
  const [generatingPdfId, setGeneratingPdfId] = useState<string | null>(null);
  const [tourPrepDoc, setTourPrepDoc] = useState<string | null>(null);
  const [tourGenerating, setTourGenerating] = useState(false);
  const tourPrepListBtnRef = useRef<HTMLButtonElement>(null);

  const tourRunning = Boolean(tourActive && tour?.isRunning);
  const tourAction = tour?.currentStep?.actionRequired;
  const stepIndex = tour?.stepIndex ?? -1;

  const tourPrepDialogOpen =
    tourRunning &&
    Boolean(generateFor) &&
    stepIndex >= TOUR_PREP_DIALOG_CONTENT_INDEX &&
    stepIndex <= TOUR_PREP_CLOSE_INDEX;

  const tourPrepReady = Boolean(tourPrepDoc);
  const tourPrepReviewStep =
    tourPrepDialogOpen &&
    tourPrepReady &&
    tourAction !== HUB_TOUR_ACTIONS.RUN_PREP_GENERATE;

  const isTourGeneratePrepStep =
    tourRunning &&
    tourAction === HUB_TOUR_ACTIONS.OPEN_PREP_DIALOG;

  useEffect(() => {
    const btn = tourPrepListBtnRef.current;
    if (!btn || isTourGeneratePrepStep) return;
    btn.classList.remove("tour-highlight", "tour-highlight-fading");
  }, [isTourGeneratePrepStep, stepIndex]);

  const { data: interviewApps = [], isLoading } = useQuery({
    queryKey: ["member-interviews", currentUser?.id],
    queryFn: async () => {
      const response = await apiFetch(
        `/api/applications?client_id=${currentUser?.id}&limit=5000`,
      );
      if (!response.ok) throw new Error("Failed to fetch applications");
      const result = await response.json();
      return (result?.data ?? []).filter(
        (app: Application) => app.status?.toLowerCase() === "interview",
      );
    },
    enabled: !!currentUser?.id,
  });

  const displayApps = useMemo(() => {
    if (!tourRunning) return interviewApps;
    const hasHooli = interviewApps.some(
      (a) => a.company_name?.toLowerCase() === "hooli",
    );
    if (hasHooli) return interviewApps;
    if (
      tourAction === HUB_TOUR_ACTIONS.OPEN_PREP_DIALOG ||
      tourAction === HUB_TOUR_ACTIONS.RUN_PREP_GENERATE ||
      tourAction === HUB_TOUR_ACTIONS.CLOSE_PREP_DIALOG ||
      stepIndex >= TOUR_INTERVIEWS_SECTION_START
    ) {
      return [TOUR_HOOLI_INTERVIEW, ...interviewApps];
    }
    return interviewApps;
  }, [interviewApps, tourRunning, tourAction, stepIndex]);

  const generateMutation = useMutation({
    mutationFn: async ({ appId, jd }: { appId: string; jd: string }) => {
      const res = await apiFetch(`/api/applications/${appId}/generate-prep`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jd_text: jd }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to generate");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Prep doc generated!");
      queryClient.invalidateQueries({
        queryKey: ["member-interviews", currentUser?.id],
      });
      setGenerateFor(null);
      setJdText("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasPrep = (app: Application) => {
    if (tourRunning && isTourHooliApp(app)) {
      return Boolean(tourPrepDoc);
    }
    return Boolean((app as Application & { prep_doc?: string }).prep_doc);
  };

  const getPrep = (app: Application) =>
    isTourHooliApp(app) && tourPrepDoc
      ? tourPrepDoc
      : (app as Application & { prep_doc?: string }).prep_doc;

  const handleTourOpenPrep = (app: Application) => {
    setGenerateFor(app);
    setJdText(TOUR_MOCK_JOB_DESCRIPTION);
    setTourPrepDoc(null);
    tour?.completeAction(HUB_TOUR_ACTIONS.OPEN_PREP_DIALOG);
  };

  const handleTourGenerateInDialog = () => {
    setTourGenerating(true);
    window.setTimeout(() => {
      setTourPrepDoc(HOOLI_PRESET_PREP_DOC);
      setTourGenerating(false);
      tour?.completeAction(HUB_TOUR_ACTIONS.RUN_PREP_GENERATE);
    }, 1000);
  };

  const handleTourClosePrep = () => {
    setGenerateFor(null);
    setJdText("");
    tour?.completeAction(HUB_TOUR_ACTIONS.CLOSE_PREP_DIALOG);
  };

  useEffect(() => {
    if (!tourRunning) {
      setTourPrepDoc(null);
      setTourGenerating(false);
      setGenerateFor(null);
      setJdText("");
    }
  }, [tourRunning]);

  useEffect(() => {
    if (!tourRunning || tourPrepDialogOpen) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [stepIndex, tourRunning, tourPrepDialogOpen]);

  const downloadPdf = async (app: Application) => {
    setGeneratingPdfId(app.id);
    try {
      await downloadPrepDocPdf({
        ...app,
        prep_doc: getPrep(app),
      } as Application);
    } catch {
      toast.error("Failed to download PDF");
    } finally {
      setGeneratingPdfId(null);
    }
  };

  const openRegenerateFromView = (app: Application) => {
    setViewPrepFor(null);
    setGenerateFor(app);
    setJdText(app.job_description || "");
  };

  if (isLoading) {
    return <PageLoader variant="interviews" />;
  }

  const dialogOpen = tourRunning ? tourPrepDialogOpen : Boolean(generateFor);

  return (
    <OnboardingLockOverlay>
    <div id="tour-interview-prep" className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Interviews
        </h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Mark interviews from the Applications page, then generate prep
          documents here.
        </p>
      </div>

      {displayApps.length === 0 ? (
        <Card className="bg-[#111] border-white/10">
          <CardContent className="py-16 text-center text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No interviews yet. Update an application status to Interview.</p>
          </CardContent>
        </Card>
      ) : (
        <div
          className={cn(
            "space-y-4",
            tourPrepDialogOpen && "pointer-events-none opacity-40",
          )}
        >
          {displayApps.map((app: Application) => {
            const prepReady = hasPrep(app);
            const isTourHooli = isTourHooliApp(app);

            return (
            <Card
              key={app.id}
              className="bg-[#111] border-white/10 hover:border-white/20 transition-colors"
            >
              <CardContent className="py-3 px-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-3">
                    <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                      <Briefcase className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {app.company_name}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {app.job_title}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {prepReady ? (
                      <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                        Prep ready
                      </Badge>
                    ) : (
                      <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                        Needs prep
                      </Badge>
                    )}

                    {prepReady && !tourRunning ? (
                      <>
                        <Button
                          size="sm"
                          className="bg-red-600 hover:bg-red-700 gap-2"
                          onClick={() => setViewPrepFor(app)}
                        >
                          <Eye className="w-4 h-4" />
                          View prep
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          disabled={generatingPdfId === app.id}
                          onClick={() => downloadPdf(app)}
                        >
                          {generatingPdfId === app.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          Download PDF
                        </Button>
                      </>
                    ) : (
                    <Button
                      ref={isTourHooli ? tourPrepListBtnRef : undefined}
                      id={isTourGeneratePrepStep && isTourHooli ? "tour-generate-prep" : undefined}
                      size="sm"
                      className={cn(
                        "bg-red-600 hover:bg-red-700 gap-2",
                        tourRunning &&
                          isTourHooli &&
                          !isTourGeneratePrepStep &&
                          "opacity-50",
                      )}
                      disabled={
                        (tourRunning && isTourHooli && !isTourGeneratePrepStep) ||
                        (tourGenerating && isTourHooli)
                      }
                      onClick={() => {
                        if (tourRunning && isTourHooli && isTourGeneratePrepStep) {
                          handleTourOpenPrep(app);
                          return;
                        }
                        if (tourRunning && isTourHooli) return;
                        setGenerateFor(app);
                        setJdText(app.job_description || "");
                      }}
                    >
                      {tourGenerating && isTourHooli ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Generate prep
                        </>
                      )}
                    </Button>
                    )}

                    {app.job_url && !tourRunning && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(app.job_url, "_blank")}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
          })}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (tourPrepDialogOpen) {
            if (
              !open &&
              tourAction === HUB_TOUR_ACTIONS.CLOSE_PREP_DIALOG
            ) {
              handleTourClosePrep();
            }
            return;
          }
          if (!open) setGenerateFor(null);
        }}
      >
        <DialogContent
          closeButtonId={
            tourPrepDialogOpen ? "tour-prep-dialog-close" : undefined
          }
          className="bg-[#111] border-white/10 max-w-lg overflow-visible"
          onPointerDownOutside={(e) => {
            if (tourPrepDialogOpen) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (tourPrepDialogOpen) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-white pr-8">
              {generateFor && hasPrep(generateFor) ? "Regenerate" : "Generate"}{" "}
              prep doc
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              {generateFor?.company_name} — {generateFor?.job_title}
            </p>
          </DialogHeader>

          {tourPrepReviewStep && generateFor ? (
            <div className="space-y-2">
              {tourRunning && (
                <p className="text-xs text-amber-200/90 rounded-md border border-amber-500/25 bg-amber-500/10 px-3 py-2">
                  The real prep doc will be much more detailed.
                </p>
              )}
              <div
                id="tour-prep-doc-review"
                className="bg-black/50 rounded-lg p-6 text-sm text-muted-foreground whitespace-pre-wrap max-h-80 overflow-y-auto"
              >
                {getPrep(generateFor)}
              </div>
            </div>
          ) : (
            <div id="tour-prep-jd" className="space-y-2">
              <Label className="text-white/80">Job description</Label>
              <Textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={10}
                readOnly={tourPrepDialogOpen}
                tabIndex={tourPrepDialogOpen ? -1 : undefined}
                className={cn(
                  "bg-white/5 border-white/10 text-white",
                  tourPrepDialogOpen &&
                    "pointer-events-none focus-visible:ring-0 focus-visible:ring-offset-0",
                )}
                placeholder="Paste the full job description..."
              />
            </div>
          )}

          <DialogFooter>
            {!tourPrepDialogOpen && (
              <Button variant="ghost" onClick={() => setGenerateFor(null)}>
                Cancel
              </Button>
            )}
            {!tourPrepReviewStep && (
              <Button
                id="tour-prep-generate-btn"
                className="bg-red-600 hover:bg-red-700 gap-2"
                disabled={
                  !jdText.trim() ||
                  tourGenerating ||
                  generateMutation.isPending ||
                  (tourPrepDialogOpen &&
                    tourAction !== HUB_TOUR_ACTIONS.RUN_PREP_GENERATE)
                }
                onClick={() => {
                  if (tourRunning && generateFor) {
                    handleTourGenerateInDialog();
                    return;
                  }
                  generateFor &&
                    generateMutation.mutate({
                      appId: generateFor.id,
                      jd: jdText.trim(),
                    });
                }}
              >
                {tourGenerating || generateMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {generateFor && hasPrep(generateFor) && !tourRunning
                  ? "Regenerate"
                  : "Generate prep"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(viewPrepFor)}
        onOpenChange={(open) => {
          if (!open) setViewPrepFor(null);
        }}
      >
        <DialogContent className="bg-[#111] border-white/10 max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-white pr-8">
              Interview prep: {viewPrepFor?.company_name}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              {viewPrepFor?.job_title}
            </p>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto mt-2 min-h-0">
            <div className="bg-black/50 rounded-lg p-6 text-sm text-muted-foreground whitespace-pre-wrap prose prose-invert prose-sm max-w-none">
              {viewPrepFor ? getPrep(viewPrepFor) : ""}
            </div>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-4 border-t border-white/10 mt-4">
            <Button
              variant="outline"
              className="gap-2"
              disabled={!viewPrepFor || generatingPdfId === viewPrepFor.id}
              onClick={() => viewPrepFor && downloadPdf(viewPrepFor)}
            >
              {viewPrepFor && generatingPdfId === viewPrepFor.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Download PDF
            </Button>
            <div className="flex gap-2 sm:justify-end">
              <Button variant="ghost" onClick={() => setViewPrepFor(null)}>
                Close
              </Button>
              {viewPrepFor && !isTourHooliApp(viewPrepFor) && (
                <Button
                  className="bg-red-600 hover:bg-red-700 gap-2"
                  onClick={() => openRegenerateFromView(viewPrepFor)}
                >
                  <RefreshCw className="w-4 h-4" />
                  Regenerate
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
    </OnboardingLockOverlay>
  );
}
