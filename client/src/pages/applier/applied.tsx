import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useLocalStorage } from "react-use";
import { useSearch, useLocation } from "wouter";
import { formatDistanceToNow, differenceInDays } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Building,
  Clock,
  CheckCircle,
  ExternalLink,
  Briefcase,
  Linkedin,
  MessageSquare,
  Loader2,
  ChevronDown,
  Mail,
  UserPlus,
  Send,
  X,
  Plus,
  Search,
  Sparkles,
  CalendarCheck,
  XCircle,
  User,
  Filter,
  CheckCircle2,
  XOctagon,
  Copy,
  ThumbsUp,
  ThumbsDown,
  ArrowLeft,
  ArrowRight,
  Bot,
  FileText,
  Target,
  History,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import {
  fetchApplications,
  apiFetch,
  fetchClient,
  fetchClientDocuments,
  filterJobDescription,
  askClientGPTAnswer,
  askClientGPTAnswers,
  type JobFilterResult,
} from "@/lib/api";
import { AppPagination } from "@/components/AppPagination";
import { useUser } from "@/lib/userContext";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import type { Application, Client, ClientDocument } from "@shared/schema";
import { ClientDetailsPanel } from "./client-details-preview";
import { ClientCard } from "@/components/ClientCard";
import { Metronome } from "ldrs/react";
import "ldrs/react/Metronome.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";
import { useTourUI } from "@/lib/tour-ui-context";
import { useHubTourAppliedPage } from "@/hooks/use-hub-tour-applied";
import { HUB_TOUR_ACTIONS } from "@/lib/hub-tour-actions";
import { TOUR_FILTER_DURATION_MS } from "@/lib/hub-tour-mock-jd";
import { TOUR_HOOLI_JOB_URL } from "@/lib/tour-indeed-jobs";
import { TOUR_MOCK_JOB_DESCRIPTION } from "@/lib/hub-tour-mock-jd";
import {
  JOB_CRITERIA_REQUIRED_MSG,
  RESUME_REQUIRED_MSG,
  memberHasJobCriteria,
  memberHasResumeUploaded,
} from "@/lib/memberApplyGate";
import { TourApplicationsWorkspace } from "@/components/tour/TourApplicationsWorkspace";
import { TourFireworks } from "@/components/tour/TourFireworks";
import { formatApplicationDuration } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { DailyProgressCard } from "@/components/DailyProgressCard";
import {
  refreshMemberStats,
  useMemberStats,
} from "@/hooks/use-member-stats";
import { useApplicationTimer } from "@/hooks/use-application-timer";
import {
  getSubmitCelebrationKind,
  runSubmitCelebration,
} from "@/lib/application-celebrations";
import {
  manualEntryFromFilter,
} from "@/lib/jobDescriptionExtract";
import { getSessionMemberId } from "@/lib/authSession";
import {
  clearApplicationDraft,
  consumeApplyDraftRestoreSkip,
  loadApplicationDraft,
  markApplicationsPageBootstrapped,
  mergeApplicationDraft,
  resetApplyWizardDraftForNewFilter,
  saveApplyWizardAfterFilter,
  cancelApplicationDraftDebounce,
  shouldSkipApplyDraftRestore,
} from "@/lib/application-draft";
import { ResumeTailorStep } from "@/components/resume-tailor-step";
import { prefetchResumeTailor } from "@/hooks/use-resume-tailor";

const SILICON_VALLEY_WIKI_URL =
  "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)";

function readStoredApplyDraft() {
  if (shouldSkipApplyDraftRestore()) return null;
  const id = getSessionMemberId();
  if (!id) return null;
  return loadApplicationDraft(id);
}

function isHooliApplication(app: { company_name?: string | null }): boolean {
  return app.company_name?.toLowerCase() === "hooli";
}

function dedupeHooliApplications(apps: Application[]): Application[] {
  const hooli = apps.filter(isHooliApplication);
  if (hooli.length <= 1) return apps;

  const newest = hooli.reduce((best, app) => {
    const bestTime = new Date(
      (best as { created_at?: string }).created_at || 0,
    ).getTime();
    const appTime = new Date(
      (app as { created_at?: string }).created_at || 0,
    ).getTime();
    return appTime > bestTime ? app : best;
  });

  return [newest, ...apps.filter((app) => !isHooliApplication(app))];
}

function normalizeApplicationsList(apps: Application[]): Application[] {
  return dedupeHooliApplications(apps);
}

export default function AppliedPage() {
  const { currentUser } = useUser();
  const sessionMemberId = getSessionMemberId();
  const memberId = currentUser?.id ?? sessionMemberId;
  const isMember = currentUser?.role === "Member" || Boolean(sessionMemberId);
  const isApplierLike = isMember;
  const isJunior = currentUser?.isJunior ?? false;
  const [memberView, setMemberView] = useState<"add" | "all">(
    () => readStoredApplyDraft()?.memberView ?? "add",
  );
  const tourUI = useTourUI();
  const queryString = useSearch();
  const [, setLocation] = useLocation();
  const urlParams = useMemo(() => new URLSearchParams(queryString), [queryString]);

  /** Applier-only: multi-client picker persisted in localStorage. Members use `memberId`. */
  const [selectedClientId, setSelectedClientId] = useLocalStorage<string | null>("selectedClientID", null);
  const clientId = isMember ? memberId : selectedClientId;

  const [applications, setApplications] = useState<Application[]>([]);
  const [totalApplications, setTotalApplications] = useState(0);
  const [clientTotal, setClientTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(() => {
    const p = parseInt(urlParams.get("page") ?? "");
    return p > 0 ? p : 1;
  });
  const PAGE_LIMIT = 25;
  const [isLoading, setIsLoading] = useState(true);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState(() => urlParams.get("search") ?? "");
  const [committedSearch, setCommittedSearch] = useState(() => urlParams.get("search") ?? "");

  // Add Job Wizard state (manualEntry lives in wizard to avoid re-rendering entire page on each keystroke)
  const [showWizard, setShowWizard] = useState(false);
  const memberWizardActive = isMember && memberView === "add";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filterJD, setFilterJD] = useState(
    () => readStoredApplyDraft()?.filterJD ?? "",
  );
  const [isFiltering, setIsFiltering] = useState(false);
  const [filterStatusMessage, setFilterStatusMessage] = useState<string | null>(
    null,
  );
  const [filterResult, setFilterResult] = useState<JobFilterResult | null>(
    () => readStoredApplyDraft()?.filterResult ?? null,
  );
  const [filterGateError, setFilterGateError] = useState<string | null>(null);
  const {
    filterStartTime,
    jdCopiedRef,
    resetApplicationTimer,
    startApplicationTimer,
  } = useApplicationTimer(clientId, {
    initialStartedAt: readStoredApplyDraft()?.filterStartedAt ?? null,
  });

  useEffect(() => {
    setFilterGateError(null);
  }, [filterJD]);
  const [wizardResetKey, setWizardResetKey] = useState(0);
  const [filterSessionKey, setFilterSessionKey] = useState(0);
  const [goalJustReached, setGoalJustReached] = useState(false);
  const [appsDelta, setAppsDelta] = useState<number | null>(null);
  const [assignedClients, setAssignedClients] = useState<Client[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(true);

  const queryClient = useQueryClient();
  const { stats: memberStats } = useMemberStats(
    isMember ? memberId ?? undefined : undefined,
  );
  const draftHydratedRef = useRef(Boolean(readStoredApplyDraft()));

  useEffect(() => {
    consumeApplyDraftRestoreSkip();
  }, []);

  const hubTour = useHubTourAppliedPage({
    setMemberView,
    setFilterJD,
    setFilterResult,
    setIsFiltering,
    filterJD,
  });

  const displayClientTotal = hubTour.isTourRunning
    ? hubTour.tourAppCount
    : clientTotal;

  useEffect(() => {
    draftHydratedRef.current = false;
  }, [clientId]);

  useEffect(() => {
    if (memberId) markApplicationsPageBootstrapped(memberId);
  }, [memberId]);

  useEffect(() => {
    if (!clientId || draftHydratedRef.current || hubTour.isTourRunning) return;
    draftHydratedRef.current = true;
    const draft = loadApplicationDraft(clientId);
    if (!draft) return;
    setFilterJD((prev) => (prev.trim() ? prev : draft.filterJD));
    setFilterResult((prev) => prev ?? draft.filterResult);
    if (draft.filterStartedAt && filterStartTime.current == null) {
      filterStartTime.current = draft.filterStartedAt;
    }
    if (draft.memberView === "add" || draft.memberView === "all") {
      setMemberView(draft.memberView);
    }
  }, [clientId, hubTour.isTourRunning]);

  useEffect(() => {
    if (!clientId || hubTour.isTourRunning) return;
    mergeApplicationDraft(clientId, {
      filterJD,
      filterResult,
      filterStartedAt: filterStartTime.current,
      memberView,
    });
  }, [
    clientId,
    filterJD,
    filterResult,
    memberView,
    hubTour.isTourRunning,
  ]);

  // Follow-up tab state (fetched separately, bounded by current applier)
  const [followUpJobs, setFollowUpJobs] = useState<Application[]>([]);
  const [hooliJokeOpen, setHooliJokeOpen] = useState(false);

  // Client context bar state
  const [clientDocuments, setClientDocuments] = useState<ClientDocument[]>([]);


  const commitSearch = () => {
    setCommittedSearch(search);
    setCurrentPage(1);
  };

  // Sync pagination state to URL query params
  useEffect(() => {
    const params = new URLSearchParams();
    if (currentPage > 1) params.set("page", String(currentPage));
    if (committedSearch) params.set("search", committedSearch);
    const qs = params.toString();
    const base = isMember ? "/applications" : "/applied";
    setLocation(`${base}${qs ? `?${qs}` : ""}`, { replace: true });
  }, [currentPage, committedSearch, setLocation, isMember]);

  // Reset to page 1 when client changes (skip mount so URL params aren't clobbered)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (isMember) return;
    setCurrentPage(1);
    setSearch("");
    setCommittedSearch("");
  }, [selectedClientId, isMember]);

  // Fetch assigned clients once on mount
  useEffect(() => {
    if (!currentUser || !isApplierLike || isMember) return;
    if (assignedClients.length > 0) return;

    setIsLoadingClients(true);

    apiFetch(`/api/appliers/${currentUser.id}`)
      .then((res) => res.json())
      .then(async (applier) => {
        if (applier.assigned_client_ids?.length > 0) {
          const clients = (
            await Promise.all(
              applier.assigned_client_ids.map((clientId: string) =>
                fetchClient(clientId).catch(() => null),
              ),
            )
          ).filter((c): c is Client => c !== null);

          setAssignedClients(clients);

          if (clients.length > 0) {
            const isStoredValid = clients.some((c) => c.id === selectedClientId);
            if (!isStoredValid) {
              setSelectedClientId(clients[0].id);
            }
          }
        }
      })
      .catch(console.error)
      .finally(() => setIsLoadingClients(false));
  }, [currentUser]); // Only depends on currentUser — runs once

  // Fetch paginated applications whenever client, page, or search changes
  useEffect(() => {
    if (!currentUser || !isApplierLike) return;
    if (!clientId) {
      setIsLoading(false);
      return;
    }

    if (hubTour.isTourRunning) {
      setIsLoading(false);
      if (hubTour.tourAppCount === 0) {
        setApplications([]);
        setTotalApplications(0);
        if (!committedSearch) setClientTotal(0);
      }
      return;
    }

    setIsLoading(true);
    fetchApplications({
      client_id: clientId,
      page: currentPage,
      limit: PAGE_LIMIT,
      search: committedSearch || undefined,
      applier_id: isJunior ? currentUser.id : undefined,
    })
      .then((result) => {
        const normalized = normalizeApplicationsList(result?.data ?? []);
        setApplications(normalized);
        const total = result?.total ?? normalized.length;
        setTotalApplications(total);
        if (!committedSearch) setClientTotal(total);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [clientId, currentPage, committedSearch, currentUser?.id, isApplierLike, isJunior, hubTour.isTourRunning, hubTour.tourAppCount]);

  // Fetch follow-up candidates separately (appliers only)
  useEffect(() => {
    if (!currentUser || !isApplierLike || isMember) return;
    if (!selectedClientId) return;

    fetchApplications({
      client_id: selectedClientId,
      applier_id: currentUser.id,
      limit: 500,
    })
      .then((result) => {
        setFollowUpJobs(
          (result?.data ?? []).filter((app) => {
            const appliedDate = (app as any).created_at
              ? new Date((app as any).created_at)
              : null;
            if (!appliedDate) return false;
            return differenceInDays(new Date(), appliedDate) >= 2 && !(app as any).followed_up;
          }),
        );
      })
      .catch(console.error);
  }, [selectedClientId, currentUser?.id]);

  // Get selected client for display
  const selectedClient =
    assignedClients.find((c) => c.id === selectedClientId) || null;

  // Fetch documents for the selected client
  useEffect(() => {
    if (!selectedClient) return;

    fetchClientDocuments(selectedClient.id)
      .then(setClientDocuments)
      .catch(console.error);
  }, [selectedClient?.id]);

  const handleFollowupChange = async (appId: string, method: string) => {
    setUpdatingIds((prev) => new Set(prev).add(appId));

    try {
      const response = await apiFetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          followup_method: method,
          followed_up: true, // Always true - any selection marks it as processed
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update");
      }

      // Update local state
      setApplications((prev) =>
        prev.map((app) =>
          app.id === appId
            ? ({ ...app, followed_up: true, followup_method: method } as any)
            : app,
        ),
      );

      toast.success(
        method === "none"
          ? "Marked as no follow-up needed"
          : `Follow-up method: ${method}`,
      );
    } catch (error) {
      toast.error("Failed to update follow-up status");
      console.error(error);
    } finally {
      setUpdatingIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(appId);
        return newSet;
      });
    }
  };

  // Handle status change (Interview/Rejected)
  const handleStatusChange = async (appId: string, status: string) => {
    const app = applications.find((a) => a.id === appId);
    const tourHooliMark =
      hubTour.isTourRunning && app && isHooliApplication(app);

    if (tourHooliMark && status === "Interview") {
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status } : a)),
      );
      triggerInterviewConfetti();
      toast.success("Interview! Great work!");
      tourUI?.completeAction(HUB_TOUR_ACTIONS.MARK_HOOLI_INTERVIEW);
      void apiFetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }).catch((error) => {
        toast.error("Failed to update status");
        console.error(error);
      });
      return;
    }

    setUpdatingIds((prev) => new Set(prev).add(appId));

    try {
      const response = await apiFetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        throw new Error("Failed to update");
      }

      // Update local state
      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status } : app)),
      );

      if (status === "Interview") {
        triggerInterviewConfetti();
        if (tourHooliMark) {
          toast.success("Interview! Great work!");
          tourUI?.completeAction(HUB_TOUR_ACTIONS.MARK_HOOLI_INTERVIEW);
        } else {
          toast.success("🎉 Interview! Great work!");
        }
      } else if (status === "Rejected") {
        toast.info("Application marked as rejected");
      }
    } catch (error) {
      toast.error("Failed to update status");
      console.error(error);
    } finally {
      setUpdatingIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(appId);
        return newSet;
      });
    }
  };

  // Interview confetti - celebratory burst
  const triggerInterviewConfetti = () => {
    // First burst
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#22c55e", "#16a34a", "#4ade80", "#ffffff", "#fbbf24"], // Green and gold
    });
    // Second burst after slight delay
    setTimeout(() => {
      confetti({
        particleCount: 50,
        spread: 100,
        origin: { y: 0.7, x: 0.3 },
        colors: ["#22c55e", "#16a34a", "#4ade80"],
      });
      confetti({
        particleCount: 50,
        spread: 100,
        origin: { y: 0.7, x: 0.7 },
        colors: ["#22c55e", "#16a34a", "#4ade80"],
      });
    }, 150);
  };

  const beginNewFilterRun = useCallback(() => {
    setWizardResetKey((k) => k + 1);
    if (clientId) {
      cancelApplicationDraftDebounce(clientId);
      resetApplyWizardDraftForNewFilter(clientId, filterJD.trim());
    }
  }, [clientId, filterJD]);

  const handleFilterClear = useCallback(() => {
    setFilterResult(null);
    setFilterGateError(null);
    resetApplicationTimer();
    setWizardResetKey((k) => k + 1);
    if (clientId) {
      cancelApplicationDraftDebounce(clientId);
      resetApplyWizardDraftForNewFilter(clientId, "");
    }
  }, [clientId, resetApplicationTimer]);

  const handleFilterSubmit = async () => {
    setFilterGateError(null);

    if (!filterJD.trim()) {
      setFilterGateError("Please paste a job description");
      return;
    }

    if (!clientId) {
      setFilterGateError(isMember ? "Account not ready" : "No client selected");
      return;
    }

    beginNewFilterRun();
    setIsFiltering(true);
    setFilterResult(null);
    setFilterStatusMessage("Checking your profile...");

    try {
      const [client, docs] = await Promise.all([
        fetchClient(clientId),
        fetchClientDocuments(clientId),
      ]);
      if (!memberHasJobCriteria(client)) {
        setFilterGateError(JOB_CRITERIA_REQUIRED_MSG);
        setIsFiltering(false);
        setFilterStatusMessage(null);
        return;
      }
      if (!memberHasResumeUploaded(docs)) {
        setFilterGateError(RESUME_REQUIRED_MSG);
        setIsFiltering(false);
        setFilterStatusMessage(null);
        return;
      }
    } catch (error) {
      setFilterGateError("Could not verify job criteria and resume");
      console.error(error);
      setIsFiltering(false);
      setFilterStatusMessage(null);
      return;
    }

    setFilterStatusMessage("Analyzing job description...");

    try {
      const result = await filterJobDescription(filterJD.trim());
      const manualEntry = manualEntryFromFilter(result, filterJD.trim());
      setFilterResult(result);
      setFilterSessionKey((k) => k + 1);
      if (clientId) {
        cancelApplicationDraftDebounce(clientId);
        saveApplyWizardAfterFilter(
          clientId,
          filterJD.trim(),
          result,
          manualEntry,
        );
      }
      setFilterGateError(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to filter job description";
      if (
        message === RESUME_REQUIRED_MSG ||
        message === JOB_CRITERIA_REQUIRED_MSG
      ) {
        setFilterGateError(message);
      } else {
        toast.error(message);
      }
      console.error(error);
    } finally {
      setIsFiltering(false);
      setFilterStatusMessage(null);
    }
  };

  const handleFilterProceed = useCallback(
    (opts?: { requireCopy?: boolean }) => {
      if (opts?.requireCopy && !jdCopiedRef.current) {
        toast.error("Copy the job description from the job board first");
        return false;
      }
      startApplicationTimer(!hubTour.isTourRunning);
      return true;
    },
    [startApplicationTimer, hubTour.isTourRunning],
  );

  const resetWizardForAnotherApplication = useCallback(() => {
    setFilterJD("");
    setFilterResult(null);
    setFilterGateError(null);
    resetApplicationTimer();
    setWizardResetKey((k) => k + 1);
    if (clientId) clearApplicationDraft(clientId);
  }, [resetApplicationTimer, clientId]);

  const handleManualSubmit = async (
    wizardData: {
      jobDescription: string;
      gptQA: { question: string; answer: string }[];
      manualEntry: { job_title: string; company_name: string; job_url: string };
    },
    opts?: { keepAdding?: boolean },
  ): Promise<boolean> => {
    const { manualEntry } = wizardData;
    if (
      !manualEntry.job_title.trim() ||
      !manualEntry.company_name.trim() ||
      !manualEntry.job_url.trim()
    ) {
      return false;
    }

    if (!clientId) {
      toast.error(
        isMember
          ? "Account not ready"
          : "No client selected. Please select a client first.",
      );
      return false;
    }

    setIsSubmitting(true);

    try {
      const response = await apiFetch("/api/applications/manual-linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applier_id: currentUser?.id,
          client_id: clientId,
          job_title: manualEntry.job_title.trim(),
          company_name: manualEntry.company_name.trim(),
          job_url: manualEntry.job_url.trim(),
          duration_seconds: filterStartTime.current
            ? Math.round((Date.now() - filterStartTime.current) / 1000)
            : 0,
          job_description: wizardData.jobDescription.trim() || null,
          client_gpt_answers:
            wizardData.gptQA.length > 0 ? wizardData.gptQA : null,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(
          (err as { error?: string }).error || "Failed to add application",
        );
      }

      const payload = await response.json();
      const application: Application =
        payload.data?.applicationData ?? payload;

      setApplications((prev) => {
        const merged = (() => {
          const existingIdx = prev.findIndex((a) => a.id === application.id);
          if (existingIdx >= 0) {
            const next = [...prev];
            next[existingIdx] = application;
            return next;
          }
          return [application, ...prev];
        })();
        return normalizeApplicationsList(merged);
      });
      setClientTotal((c) => {
        const merged = normalizeApplicationsList([
          application,
          ...applications.filter((a) => a.id !== application.id),
        ]);
        return merged.length;
      });

      if (opts?.keepAdding) {
        const prevDaily = memberStats.dailyApps;
        const prevTotal = memberStats.totalApps;
        resetWizardForAnotherApplication();
        if (currentUser?.id) {
          const stats = await refreshMemberStats(queryClient, currentUser.id);
          window.dispatchEvent(new Event("member-stats-changed"));
          setAppsDelta(1);
          window.setTimeout(() => setAppsDelta(null), 1500);
          const kind = getSubmitCelebrationKind(
            prevDaily,
            stats.dailyApps,
            stats.dailyGoal,
            prevTotal,
          );
          runSubmitCelebration(kind);
          if (kind === "goal") {
            setGoalJustReached(true);
            toast.success("Daily goal reached! Application submitted.");
          } else if (kind === "milestone") {
            toast.success(
              `${stats.dailyApps} applications today — Application submitted.`,
            );
          } else if (kind === "first") {
            toast.success("First application submitted!");
          } else {
            toast.success("Application submitted.");
          }
        } else {
          toast.success("Application submitted.");
        }
      } else {
        resetApplicationTimer();
        setShowWizard(false);
        if (clientId) clearApplicationDraft(clientId);
        toast.success("LinkedIn application added! +$0.28");
      }

      return true;
    } catch (error) {
      toast.error("Failed to add application");
      console.error(error);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderLoader = () => (
    <div className="flex items-center justify-center mt-[18vh]">
      <AnnotatedLoader text="Loading applications...">
        <Metronome { ...ldrsAnimDefaults } size={40} speed={1.5} />
      </AnnotatedLoader>
    </div>
  );

  const renderSearchInput = () => (
    <div className="flex gap-2">
      <div className="relative w-64">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search company or role..."
          className="pl-9 bg-[#111] border-white/10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commitSearch()}
          data-testid="input-search-applications"
        />
      </div>
      <Button variant="outline" size="sm" className="bg-white/10 border-white/10" onClick={commitSearch}>
        <Search className="w-4 h-4" />
      </Button>
    </div>
  );

  const renderClientContextBar = () => {
    if (!isJunior || !selectedClient) return null;

    return (
      <ClientCard
        client={selectedClient}
        documents={clientDocuments}
        coverLetters={[{ type: "cover_letter_A", label: "Cover Letter" }]}
        allClients={assignedClients.length > 1 ? assignedClients : undefined}
        selectedClientId={selectedClientId || undefined}
        onClientChange={assignedClients.length > 1 ? setSelectedClientId : undefined}
      />
    );
  };

  if (
    !isMember &&
    !isLoading &&
    (applications?.length ?? 0) === 0 &&
    currentPage === 1 &&
    !committedSearch
  ) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              {isJunior ? "Applied Jobs" : selectedClient?.first_name ? `Applications Sent for ${selectedClient.first_name}` : "Applications Sent"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Your completed applications
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Client Selector in header - only for non-junior (seniors get it here, juniors get it in context bar) */}
            {!isJunior && assignedClients.length > 1 && (
              <Select
                value={selectedClientId || undefined}
                onValueChange={setSelectedClientId}
              >
                <SelectTrigger className="w-[180px] bg-[#111] border-white/10">
                  <User className="w-4 h-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  {assignedClients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.first_name} {client.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              onClick={() => {
                setFilterResult(null);
                setFilterJD("");
                resetApplicationTimer();
                setShowWizard(true);
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={!selectedClientId}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Application
            </Button>
          </div>
        </div>

        {renderClientContextBar()}

        <Card className="border-dashed">
          <CardContent className="p-12 text-center">
            <div className="text-muted-foreground space-y-2">
              <Briefcase className="w-12 h-12 mx-auto opacity-30" />
              <h3 className="text-lg font-medium">No applications yet</h3>
              <p className="text-sm">Jobs you apply to will appear here.</p>
            </div>
          </CardContent>
        </Card>

        {/* Add Job Wizard */}
        <AddJobWizard
          open={showWizard}
          onOpenChange={setShowWizard}
          persistClientId={selectedClientId}
          jobDescription={filterJD}
          setJobDescription={setFilterJD}
          onFilterSubmit={handleFilterSubmit}
          onFilterClear={handleFilterClear}
          isFiltering={isFiltering}
          filterStatusMessage={filterStatusMessage}
          filterResult={filterResult}
          filterSessionKey={filterSessionKey}
          filterGateError={filterGateError}
          selectedClientId={selectedClientId ?? null}
          onSubmit={handleManualSubmit}
          isSubmitting={isSubmitting}
          currentUser={currentUser}
          onFilterProceed={() => handleFilterProceed()}
          onApplicationTimerReset={() => {
            filterStartTime.current = null;
          }}
        />
      </div>
    );
  }

  // Job card renderer (shared between tabs)
  const renderJobCard = (app: Application, showFollowUp: boolean) => {
    const isManualLinkedIn = app.source === "linkedin_manual";
    const isHooli = isHooliApplication(app);
    const jobUrl = isHooli
      ? SILICON_VALLEY_WIKI_URL
      : app.linkedin_url || app.job_url;
    const isUpdating = updatingIds.has(app.id);

    const tourHooliStatusTour =
      hubTour.isTourRunning &&
      isHooli &&
      (tourUI?.currentStep?.target === "#tour-hooli-status-btn" ||
        tourUI?.currentStep?.actionRequired ===
          HUB_TOUR_ACTIONS.MARK_HOOLI_INTERVIEW);

    const tourMarkInterview =
      tourHooliStatusTour &&
      tourUI?.currentStep?.actionRequired ===
        HUB_TOUR_ACTIONS.MARK_HOOLI_INTERVIEW;

    const appliedBadgeClass =
      "bg-white/5 text-muted-foreground border-white/20";

    return (
      <Card
        key={app.id}
        className={`border-white/10 ${isManualLinkedIn ? "border-l-2 border-l-[#0077B5]" : ""}`}
      >
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4">
            {/* Left: Job Info */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                  {isManualLinkedIn ? (
                    <Linkedin className="w-5 h-5 text-[#0077B5]" />
                  ) : (
                    <Briefcase className="w-5 h-5 text-muted-foreground" />
                  )}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-medium text-white truncate">
                  {app.job_title}
                </h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Building className="w-3 h-3" />
                  <span className="truncate">{app.company_name}</span>
                  <span>•</span>
                  <Clock className="w-3 h-3" />
                  <span>
                    {(app as any).created_at
                      ? formatDistanceToNow(new Date((app as any).created_at), {
                          addSuffix: true,
                        })
                      : "Recently"}
                  </span>
                  {app.duration_seconds != null && app.duration_seconds > 0 && (
                    <>
                      <span>•</span>
                      <span
                        className="tabular-nums"
                        title="Time to complete this application"
                      >
                        {formatApplicationDuration(app.duration_seconds)}
                      </span>
                    </>
                  )}
                  {/* Show applier name if not sent by current user */}
                  {(app as any).applier &&
                    currentUser &&
                    app.applier_id !== currentUser.id && (
                      <>
                        <span>•</span>
                        <span className="text-blue-400 flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {(app as any).applier.first_name}
                        </span>
                      </>
                    )}
                </div>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Status Badge - only in All Applied view */}
              {!showFollowUp && (
                isHooli && tourMarkInterview ? (
                  <Badge variant="outline" className={appliedBadgeClass}>
                    Applied
                  </Badge>
                ) : isHooli && !hubTour.isTourRunning ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-purple-500/10 text-purple-500 border-purple-500/20 hover:bg-purple-500/20 h-auto py-0.5 px-2.5 text-xs font-semibold"
                    onClick={() => setHooliJokeOpen(true)}
                  >
                    Interview
                  </Button>
                ) : isHooli ? (
                  <Badge variant="outline" className={appliedBadgeClass}>
                    {app.status}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className={
                      app.status?.toLowerCase() === "interview"
                        ? "bg-purple-500/10 text-purple-500 border-purple-500/20"
                        : app.status?.toLowerCase() === "rejected"
                          ? "bg-red-500/10 text-red-500 border-red-500/20"
                          : isManualLinkedIn
                            ? "bg-[#0077B5]/10 text-[#0077B5] border-[#0077B5]/20"
                            : appliedBadgeClass
                    }
                  >
                    {app.status?.toLowerCase() === "interview"
                      ? "Interview"
                      : app.status?.toLowerCase() === "rejected"
                        ? "Rejected"
                        : app.status}
                  </Badge>
                )
              )}

              {/* Status change dropdown - only in All Applied view */}
              {!showFollowUp &&
                (tourHooliStatusTour ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        id="tour-hooli-status-btn"
                        variant="outline"
                        size="sm"
                        className="gap-1"
                      >
                        <Sparkles className="w-4 h-4" />
                        Status
                        <ChevronDown className="w-3 h-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="cursor-pointer text-green-500"
                        onClick={() => {
                          void handleStatusChange(app.id, "Interview");
                        }}
                      >
                        <CalendarCheck className="w-4 h-4 mr-2" />
                        Got Interview!
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : isHooli ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => setHooliJokeOpen(true)}
                  >
                    <Sparkles className="w-4 h-4" />
                    Status
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1"
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            Status
                            <ChevronDown className="w-3 h-3" />
                          </>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => handleStatusChange(app.id, "Interview")}
                        className="cursor-pointer text-green-500"
                      >
                        <CalendarCheck className="w-4 h-4 mr-2" />
                        Got Interview!
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleStatusChange(app.id, "Rejected")}
                        className="cursor-pointer text-red-500"
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Rejected
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ))}

              {/* View Job button - available in both views */}
              {jobUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(jobUrl, "_blank")}
                  data-testid={`button-view-job-${app.id}`}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View Job
                </Button>
              )}

              {/* Follow-up dropdown - only in Follow-up view */}
              {showFollowUp && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1 border-red-500/50 text-red-500 hover:bg-red-500/10"
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <MessageSquare className="w-4 h-4" />
                          Follow-up
                          <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() =>
                        handleFollowupChange(app.id, "linkedin_connect")
                      }
                      className="cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      LinkedIn Connect
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        handleFollowupChange(app.id, "linkedin_message")
                      }
                      className="cursor-pointer"
                    >
                      <Linkedin className="w-4 h-4 mr-2" />
                      LinkedIn Message
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleFollowupChange(app.id, "email")}
                      className="cursor-pointer"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Email
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleFollowupChange(app.id, "none")}
                      className="cursor-pointer text-muted-foreground"
                    >
                      <X className="w-4 h-4 mr-2" />
                      No follow-up
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const hooliJokeDialog = (
    <Dialog open={hooliJokeOpen} onOpenChange={setHooliJokeOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Status</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground">This is a joke</p>
        <DialogFooter>
          <Button variant="outline" asChild>
            <a
              href={SILICON_VALLEY_WIKI_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Silicon Valley (TV series)
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (isMember) {
    return (
      <div
        className={cn(
          "space-y-6 relative",
          !hubTour.isTourRunning && "pb-28",
        )}
      >
        <TourFireworks active={hubTour.fireworks} />
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Applications
          </h1>
          <p className="text-muted-foreground mt-1">
            Add new applications or track everything you have submitted.
          </p>
        </div>

        <div id="tour-applications-main">
        <Tabs
          value={memberView}
          onValueChange={(v) => {
            hubTour.handleMemberTabChange(v as "add" | "all");
          }}
          className="space-y-0"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="bg-[#111] border border-white/10 w-full sm:w-auto">
              <TabsTrigger value="add" id="tour-add-application">
                Add application
              </TabsTrigger>
              <TabsTrigger value="all" id="tour-my-applications-tab">
                My applications ({displayClientTotal})
              </TabsTrigger>
            </TabsList>
            {memberView === "all" && (
              <div className="shrink-0 w-full sm:w-auto">{renderSearchInput()}</div>
            )}
          </div>

          {memberView === "add" ? (
              <div className="space-y-4 pt-4">
            {hubTour.tourWorkspace ? (
              <TourApplicationsWorkspace
                activeView={hubTour.activeView}
                canSwitchApp={hubTour.canSwitchApp}
                canSwitchBoard={hubTour.canSwitchBoard}
                onSwitchView={hubTour.handleSwitchView}
                selectedJobIndex={hubTour.selectedJobIndex}
                onSelectJob={hubTour.handleSelectJob}
                onCopyJD={(text) => {
                  jdCopiedRef.current = true;
                  hubTour.handleCopyJD(text);
                }}
                indeedAllowedActions={hubTour.indeedAllowedActions}
                isFiltering={isFiltering}
                copyStepActive={hubTour.copyStepActive}
                reduceMotion={hubTour.isTourRunning}
                wizard={
                  <AddJobWizard
                    key={wizardResetKey}
                    inline
                    open={memberWizardActive}
                    onOpenChange={() => {}}
                    jobDescription={filterJD}
                    setJobDescription={setFilterJD}
                    onFilterSubmit={
                      hubTour.isTourRunning
                        ? hubTour.runTourFilter
                        : handleFilterSubmit
                    }
                    onFilterClear={handleFilterClear}
                    isFiltering={isFiltering}
                    filterStatusMessage={filterStatusMessage}
                    filterResult={filterResult}
                    filterSessionKey={filterSessionKey}
                    filterGateError={filterGateError}
                    selectedClientId={memberId}
                    onSubmit={async (data) => {
                      if (hubTour.isTourRunning) {
                        const ok = await handleManualSubmit(
                          {
                            ...data,
                            jobDescription:
                              data.jobDescription?.trim() ||
                              filterJD.trim() ||
                              TOUR_MOCK_JOB_DESCRIPTION,
                          },
                          { keepAdding: true },
                        );
                        if (ok) hubTour.onTourSubmit();
                        return;
                      }
                      await handleManualSubmit(data, { keepAdding: true });
                    }}
                    isSubmitting={isSubmitting}
                    currentUser={currentUser}
                    tourForceStep={hubTour.tourWizardStep}
                    tourAutoFill={hubTour.tourWizardStep === 4}
                    tourWorkspace
                    filterProgressMs={TOUR_FILTER_DURATION_MS}
                    tourEmptyClientGpt={false}
                    onTourWizardNext={() =>
                      hubTour.complete(HUB_TOUR_ACTIONS.WIZARD_CLIENTGPT)
                    }
                    onTourTailorNext={() =>
                      hubTour.complete(HUB_TOUR_ACTIONS.WIZARD_TAILOR_NEXT)
                    }
                    tourRequireWizardNoQuestionsNext={
                      hubTour.tourRequireWizardNoQuestionsNext
                    }
                    onTourNoQuestionsNext={() =>
                      hubTour.complete(HUB_TOUR_ACTIONS.WIZARD_NO_QUESTIONS_NEXT)
                    }
                    onFilterProceed={() => true}
                    onApplicationTimerReset={() => {
                      filterStartTime.current = null;
                    }}
                  />
                }
              />
            ) : (
              <AddJobWizard
                key={wizardResetKey}
                inline
                open={memberWizardActive}
                onOpenChange={() => {}}
                persistClientId={memberId}
                jobDescription={filterJD}
                setJobDescription={setFilterJD}
                onFilterSubmit={handleFilterSubmit}
                onFilterClear={handleFilterClear}
                isFiltering={isFiltering}
                filterStatusMessage={filterStatusMessage}
                filterResult={filterResult}
                filterSessionKey={filterSessionKey}
                filterGateError={filterGateError}
                selectedClientId={memberId}
                onSubmit={async (data) => {
                  await handleManualSubmit(data, { keepAdding: true });
                }}
                isSubmitting={isSubmitting}
                currentUser={currentUser}
                onFilterProceed={() => handleFilterProceed()}
                onApplicationTimerReset={() => {
                  filterStartTime.current = null;
                }}
              />
            )}
              </div>
            ) : (
              <div
                id="tour-applied-list"
                className="space-y-4 pt-4"
              >
            {isLoading
              ? renderLoader()
              : applications.length === 0
                ? (
                  <Card className="border-dashed">
                    <CardContent className="p-12 text-center text-muted-foreground">
                      {committedSearch ? (
                        <>
                          <Search className="w-12 h-12 mx-auto mb-4 opacity-30" />
                          <p>No results match your search.</p>
                        </>
                      ) : (
                        <p>No applications yet. Add your first above.</p>
                      )}
                    </CardContent>
                  </Card>
                )
                : applications.map((app) => renderJobCard(app, false))}
            <AppPagination
              currentPage={currentPage}
              totalPages={Math.ceil(totalApplications / PAGE_LIMIT)}
              onPageChange={setCurrentPage}
            />
              </div>
            )}
        </Tabs>
        </div>

        {!hubTour.isTourRunning && (
          <DailyProgressCard
            variant="compact"
            fixed
            stats={memberStats}
            appsDelta={appsDelta}
            showGoalReached={goalJustReached}
          />
        )}

        {hooliJokeDialog}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            {isJunior ? "Applied Jobs" : selectedClient?.first_name ? `Applications Sent for ${selectedClient.first_name}` : "Applications Sent"}
          </h1>
          <p className="text-muted-foreground mt-1">
            {clientTotal} application
            {clientTotal !== 1 ? "s" : ""} completed
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Client Selector in header - only for non-junior (seniors get it here, juniors get it in context bar) */}
          {!isJunior && assignedClients.length > 1 && (
            <Select
              value={selectedClientId || undefined}
              onValueChange={setSelectedClientId}
            >
              <SelectTrigger className="w-[180px] bg-[#111] border-white/10">
                <User className="w-4 h-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Select client" />
              </SelectTrigger>
              <SelectContent>
                {assignedClients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.first_name} {client.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {isLoadingClients && assignedClients.length === 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading clients...
            </div>
          )}
          {!isLoadingClients && assignedClients.length === 0 && (
            <div className="text-sm text-muted-foreground">
              No clients assigned
            </div>
          )}
          <Button
            id="tour-add-application"
            onClick={() => {
              setFilterResult(null);
              setFilterJD("");
              resetApplicationTimer();
              setShowWizard(true);
            }}
            className="bg-red-600 hover:bg-red-700 text-white"
            disabled={!selectedClientId}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Application
          </Button>
        </div>
      </div>

      {renderClientContextBar()}

      {isJunior ? (
        /* Junior view: no tabs, just the list with search */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {committedSearch ? `${totalApplications} result${totalApplications !== 1 ? "s" : ""}` : `${clientTotal} application${clientTotal !== 1 ? "s" : ""}`}
            </p>
            {renderSearchInput()}
          </div>
          {isLoading ? renderLoader() : applications.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-12 text-center">
                <div className="text-muted-foreground space-y-2">
                  <Search className="w-12 h-12 mx-auto opacity-30" />
                  <h3 className="text-lg font-medium">No results found</h3>
                  <p className="text-sm">Try a different search term.</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            applications.map((app) => renderJobCard(app, false))
          )}
        </div>
      ) : (
        <Tabs defaultValue="all" className="space-y-4">
          <div className="flex items-center justify-between">
            <TabsList className="bg-[#111] border border-white/10">
              <TabsTrigger value="all">
                {committedSearch ? `Search Results (${totalApplications})` : `All Applied (${clientTotal})`}
              </TabsTrigger>
              <TabsTrigger value="followup">
                <MessageSquare className="w-4 h-4 mr-2" />
                Follow-up ({followUpJobs.length})
              </TabsTrigger>
            </TabsList>

            {/* Search */}
            {renderSearchInput()}
          </div>

          <TabsContent id="tour-applied-list" value="all" className="space-y-4">
            {isLoading ? renderLoader() : applications.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-12 text-center">
                  <div className="text-muted-foreground space-y-2">
                    <Search className="w-12 h-12 mx-auto opacity-30" />
                    <h3 className="text-lg font-medium">No results found</h3>
                    <p className="text-sm">Try a different search term.</p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              applications.map((app) => renderJobCard(app, false))
            )}
          </TabsContent>

          <TabsContent value="followup" className="space-y-4">
            {followUpJobs.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-12 text-center">
                  <div className="text-muted-foreground space-y-2">
                    <CheckCircle className="w-12 h-12 mx-auto opacity-30" />
                    <h3 className="text-lg font-medium">All caught up!</h3>
                    <p className="text-sm">
                      No follow-ups needed right now. Jobs applied more than 2
                      days ago will appear here.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              followUpJobs.map((app) => renderJobCard(app, true))
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Pagination */}
      {!isLoading && totalApplications > PAGE_LIMIT && (
        <AppPagination
          currentPage={currentPage}
          totalPages={Math.ceil(totalApplications / PAGE_LIMIT)}
          onPageChange={setCurrentPage}
        />
      )}

      {/* Add Job Wizard */}
      <AddJobWizard
        open={showWizard}
        onOpenChange={setShowWizard}
        persistClientId={selectedClientId}
        jobDescription={filterJD}
        setJobDescription={setFilterJD}
        onFilterSubmit={handleFilterSubmit}
        onFilterClear={handleFilterClear}
        isFiltering={isFiltering}
        filterStatusMessage={filterStatusMessage}
        filterResult={filterResult}
        filterSessionKey={filterSessionKey}
        filterGateError={filterGateError}
        selectedClientId={selectedClientId ?? null}
        onSubmit={handleManualSubmit}
        isSubmitting={isSubmitting}
        currentUser={currentUser}
        onFilterProceed={() => handleFilterProceed()}
        onApplicationTimerReset={() => {
          filterStartTime.current = null;
        }}
      />
      {hooliJokeDialog}
    </div>
  );
}

// Add Job Wizard - 4-step flow: Filter > Tailor > ClientGPT > Add Job
function AddJobWizard({
  open,
  onOpenChange,
  inline = false,
  persistClientId = null,
  jobDescription,
  setJobDescription,
  onFilterSubmit,
  onFilterClear,
  isFiltering,
  filterStatusMessage = null,
  filterResult,
  filterGateError = null,
  selectedClientId,
  onSubmit,
  isSubmitting,
  currentUser,
  tourForceStep,
  tourAutoFill,
  tourEmptyClientGpt = false,
  onTourWizardNext,
  onTourTailorNext,
  onTourNoQuestionsNext,
  tourRequireWizardNoQuestionsNext = false,
  onFilterProceed,
  onApplicationTimerReset,
  tourWorkspace = false,
  filterProgressMs,
  filterSessionKey = 0,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inline?: boolean;
  /** When set, wizard step / Q&A / manual fields persist across navigation. */
  persistClientId?: string | null;
  jobDescription: string;
  setJobDescription: (value: string) => void;
  onFilterSubmit: () => void;
  onFilterClear: () => void;
  isFiltering: boolean;
  filterStatusMessage?: string | null;
  filterResult: JobFilterResult | null;
  filterGateError?: string | null;
  selectedClientId: string | null;
  onSubmit: (wizardData: {
    jobDescription: string;
    gptQA: { question: string; answer: string }[];
    manualEntry: { job_title: string; company_name: string; job_url: string };
  }) => void;
  isSubmitting: boolean;
  currentUser: any;
  tourForceStep?: 1 | 2 | 3 | 4;
  tourAutoFill?: boolean;
  tourEmptyClientGpt?: boolean;
  onTourWizardNext?: () => void;
  onTourTailorNext?: () => void;
  onTourNoQuestionsNext?: () => void;
  tourRequireWizardNoQuestionsNext?: boolean;
  onFilterProceed?: () => boolean;
  onApplicationTimerReset?: () => void;
  tourWorkspace?: boolean;
  /** Progress bar duration — should match how long filtering actually runs */
  filterProgressMs?: number;
  /** Increments after each successful filter — refreshes Add Job fields */
  filterSessionKey?: number;
}) {
  const initialWizardDraft = useMemo(
    () =>
      persistClientId && !tourWorkspace
        ? loadApplicationDraft(persistClientId)
        : null,
    [persistClientId, tourWorkspace],
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4>(
    () => initialWizardDraft?.step ?? 1,
  );
  const isApply = filterResult?.decision === "CONTINUE";
  const isDuplicate = filterResult?.skip_category === "duplicate";
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isApply || tourWorkspace) return;
    const jd = jobDescription.trim();
    if (!jd) return;
    void prefetchResumeTailor(queryClient, jd);
  }, [isApply, jobDescription, filterResult, queryClient, tourWorkspace]);

  type ManualEntryErrors = {
    job_title?: string;
    company_name?: string;
    job_url?: string;
  };

  // Manual entry fields - kept in wizard to avoid re-rendering parent on every keystroke
  const [manualEntry, setManualEntry] = useState(() => ({
    ...(initialWizardDraft?.manualEntry ?? {
      job_title: "",
      company_name: "",
      job_url: "",
    }),
  }));
  const [entryErrors, setEntryErrors] = useState<ManualEntryErrors>({});

  // Filter progress animation
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // ClientGPT state - multi-question
  const [gptQuestions, setGptQuestions] = useState<string[]>(
    () =>
      initialWizardDraft?.gptQuestions?.length
        ? initialWizardDraft.gptQuestions
        : [""],
  );
  const [gptAnswers, setGptAnswers] = useState<string[]>(
    () => initialWizardDraft?.gptAnswers ?? [],
  );
  const [gptLoading, setGptLoading] = useState(false);
  const [gptError, setGptError] = useState("");

  // Admin feedback state
  const [feedbackRating, setFeedbackRating] = useState<"up" | "down" | null>(
    null,
  );
  const [feedbackComment, setFeedbackComment] = useState("");
  const [showFeedbackComment, setShowFeedbackComment] = useState(false);
  const wizardDraftLoadedRef = useRef(Boolean(initialWizardDraft));
  const appliedFilterSessionKeyRef = useRef(0);

  useEffect(() => {
    wizardDraftLoadedRef.current = false;
  }, [persistClientId]);

  // Dialog mode only: reset when closed (inline workspace keeps state + session draft).
  useEffect(() => {
    if (inline) return;
    if (open) return;
    setStep(1);
    setManualEntry({ job_title: "", company_name: "", job_url: "" });
    setGptQuestions([""]);
    setGptAnswers([]);
    setGptError("");
    setFeedbackRating(null);
    setFeedbackComment("");
    setShowFeedbackComment(false);
    setEntryErrors({});
  }, [open, inline]);

  useEffect(() => {
    if (!persistClientId || tourWorkspace || wizardDraftLoadedRef.current) {
      return;
    }
    wizardDraftLoadedRef.current = true;
    const draft = loadApplicationDraft(persistClientId);
    if (!draft) return;
    if (draft.step >= 1 && draft.step <= 4) {
      setStep(draft.step);
    }
    if (filterSessionKey > 0 && filterResult) {
      setManualEntry(manualEntryFromFilter(filterResult, jobDescription));
    } else {
      setManualEntry(draft.manualEntry);
    }
    setGptQuestions(
      draft.gptQuestions.length > 0 ? draft.gptQuestions : [""],
    );
    setGptAnswers(draft.gptAnswers);
  }, [persistClientId, tourWorkspace, filterSessionKey, filterResult, jobDescription]);

  useEffect(() => {
    if (filterSessionKey === 0) return;
    if (filterSessionKey === appliedFilterSessionKeyRef.current) return;
    if (!filterResult || tourWorkspace) return;

    appliedFilterSessionKeyRef.current = filterSessionKey;
    setManualEntry(manualEntryFromFilter(filterResult, jobDescription));
    setGptQuestions([""]);
    setGptAnswers([]);
    setGptError("");
    setEntryErrors({});
    setStep(1);
  }, [filterSessionKey, filterResult, jobDescription, tourWorkspace]);

  useEffect(() => {
    if (!persistClientId || tourWorkspace) return;
    mergeApplicationDraft(persistClientId, {
      step,
      manualEntry,
      gptQuestions,
      gptAnswers,
      filterJD: jobDescription,
      filterResult,
    });
  }, [
    persistClientId,
    tourWorkspace,
    step,
    manualEntry,
    gptQuestions,
    gptAnswers,
    jobDescription,
    filterResult,
  ]);

  useEffect(() => {
    if (tourForceStep) setStep(tourForceStep);
  }, [tourForceStep]);

  useEffect(() => {
    if (!tourAutoFill || !filterResult) return;
    setManualEntry({
      ...manualEntryFromFilter(filterResult, jobDescription),
      job_title: filterResult.job_title || "Head Dreamer",
      company_name: filterResult.company || "Hooli",
      job_url: TOUR_HOOLI_JOB_URL,
    });
  }, [tourAutoFill, filterResult, jobDescription]);

  const estimatedFilterMs = filterProgressMs ?? 4000;
  useEffect(() => {
    if (isFiltering) {
      setProgress(15);
      const startTime = Date.now();
      intervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = Math.min(15 + (elapsed / estimatedFilterMs) * 83, 98);
        setProgress(pct);
      }, 50);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (filterResult) {
        setProgress(100);
        const t = setTimeout(() => setProgress(0), 500);
        return () => clearTimeout(t);
      } else {
        setProgress(0);
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isFiltering, filterResult, estimatedFilterMs]);

  const handleGoToTailor = () => {
    if (onFilterProceed?.() === false) return;
    if (filterResult) {
      setManualEntry(manualEntryFromFilter(filterResult, jobDescription));
    }
    setStep(2);
  };

  const handleGoToClientGPT = () => {
    if (filterResult) {
      setManualEntry(manualEntryFromFilter(filterResult, jobDescription));
    }
    setStep(3);
  };

  const handleGoToAddJob = () => {
    if (filterResult) {
      setManualEntry(manualEntryFromFilter(filterResult, jobDescription));
    }
    setStep(4);
  };

  const validateManualEntry = (): boolean => {
    const errors: ManualEntryErrors = {};
    if (!manualEntry.job_title.trim()) {
      errors.job_title = "Job title is required";
    }
    if (!manualEntry.company_name.trim()) {
      errors.company_name = "Company name is required";
    }
    const url = manualEntry.job_url.trim();
    if (!url) {
      errors.job_url = "Job URL is required";
    } else if (!/^https?:\/\/.+/i.test(url)) {
      errors.job_url = "Enter a valid URL starting with http:// or https://";
    }
    setEntryErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitApplication = () => {
    if (!validateManualEntry()) return;
    onSubmit({
      jobDescription,
      gptQA: gptQuestions
        .filter((q) => q.trim())
        .map((q, i) => ({
          question: q.trim(),
          answer: gptAnswers[i] || "",
        }))
        .filter((qa) => qa.answer),
      manualEntry,
    });
  };

  const handleAskGPT = async () => {
    const validQuestions = gptQuestions.filter((q) => q.trim());
    if (validQuestions.length === 0 || !selectedClientId) return;

    setGptLoading(true);
    setGptError("");
    setGptAnswers([]);
    setFeedbackRating(null);
    setFeedbackComment("");
    setShowFeedbackComment(false);

    try {
      if (validQuestions.length === 1) {
        const data = await askClientGPTAnswer(
          selectedClientId,
          jobDescription,
          validQuestions[0],
        );
        setGptAnswers([data.answer || "No answer received"]);
      } else {
        const data = await askClientGPTAnswers(
          selectedClientId,
          jobDescription,
          validQuestions,
        );
        setGptAnswers(data.answers || []);
      }
    } catch (error: any) {
      setGptError(
        error.message || "Failed to generate answers. Please try again.",
      );
    } finally {
      setGptLoading(false);
    }
  };

  const handleCopyAnswer = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const handleCopyAll = () => {
    const validQuestions = gptQuestions.filter((q) => q.trim());
    const text = validQuestions
      .map((q, i) => `Q: ${q}\nA: ${gptAnswers[i] || ""}`)
      .join("\n\n");
    navigator.clipboard.writeText(text);
    toast.success("All Q&As copied");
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

  const handleFeedback = (rating: "up" | "down") => {
    setFeedbackRating(rating);
    setShowFeedbackComment(true);
  };

  const handleSubmitFeedback = () => {
    console.log("[ClientGPT Feedback]", {
      questions: gptQuestions.filter((q) => q.trim()),
      answers: gptAnswers,
      rating: feedbackRating,
      comment: feedbackComment,
      clientId: selectedClientId,
      jobTitle: filterResult?.job_title,
      company: filterResult?.company,
      timestamp: new Date().toISOString(),
    });
    toast.success("Feedback recorded");
    setShowFeedbackComment(false);
  };

  // TODO: Remove feedback UI before production push (dev-only for prompt tuning)
  const showFeedback = true;

  // Step indicators
  const steps = [
    { num: 1, label: "Filter" },
    { num: 2, label: "Tailor" },
    { num: 3, label: "ClientGPT" },
    { num: 4, label: "Add Job" },
  ];

  if (!inline && !open) return null;

  const wizardInner = (
    <>
        {/* Step indicator */}
        <div className="flex items-center gap-2 px-1">
          {steps.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2 flex-1">
              <div className="flex items-center gap-2 flex-1">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    step === s.num
                      ? "bg-[#0077B5] text-white"
                      : step > s.num
                        ? "bg-green-500/20 text-green-500"
                        : "bg-white/10 text-muted-foreground"
                  }`}
                >
                  {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                </div>
                <span
                  className={`text-xs ${
                    step === s.num ? "text-white" : "text-muted-foreground"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div
                  className={`h-px flex-1 ${step > s.num ? "bg-green-500/30" : "bg-white/10"}`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="space-y-4 py-2">
          {/* ===== STEP 1: Filter ===== */}
          {step === 1 && (
            <>
              {tourWorkspace && (
                <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg border border-white/10">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs text-gray-400">Client:</span>
                  <span className="text-xs font-medium text-white">
                    {currentUser?.firstName} {currentUser?.lastName}
                  </span>
                </div>
              )}
              <div
                id={tourWorkspace ? "tour-filter-jd-section" : undefined}
                className="space-y-2"
              >
                {!tourWorkspace && (
                  <Label htmlFor="filter_jd">Paste Job Description</Label>
                )}
                <Textarea
                  id="tour-filter-jd"
                  placeholder={
                    tourWorkspace
                      ? "Paste a job description here..."
                      : "Paste the full job description here..."
                  }
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className={cn(
                    "min-h-[200px] bg-[#111] border-white/10",
                    tourWorkspace && "min-h-[160px] focus-visible:ring-red-500",
                  )}
                  disabled={isFiltering}
                />
                {tourWorkspace && !filterResult && !isFiltering && (
                  <Button
                    id="tour-filter-btn"
                    type="button"
                    onClick={onFilterSubmit}
                    disabled={!jobDescription.trim()}
                    className="w-full gap-2 bg-red-600 hover:bg-red-700 text-white"
                  >
                    <Filter className="w-4 h-4" />
                    Filter
                  </Button>
                )}
              </div>

              {isFiltering && (
                <div className="space-y-2">
                  <Progress
                    value={progress}
                    className="h-2 bg-white/10"
                    indicatorClassName="bg-red-500"
                  />
                  <p className="text-xs text-muted-foreground text-center">
                    {filterStatusMessage ?? "Analyzing job description..."}
                  </p>
                </div>
              )}

              {filterResult && (
                <div
                  id="tour-filter-result"
                  className={cn(
                    "rounded-lg border p-4",
                    isApply
                      ? "bg-green-500/10 border-green-500/30"
                      : isDuplicate
                        ? "bg-amber-500/10 border-amber-500/30"
                        : "bg-red-500/10 border-red-500/30",
                  )}
                >
                  <div className="flex items-center gap-2">
                    {isApply ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : isDuplicate ? (
                      <History className="w-5 h-5 text-amber-500" />
                    ) : (
                      <XOctagon className="w-5 h-5 text-red-500" />
                    )}
                    <span
                      className={cn(
                        "font-semibold",
                        isApply
                          ? "text-green-500"
                          : isDuplicate
                            ? "text-amber-500"
                            : "text-red-500",
                      )}
                    >
                      {isApply
                        ? "Apply"
                        : isDuplicate
                          ? "Already applied"
                          : "Skip"}
                    </span>
                  </div>
                  {(filterResult.job_title || filterResult.company) && (
                    <div className="flex items-center gap-2 mt-2 text-sm">
                      {filterResult.job_title &&
                        filterResult.job_title !== "Not specified" && (
                          <span className="text-white font-medium">
                            {filterResult.job_title}
                          </span>
                        )}
                      {filterResult.company &&
                        filterResult.company !== "Not specified" && (
                          <>
                            <span className="text-muted-foreground">@</span>
                            <span className="text-muted-foreground">
                              {filterResult.company}
                            </span>
                          </>
                        )}
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground mt-1">
                    {filterResult.reason}
                  </p>
                </div>
              )}
            </>
          )}

          {/* ===== STEP 2: Tailor ===== */}
          {step === 2 && (
            <div id="tour-tailor-panel">
              <ResumeTailorStep
                jobDescription={jobDescription}
                tourPreview={tourWorkspace}
              />
            </div>
          )}

          {/* ===== STEP 3: ClientGPT ===== */}
          {step === 3 && (
            <div id="tour-clientgpt-panel">
              {tourEmptyClientGpt ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  This job didn&apos;t have any application questions.
                </p>
              ) : (
              <>
              {/* Job context */}
              {filterResult && (
                <div className="flex items-center gap-2 text-sm">
                  <Briefcase className="w-4 h-4 text-muted-foreground" />
                  <span className="text-white font-medium">
                    {filterResult.job_title}
                  </span>
                  {filterResult.company &&
                    filterResult.company !== "Not specified" && (
                      <>
                        <span className="text-muted-foreground">@</span>
                        <span className="text-muted-foreground">
                          {filterResult.company}
                        </span>
                      </>
                    )}
                </div>
              )}

              <div className="space-y-3">
                <Label>Application Questions</Label>
                {gptQuestions.map((q, i) => (
                  <div key={i} className="flex gap-2">
                    <div className="flex items-center justify-center w-6 h-9 text-xs text-muted-foreground shrink-0">
                      {i + 1}.
                    </div>
                    <Textarea
                      placeholder={
                        i === 0
                          ? "e.g. Why are you interested in this role?"
                          : "Paste another question..."
                      }
                      value={q}
                      onChange={(e) => updateQuestion(i, e.target.value)}
                      className="min-h-[60px] bg-[#111] border-white/10 flex-1"
                      disabled={gptLoading}
                    />
                    {gptQuestions.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-red-400 shrink-0"
                        onClick={() => removeQuestion(i)}
                        disabled={gptLoading}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={addQuestion}
                  disabled={gptLoading}
                  className="w-full border-dashed"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Question
                </Button>

                <Button
                  onClick={handleAskGPT}
                  disabled={gptLoading || !gptQuestions.some((q) => q.trim())}
                  className="w-full bg-[#0077B5] hover:bg-[#006097] text-white"
                >
                  {gptLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating {
                        gptQuestions.filter((q) => q.trim()).length
                      }{" "}
                      answer
                      {gptQuestions.filter((q) => q.trim()).length !== 1
                        ? "s"
                        : ""}
                      ...
                    </>
                  ) : (
                    <>
                      <Bot className="w-4 h-4 mr-2" />
                      Generate{" "}
                      {gptQuestions.filter((q) => q.trim()).length > 1
                        ? `${gptQuestions.filter((q) => q.trim()).length} Answers`
                        : "Answer"}
                    </>
                  )}
                </Button>
              </div>

              {gptError && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                  {gptError}
                </div>
              )}

              {gptAnswers.length > 0 && (
                <div className="space-y-3">
                  {gptQuestions
                    .filter((q) => q.trim())
                    .map((q, i) => (
                      <div key={i} className="space-y-1">
                        <p className="text-xs text-muted-foreground pl-1">
                          Q{i + 1}: {q}
                        </p>
                        <div className="bg-muted/30 p-3 rounded-lg border border-white/10 flex items-start gap-2">
                          <p className="text-sm whitespace-pre-wrap flex-1">
                            {gptAnswers[i] || "No answer"}
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground"
                            onClick={() =>
                              handleCopyAnswer(gptAnswers[i] || "")
                            }
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}

                  <div className="flex items-center gap-2">
                    {showFeedback && (
                      <div className="flex items-center gap-1 ml-auto">
                        <Button
                          variant="ghost"
                          size="icon"
                          className={`h-8 w-8 ${feedbackRating === "up" ? "text-green-500 bg-green-500/10" : "text-muted-foreground"}`}
                          onClick={() => handleFeedback("up")}
                        >
                          <ThumbsUp className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={`h-8 w-8 ${feedbackRating === "down" ? "text-red-500 bg-red-500/10" : "text-muted-foreground"}`}
                          onClick={() => handleFeedback("down")}
                        >
                          <ThumbsDown className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {showFeedback && showFeedbackComment && (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Feedback note..."
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        className="flex-1 text-sm bg-[#111] border-white/10"
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleSubmitFeedback()
                        }
                      />
                      <Button size="sm" onClick={handleSubmitFeedback}>
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
              </>
              )}
            </div>
          )}

          {/* ===== STEP 4: Add Job ===== */}
          {step === 4 && (
            <div id="tour-add-job-fields" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="job_title">Job Title</Label>
                <Input
                  id="job_title"
                  placeholder="e.g. Senior Data Engineer"
                  value={manualEntry.job_title}
                  className={cn(
                    entryErrors.job_title &&
                      "border-red-500 focus-visible:ring-red-500/30",
                  )}
                  onChange={(e) => {
                    setManualEntry((prev) => ({
                      ...prev,
                      job_title: e.target.value,
                    }));
                    if (entryErrors.job_title) {
                      setEntryErrors((prev) => ({
                        ...prev,
                        job_title: undefined,
                      }));
                    }
                  }}
                />
                {entryErrors.job_title && (
                  <p className="text-xs text-red-500">{entryErrors.job_title}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="company_name">Company Name</Label>
                <Input
                  id="company_name"
                  placeholder="e.g. Google"
                  value={manualEntry.company_name}
                  className={cn(
                    entryErrors.company_name &&
                      "border-red-500 focus-visible:ring-red-500/30",
                  )}
                  onChange={(e) => {
                    setManualEntry((prev) => ({
                      ...prev,
                      company_name: e.target.value,
                    }));
                    if (entryErrors.company_name) {
                      setEntryErrors((prev) => ({
                        ...prev,
                        company_name: undefined,
                      }));
                    }
                  }}
                />
                {entryErrors.company_name && (
                  <p className="text-xs text-red-500">
                    {entryErrors.company_name}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="job_url">Job URL</Label>
                <Input
                  id="job_url"
                  placeholder="e.g. https://linkedin.com/jobs/view/..."
                  value={manualEntry.job_url}
                  className={cn(
                    entryErrors.job_url &&
                      "border-red-500 focus-visible:ring-red-500/30",
                  )}
                  onChange={(e) => {
                    setManualEntry((prev) => ({
                      ...prev,
                      job_url: e.target.value,
                    }));
                    if (entryErrors.job_url) {
                      setEntryErrors((prev) => ({
                        ...prev,
                        job_url: undefined,
                      }));
                    }
                  }}
                />
                {entryErrors.job_url && (
                  <p className="text-xs text-red-500">{entryErrors.job_url}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer with navigation */}
        <DialogFooter className="flex gap-2 sm:gap-2">
          {/* Left side: Back (steps 2–4), or Cancel in dialog-only step 1 */}
          {step === 1 ? (
            !inline ? (
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isFiltering}
              >
                Cancel
              </Button>
            ) : null
          ) : tourWorkspace ? (
            <span className="w-[52px]" aria-hidden />
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                if (step === 2) onApplicationTimerReset?.();
                setStep((step - 1) as 1 | 2 | 3);
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}

          <div className="flex flex-1 items-center justify-end gap-3 min-w-0">
            {step === 1 && filterGateError && (
              <p className="text-sm text-red-500 text-right leading-snug flex-1 min-w-0">
                {filterGateError}
              </p>
            )}

            {step === 1 && (
              <>
                {filterResult && !isFiltering && !tourWorkspace && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onFilterClear();
                      setJobDescription("");
                    }}
                  >
                    <Filter className="w-4 h-4 mr-2" />
                    Filter Again
                  </Button>
                )}
                {!isApply && !(tourWorkspace && step === 1) && (
                  <Button
                    id={tourWorkspace ? "tour-filter-btn-footer" : "tour-filter-btn"}
                    onClick={onFilterSubmit}
                    disabled={isFiltering || !jobDescription.trim()}
                    className="bg-red-600 hover:bg-red-700 text-white shrink-0"
                  >
                    {isFiltering ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Filtering...
                      </>
                    ) : (
                      <>
                        <Filter className="w-4 h-4 mr-2" />
                        Filter
                      </>
                    )}
                  </Button>
                )}
                {isApply && !isFiltering && (
                  <Button
                    id="tour-wizard-next"
                    onClick={() => {
                      if (tourWorkspace && onTourWizardNext) {
                        handleGoToTailor();
                        onTourWizardNext();
                        return;
                      }
                      handleGoToTailor();
                      onTourWizardNext?.();
                    }}
                    className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                  >
                    Next
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                )}
              </>
            )}
          </div>

          {step === 3 && tourWorkspace && (
            <Button
              id="tour-wizard-clientgpt-next"
              disabled={!tourRequireWizardNoQuestionsNext}
              onClick={() => {
                if (!tourRequireWizardNoQuestionsNext) return;
                handleGoToAddJob();
                onTourNoQuestionsNext?.();
              }}
              className={cn(
                "bg-green-600 hover:bg-green-700 text-white",
                !tourRequireWizardNoQuestionsNext &&
                  "opacity-50 cursor-not-allowed",
              )}
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}

          {step === 2 && !tourWorkspace && (
            <Button
              id="tour-wizard-tailor-next"
              onClick={handleGoToClientGPT}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}

          {step === 3 && !tourEmptyClientGpt && !tourWorkspace && (
            <Button
              onClick={handleGoToAddJob}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}

          {step === 2 && tourWorkspace && (
            <Button
              id="tour-wizard-tailor-next"
              onClick={() => {
                handleGoToClientGPT();
                onTourTailorNext?.();
              }}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}

          {step === 4 && (
            <Button
              id="tour-submit-application"
              onClick={handleSubmitApplication}
              disabled={isSubmitting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Application
                </>
              )}
            </Button>
          )}
        </DialogFooter>
    </>
  );

  if (inline) {
    return (
      <Card className="bg-[#111] border-white/10">
        <CardContent className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            {step === 1 && <Filter className="w-5 h-5 text-[#0077B5]" />}
            {step === 2 && <Target className="w-5 h-5 text-[#0077B5]" />}
            {step === 3 && <Bot className="w-5 h-5 text-[#0077B5]" />}
            {step === 4 && <Briefcase className="w-5 h-5" />}
            {step === 1 && "Filter job"}
            {step === 2 && "Tailor resume"}
            {step === 3 && "Application Q&A"}
            {step === 4 && "Log application"}
          </h2>
          {wizardInner}
        </CardContent>
      </Card>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === 1 && <Filter className="w-5 h-5 text-[#0077B5]" />}
            {step === 2 && <Target className="w-5 h-5 text-[#0077B5]" />}
            {step === 3 && <Bot className="w-5 h-5 text-[#0077B5]" />}
            {step === 4 && <Briefcase className="w-5 h-5" />}
            {step === 1 && "Filter Job"}
            {step === 2 && "Tailor Resume"}
            {step === 3 && "ClientGPT"}
            {step === 4 && "Add Application"}
          </DialogTitle>
        </DialogHeader>
        {wizardInner}
      </DialogContent>
    </Dialog>
  );
}
