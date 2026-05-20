import { useState, useEffect, useCallback } from "react";
import { useLocalStorage } from "react-use";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Building,
  Clock,
  ArrowRight,
  Flag,
  CheckCircle,
  Timer,
  Download,
  FileText,
  Briefcase,
  MessageSquare,
  Loader2,
  X,
  Plus,
  Copy,
  Target,
  Sparkles,
} from "lucide-react";
import {
  fetchClients,
  fetchApplier,
  fetchClientDocuments,
  apiFetch,
  askClientGPTAnswer,
  askClientGPTAnswers,
} from "@/lib/api";
import { toast } from "sonner";
import { useUser } from "@/lib/userContext";
import { motion, AnimatePresence } from "framer-motion";
import type { Client, ClientDocument } from "@shared/schema";
import { ClientCard } from "@/components/ClientCard";
import { Orbit } from "ldrs/react";
import "ldrs/react/Orbit.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";

// Feed API job type
interface FeedJob {
  job_id: number;
  job_title: string;
  company_name: string;
  job_url: string;
  linkedin_url?: string | null;
  optimized_resume_url?: string | null;
  client_id: string;
  location?: string;
  posted_date?: string;
  source?: string | null;
  match_strength?: "strong" | "moderate" | "weak" | "none" | null;
}

interface JobCardState {
  status: "idle" | "reviewing" | "applied" | "flagged";
  timerSeconds: number;
  isTimerRunning: boolean;
  isLoading: boolean;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export default function QueuePage() {
  const { currentUser } = useUser();
  const [filter, setFilter] = useState("all");
  const [jobStates, setJobStates] = useState<Record<string, JobCardState>>({});
  const [flagDialogOpen, setFlagDialogOpen] = useState(false);
  const [flaggingJobId, setFlaggingJobId] = useState<string | null>(null);
  const [flagComment, setFlagComment] = useState("");
  const [isFlagging, setIsFlagging] = useState(false);
  const [assignedClients, setAssignedClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useLocalStorage<string | null>("selectedClientID", null);
  const [clientDocuments, setClientDocuments] = useState<ClientDocument[]>([]);
  const [jobs, setJobs] = useState<FeedJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ClientGPT state
  const [showClientGPT, setShowClientGPT] = useState(false);
  const [gptQuestions, setGptQuestions] = useState<string[]>([""]);
  const [gptAnswers, setGptAnswers] = useState<string[]>([]);
  const [gptLoading, setGptLoading] = useState(false);
  const [gptError, setGptError] = useState("");
  const [activeJob, setActiveJob] = useState<FeedJob | null>(null);

  const handleAskClientGPT = async () => {
    const validQuestions = gptQuestions.filter((q) => q.trim());
    if (validQuestions.length === 0 || !assignedClient) return;

    setGptLoading(true);
    setGptError("");
    setGptAnswers([]);

    try {
      const jobContext = activeJob
        ? `${activeJob.job_title} at ${activeJob.company_name}`
        : "General inquiry";

      if (validQuestions.length === 1) {
        const data = await askClientGPTAnswer(
          assignedClient.id,
          jobContext,
          validQuestions[0],
        );
        setGptAnswers([data.answer || "No answer received"]);
      } else {
        const data = await askClientGPTAnswers(
          assignedClient.id,
          jobContext,
          validQuestions,
        );
        setGptAnswers(data.answers || []);
      }
    } catch (error: any) {
      setGptError(error.message || "Failed to get answer. Please try again.");
    } finally {
      setGptLoading(false);
    }
  };

  const addQuestion = () => {
    setGptQuestions((prev) => [...prev, ""]);
  };

  const removeQuestion = (index: number) => {
    setGptQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, value: string) => {
    setGptQuestions((prev) => prev.map((q, i) => (i === index ? value : q)));
  };

  const handleCopyAnswer = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const handleClearGPT = () => {
    setGptQuestions([""]);
    setGptAnswers([]);
    setGptError("");
  };

  // Fetch assigned clients based on logged-in applier
  useEffect(() => {
    if (!currentUser || currentUser.role !== "Applier") {
      setIsLoading(false);
      return;
    }

    // Fetch the applier's data to get their assigned_client_ids
    fetchApplier(currentUser.id)
      .then((applier) => {
        const assignedIds = applier.assigned_client_ids || [];
        if (assignedIds.length === 0) {
          console.log("No clients assigned to this applier");
          return;
        }

        // Fetch all clients and filter to only assigned ones
        return fetchClients().then((allClients) => {
          const assigned = allClients.filter((c) => assignedIds.includes(c.id));
          setAssignedClients(assigned);
          const isStoredValid = assigned.some((c) => c.id === selectedClientId);
          if (assigned.length > 0 && !isStoredValid) {
            setSelectedClientId(assigned[0].id);
          }
        });
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [currentUser]);

  const assignedClient = assignedClients.find((c) => c.id === selectedClientId) || null;

  // Fetch documents for the selected client
  useEffect(() => {
    if (!assignedClient) return;

    fetchClientDocuments(assignedClient.id)
      .then(setClientDocuments)
      .catch(console.error);
  }, [assignedClient]);

  // Fetch queue jobs from Feed API
  useEffect(() => {
    if (!currentUser) return;

    const fetchQueue = async () => {
      try {
        const res = await apiFetch(
          `/api/queue-jobs?applier_id=${currentUser.id}`,
        );
        if (!res.ok) throw new Error("Failed to fetch queue");
        const data = await res.json();
        setJobs(data);
      } catch (error) {
        console.error("Error fetching queue:", error);
      }
    };

    fetchQueue();
  }, [currentUser]);

  // Timer effect - runs every second for jobs with active timers
  useEffect(() => {
    const interval = setInterval(() => {
      setJobStates((prev) => {
        const updates: Record<string, JobCardState> = {};
        let hasUpdates = false;

        for (const [jobId, state] of Object.entries(prev)) {
          if (state.isTimerRunning) {
            hasUpdates = true;
            updates[jobId] = {
              ...state,
              timerSeconds: state.timerSeconds + 1,
            };
          }
        }

        if (hasUpdates) {
          return { ...prev, ...updates };
        }
        return prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleStartReview = useCallback(
    (job: FeedJob) => {
      const jobId = String(job.job_id);
      const state = jobStates[jobId];

      // Set this as the active job for ClientGPT context
      setActiveJob(job);

      // If already reviewing or applied, just open URL
      if (state?.status === "reviewing" || state?.status === "applied") {
        window.open(job.job_url, "_blank");
        return;
      }

      // Open job URL in new tab
      window.open(job.job_url, "_blank");

      // Start local timer (no backend call needed)
      setJobStates((prev) => ({
        ...prev,
        [jobId]: {
          status: "reviewing",
          timerSeconds: 0,
          isTimerRunning: true,
          isLoading: false,
        },
      }));

      toast.success("Review started! Timer is now running.");
    },
    [jobStates],
  );

  const handleApplied = useCallback(
    async (job: FeedJob) => {
      const jobId = String(job.job_id);
      const state = jobStates[jobId];

      if (!state || state.status !== "reviewing") {
        toast.error("Please start reviewing before marking as applied");
        return;
      }

      setJobStates((prev) => ({
        ...prev,
        [jobId]: { ...prev[jobId], isLoading: true, isTimerRunning: false },
      }));

      try {
        // Call Feed API to mark as applied
        const res = await apiFetch("/api/apply-job", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applier_id: currentUser?.id,
            job_id: job.job_id,
            client_id: job.client_id,
            duration_seconds: state.timerSeconds,
            job_title: job.job_title,
            company_name: job.company_name,
            job_url: job.job_url,
            linkedin_url: job.linkedin_url,
            source: job.source,
            optimized_resume_url: job.optimized_resume_url,
            match_strength: job.match_strength,
          }),
        });

        if (!res.ok) throw new Error("Failed to apply");

        // Remove job from queue
        setJobs((prev) => prev.filter((j) => j.job_id !== job.job_id));
        setJobStates((prev) => {
          const { [jobId]: removed, ...rest } = prev;
          return rest;
        });

        toast.success(
          `Application recorded! Time: ${formatTime(state.timerSeconds)}`,
        );
      } catch (error) {
        console.error("Error applying:", error);
        toast.error("Failed to record application");
        setJobStates((prev) => ({
          ...prev,
          [jobId]: { ...prev[jobId], isLoading: false, isTimerRunning: true },
        }));
      }
    },
    [jobStates, currentUser],
  );

  const openFlagDialog = (jobId: string) => {
    setFlaggingJobId(jobId);
    setFlagComment("");
    setFlagDialogOpen(true);
  };

  const handleFlagSubmit = async () => {
    if (!flaggingJobId || !flagComment.trim()) return;

    const job = jobs.find((j) => String(j.job_id) === flaggingJobId);
    if (!job) {
      toast.error("Job not found");
      return;
    }

    setIsFlagging(true);

    try {
      // Call Feed API to flag job
      const res = await apiFetch("/api/flag-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applier_id: currentUser?.id,
          job_id: job.job_id,
          comment: flagComment.trim(),
        }),
      });

      if (!res.ok) throw new Error("Failed to flag");

      // Remove job from queue
      setJobs((prev) => prev.filter((j) => j.job_id !== job.job_id));
      setJobStates((prev) => {
        const { [flaggingJobId]: removed, ...rest } = prev;
        return rest;
      });

      toast.success("Job flagged for admin review");
      setFlagDialogOpen(false);
    } catch (error) {
      console.error("Error flagging job:", error);
      toast.error("Failed to flag job");
    } finally {
      setIsFlagging(false);
    }
  };

  const getJobState = (jobId: string | number): JobCardState => {
    const key = String(jobId);
    return (
      jobStates[key] || {
        status: "idle",
        timerSeconds: 0,
        isTimerRunning: false,
        isLoading: false,
      }
    );
  };

  const filteredJobs = selectedClientId
    ? jobs.filter((j) => j.client_id === selectedClientId)
    : jobs;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <AnnotatedLoader text="Loading queue...">
          <Orbit {...ldrsAnimDefaults} speed={1.1} />
        </AnnotatedLoader>
      </div>
    );
  }

  if (currentUser?.isJunior) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center max-w-md mx-auto space-y-4">
        <div className="h-16 w-16 rounded-full bg-yellow-500/10 flex items-center justify-center">
          <Briefcase className="w-8 h-8 text-yellow-400" />
        </div>
        <h2 className="text-xl font-bold">Not Available Yet</h2>
        <p className="text-muted-foreground">
          This feature is not available for Junior Appliers. Please use the Applied jobs tab to add applications.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Review Queue</h1>
          <p className="text-muted-foreground">
            {filteredJobs.length} jobs waiting for review
          </p>
        </div>
      </div>

      {/* Client Context */}
      {assignedClient && (
        <ClientCard
          client={assignedClient}
          documents={clientDocuments}
          onClientGPT={() => {
            setShowClientGPT(!showClientGPT);
            if (showClientGPT) {
              handleClearGPT();
            }
          }}
          clientGPTDisabled={!activeJob}
          allClients={assignedClients.length > 1 ? assignedClients : undefined}
          selectedClientId={selectedClientId ?? undefined}
          onClientChange={setSelectedClientId}
        />
      )}

      {/* ClientGPT Floating Panel */}
      <AnimatePresence>
        {showClientGPT && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 right-4 w-96 bg-card border border-border rounded-lg shadow-lg z-50"
          >
            <div className="flex items-center justify-between p-3 border-b border-border bg-muted/30 rounded-t-lg">
              <div className="flex-1 min-w-0">
                <span className="font-medium text-sm flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  ClientGPT
                </span>
                {activeJob && (
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {activeJob.job_title} @ {activeJob.company_name}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => {
                  setShowClientGPT(false);
                  handleClearGPT();
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="p-4 space-y-3">
              {/* Question inputs */}
              <div className="space-y-2">
                {gptQuestions.map((q, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}.</span>
                    <Input
                      placeholder={i === 0 ? "Ask about their experience, skills, projects..." : "Another question..."}
                      value={q}
                      onChange={(e) => updateQuestion(i, e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && !gptLoading && handleAskClientGPT()
                      }
                      className="flex-1 text-sm bg-muted/50"
                      disabled={gptLoading}
                      data-testid={`input-client-gpt-question-${i}`}
                    />
                    {gptQuestions.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-red-400"
                        onClick={() => removeQuestion(i)}
                        disabled={gptLoading}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addQuestion}
                  disabled={gptLoading}
                  className="w-full border-dashed text-xs"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add Question
                </Button>
              </div>

              <Button
                size="sm"
                className="w-full"
                onClick={handleAskClientGPT}
                disabled={gptLoading || !gptQuestions.some((q) => q.trim())}
                data-testid="button-client-gpt-ask"
              >
                {gptLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {gptLoading ? "Generating..." : "Generate"}
              </Button>

              {gptError && (
                <div className="text-xs text-destructive bg-destructive/10 p-2 rounded">
                  {gptError}
                </div>
              )}

              {gptAnswers.length > 0 && (
                <div
                  className="space-y-3 max-h-64 overflow-y-auto"
                  data-testid="text-client-gpt-answer"
                >
                  {gptQuestions.filter((q) => q.trim()).map((q, i) => (
                    <div key={i} className="text-sm bg-muted/30 p-3 rounded-lg space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-muted-foreground font-medium">Q{i + 1}: {q}</p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0 text-muted-foreground"
                          onClick={() => handleCopyAnswer(gptAnswers[i] || "")}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                      <p className="whitespace-pre-wrap">{gptAnswers[i] || ""}</p>
                    </div>
                  ))}
                </div>
              )}

              {(gptQuestions.some((q) => q.trim()) || gptAnswers.length > 0) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs text-muted-foreground"
                  onClick={handleClearGPT}
                  disabled={gptLoading}
                >
                  Clear
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Job List */}
      <div className="space-y-4">
        {filteredJobs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="p-12 text-center">
              <div className="text-muted-foreground space-y-2">
                <Briefcase className="w-12 h-12 mx-auto opacity-30" />
                <h3 className="text-lg font-medium">No jobs in queue</h3>
                <p className="text-sm">
                  Jobs will appear here once they are added to the system.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredJobs.map((job) => {
            const jobId = String(job.job_id);
            const state = getJobState(jobId);
            const hasStarted = state.status === "reviewing";
            const isApplied = state.status === "applied";
            const isFlagged = state.status === "flagged";
            const isCompleted = isApplied || isFlagged;
            const isStrongMatch = job.match_strength === "strong";

            return (
              <Card
                key={job.job_id}
                className={`group transition-all duration-200 border-l-4 ${
                  isApplied
                    ? "border-l-green-500 bg-green-500/5"
                    : isFlagged
                      ? "border-l-yellow-500 bg-yellow-500/5"
                      : isStrongMatch
                        ? "border-l-amber-400 bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-400/30"
                        : hasStarted
                          ? "border-l-blue-500"
                          : "border-l-transparent hover:border-l-primary hover:shadow-md"
                }`}
                data-testid={`card-job-${job.job_id}`}
              >
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-6">
                    <div className="flex-1 space-y-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3
                            className={`text-xl font-bold font-heading ${isStrongMatch ? "text-amber-200" : ""}`}
                            data-testid={`text-job-title-${job.job_id}`}
                          >
                            {job.job_title}
                          </h3>
                          {isStrongMatch && (
                            <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                          <span className="flex items-center gap-1">
                            <Building className="w-3 h-3" /> {job.company_name}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />{" "}
                            {job.posted_date
                              ? formatDistanceToNow(new Date(job.posted_date), {
                                  addSuffix: true,
                                })
                              : "Recently"}
                          </span>
                          {isStrongMatch && (
                            <span className="flex items-center gap-1 text-amber-400 font-medium">
                              <Target className="w-3 h-3" /> Strong Match
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Status indicators */}
                      {isApplied && (
                        <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
                          <CheckCircle className="w-4 h-4" />
                          Applied - {formatTime(state.timerSeconds)}
                        </div>
                      )}
                      {isFlagged && (
                        <div className="flex items-center gap-2 text-yellow-600 text-sm font-medium">
                          <Flag className="w-4 h-4" />
                          Flagged for review
                        </div>
                      )}

                      {/* Tailored Resume & Cover Letter Indicator */}
                      <div className="mt-2 flex items-center gap-3">
                        {job.optimized_resume_url && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              window.open(job.optimized_resume_url!, "_blank")
                            }
                            className="border-primary/30 text-primary hover:bg-primary/10"
                            data-testid={`button-resume-${job.job_id}`}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Resume
                          </Button>
                        )}
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <FileText className="w-4 h-4" />
                          {job.match_strength === "strong"
                            ? "Use Exact Match cover letter"
                            : "Use Narrative cover letter"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Timer display */}
                      {(hasStarted || state.timerSeconds > 0) &&
                        !isCompleted && (
                          <div
                            className="flex items-center gap-2 px-3 py-2 bg-muted rounded-lg min-w-[80px] justify-center"
                            data-testid={`timer-${job.job_id}`}
                          >
                            <Timer
                              className={`w-4 h-4 ${state.isTimerRunning ? "text-blue-500 animate-pulse" : "text-muted-foreground"}`}
                            />
                            <span className="font-mono font-medium text-lg">
                              {formatTime(state.timerSeconds)}
                            </span>
                          </div>
                        )}

                      {/* Action buttons */}
                      <div className="flex flex-col gap-2 min-w-[140px]">
                        {!isCompleted && (
                          <>
                            <Button
                              size="lg"
                              className="w-full shadow-lg shadow-primary/10"
                              onClick={() => handleStartReview(job)}
                              disabled={state.isLoading}
                              data-testid={`button-start-review-${job.job_id}`}
                            >
                              {hasStarted ? "Open Job" : "Start Review"}
                              <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>

                            <Button
                              size="lg"
                              className="w-full bg-green-600 hover:bg-green-700 text-white"
                              onClick={() => handleApplied(job)}
                              disabled={!hasStarted || state.isLoading}
                              data-testid={`button-applied-${job.job_id}`}
                            >
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Applied
                            </Button>
                          </>
                        )}

                        {isApplied && (
                          <div className="text-center text-green-600 font-medium py-2">
                            Completed
                          </div>
                        )}

                        {isFlagged && (
                          <div className="text-center text-yellow-600 font-medium py-2">
                            Sent for Review
                          </div>
                        )}
                      </div>

                      {/* Flag button */}
                      {!isCompleted && (
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-[88px] w-12 border-dashed hover:border-yellow-500 hover:text-yellow-600"
                          onClick={() => openFlagDialog(jobId)}
                          disabled={state.isLoading}
                          data-testid={`button-flag-${job.job_id}`}
                        >
                          <Flag className="w-5 h-5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}

        {filteredJobs.length > 0 && (
          <Button
            variant="ghost"
            className="w-full py-8 text-muted-foreground border border-dashed border-border hover:bg-muted/50"
            data-testid="button-load-more"
          >
            Load more jobs...
          </Button>
        )}
      </div>

      {/* Flag Dialog */}
      <Dialog open={flagDialogOpen} onOpenChange={setFlagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Flag Job for Review</DialogTitle>
            <DialogDescription>
              Describe the issue with this job posting. This will be sent to an
              admin for review.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="What's wrong with this job? (e.g., duplicate listing, job expired, incorrect requirements...)"
              value={flagComment}
              onChange={(e) => setFlagComment(e.target.value)}
              rows={4}
              data-testid="textarea-flag-comment"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFlagDialogOpen(false)}
              data-testid="button-cancel-flag"
            >
              Cancel
            </Button>
            <Button
              onClick={handleFlagSubmit}
              disabled={!flagComment.trim() || isFlagging}
              className="bg-yellow-600 hover:bg-yellow-700"
              data-testid="button-submit-flag"
            >
              {isFlagging ? "Submitting..." : "Submit Flag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
