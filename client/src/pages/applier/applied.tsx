import { useState, useEffect, useRef, useMemo } from "react";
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
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  fetchApplications,
  apiFetch,
  fetchClient,
  fetchClientDocuments,
  filterJobDescription,
  askClientGPTAnswer,
  askClientGPTAnswers,
} from "@/lib/api";
import { AppPagination } from "@/components/AppPagination";
import type { JobFilterResult } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import type { Application, Client, ClientDocument } from "@shared/schema";
import { ClientDetailsPanel } from "./client-details-preview";
import { ClientCard } from "@/components/ClientCard";
import { motion, AnimatePresence } from "framer-motion";
import { Metronome } from "ldrs/react";
import "ldrs/react/Metronome.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";

export default function AppliedPage() {
  const { currentUser } = useUser();
  const isMember = currentUser?.role === "Member";
  const isApplierLike = isMember;
  const isJunior = currentUser?.isJunior ?? false;
  const [memberView, setMemberView] = useState<"applying" | "all">("applying");
  const queryString = useSearch();
  const [, setLocation] = useLocation();
  const urlParams = useMemo(() => new URLSearchParams(queryString), [queryString]);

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filterJD, setFilterJD] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);
  const [filterResult, setFilterResult] = useState<JobFilterResult | null>(
    null,
  );
  const filterStartTime = useRef<number | null>(null);

  // Client selection state
  const [assignedClients, setAssignedClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useLocalStorage<string | null>("selectedClientID", null);
  const [isLoadingClients, setIsLoadingClients] = useState(true);

  // Community members: always use own id, default to Applying view
  useEffect(() => {
    if (isMember && currentUser?.id) {
      setSelectedClientId(currentUser.id);
      setShowWizard(true);
    }
  }, [isMember, currentUser?.id, setSelectedClientId]);

  // Follow-up tab state (fetched separately, bounded by current applier)
  const [followUpJobs, setFollowUpJobs] = useState<Application[]>([]);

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
    setCurrentPage(1);
    setSearch("");
    setCommittedSearch("");
  }, [selectedClientId]);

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
    if (!selectedClientId) return;

    setIsLoading(true);
    fetchApplications({
      client_id: selectedClientId,
      page: currentPage,
      limit: PAGE_LIMIT,
      search: committedSearch || undefined,
      applier_id: isJunior ? currentUser.id : undefined,
    })
      .then((result) => {
        setApplications(result?.data ?? []);
        setTotalApplications(result?.total ?? 0);
        if (!committedSearch) setClientTotal(result?.total ?? 0);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [selectedClientId, currentPage, committedSearch, currentUser?.id]);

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
  const selectedClientName = selectedClient
    ? `${selectedClient.first_name} ${selectedClient.last_name}`.trim()
    : "No client";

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
        toast.success("🎉 Interview! Great work!");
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

  // Small confetti burst
  const triggerConfetti = () => {
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ["#0077B5", "#00A0DC", "#ffffff"], // LinkedIn blue colors
    });
  };

  const handleFilterSubmit = async () => {
    if (!filterJD.trim()) {
      toast.error("Please paste a job description");
      return;
    }

    if (!selectedClientId) {
      toast.error("No client selected");
      return;
    }

    setIsFiltering(true);
    setFilterResult(null);

    try {
      const result = await filterJobDescription(
        selectedClientId,
        filterJD.trim(),
      );
      setFilterResult(result);
      if (result.decision === "CONTINUE") {
        filterStartTime.current = Date.now();
      }
    } catch (error) {
      toast.error("Failed to filter job description");
      console.error(error);
    } finally {
      setIsFiltering(false);
    }
  };

  const handleManualSubmit = async (wizardData: {
    jobDescription: string;
    gptQA: { question: string; answer: string }[];
    manualEntry: { job_title: string; company_name: string; job_url: string };
  }) => {
    const { manualEntry } = wizardData;
    if (
      !manualEntry.job_title.trim() ||
      !manualEntry.company_name.trim() ||
      !manualEntry.job_url.trim()
    ) {
      toast.error("Please fill in all fields");
      return;
    }

    if (!selectedClientId) {
      toast.error("No client selected. Please select a client first.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await apiFetch("/api/applications/manual-linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applier_id: currentUser?.id,
          client_id: selectedClientId,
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
        throw new Error("Failed to add application");
      }

      const newApp = await response.json();

      // Add to local state
      setApplications((prev) => [newApp.data.applicationData, ...prev]);

      // Reset form, timer, and close wizard
      filterStartTime.current = null;
      setShowWizard(false);

      // Trigger confetti
      triggerConfetti();

      toast.success("LinkedIn application added! +$0.28");
    } catch (error) {
      toast.error("Failed to add application");
      console.error(error);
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

  if (!isLoading && (applications?.length ?? 0) === 0 && currentPage === 1 && !committedSearch) {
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
                filterStartTime.current = null;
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
          jobDescription={filterJD}
          setJobDescription={setFilterJD}
          onFilterSubmit={handleFilterSubmit}
          onFilterClear={() => setFilterResult(null)}
          isFiltering={isFiltering}
          filterResult={filterResult}
          selectedClientName={selectedClientName}
          selectedClientId={selectedClientId ?? null}
          onSubmit={handleManualSubmit}
          isSubmitting={isSubmitting}
          currentUser={currentUser}
        />
      </div>
    );
  }

  // Job card renderer (shared between tabs)
  const renderJobCard = (app: Application, showFollowUp: boolean) => {
    const isManualLinkedIn = app.source === "linkedin_manual";
    const jobUrl = app.linkedin_url || app.job_url;
    const isUpdating = updatingIds.has(app.id);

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
                <Badge
                  variant="outline"
                  className={
                    app.status?.toLowerCase() === "interview"
                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                      : app.status?.toLowerCase() === "rejected"
                        ? "bg-red-500/10 text-red-500 border-red-500/20"
                        : app.followed_up
                          ? "bg-purple-500/10 text-purple-500 border-purple-500/20"
                          : isManualLinkedIn
                            ? "bg-[#0077B5]/10 text-[#0077B5] border-[#0077B5]/20"
                            : "bg-green-500/10 text-green-500 border-green-500/20"
                  }
                >
                  {app.status?.toLowerCase() === "interview"
                    ? "Interview"
                    : app.status?.toLowerCase() === "rejected"
                      ? "Rejected"
                      : app.followed_up
                        ? "Followed Up"
                        : app.status}
                </Badge>
              )}

              {/* Status change dropdown - only in All Applied view */}
              {!showFollowUp && (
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
              )}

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

  if (isMember) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Applications
          </h1>
          <p className="text-muted-foreground mt-1">
            Add new applications or track everything you have submitted.
          </p>
        </div>

        <Tabs
          value={memberView}
          onValueChange={(v) => {
            setMemberView(v as "applying" | "all");
            if (v === "applying") setShowWizard(true);
          }}
          className="space-y-4"
        >
          <TabsList className="bg-[#111] border border-white/10">
            <TabsTrigger value="applying">Applying</TabsTrigger>
            <TabsTrigger value="all">
              All Applications ({clientTotal})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="applying" className="space-y-4">
            <Card className="bg-[#111] border-white/10">
              <CardContent className="p-6 text-center space-y-4">
                <Briefcase className="w-12 h-12 mx-auto text-primary/60" />
                <p className="text-muted-foreground text-sm max-w-md mx-auto">
                  Use the application wizard to filter jobs, answer application
                  questions, and log each application you submit.
                </p>
                <Button
                  className="bg-red-600 hover:bg-red-700 text-white"
                  onClick={() => {
                    setFilterResult(null);
                    setFilterJD("");
                    filterStartTime.current = null;
                    setShowWizard(true);
                  }}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  {showWizard ? "Continue Application" : "Start Application"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="all" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {committedSearch
                  ? `${totalApplications} result${totalApplications !== 1 ? "s" : ""}`
                  : `${clientTotal} application${clientTotal !== 1 ? "s" : ""}`}
              </p>
              {renderSearchInput()}
            </div>
            {isLoading
              ? renderLoader()
              : applications.length === 0
                ? (
                  <Card className="border-dashed">
                    <CardContent className="p-12 text-center text-muted-foreground">
                      No applications yet. Switch to Applying to add your first.
                    </CardContent>
                  </Card>
                )
                : applications.map((app) => renderJobCard(app, false))}
            <AppPagination
              currentPage={currentPage}
              totalPages={Math.ceil(totalApplications / PAGE_LIMIT)}
              onPageChange={setCurrentPage}
            />
          </TabsContent>
        </Tabs>

        <AddJobWizard
          open={showWizard}
          onOpenChange={setShowWizard}
          jobDescription={filterJD}
          setJobDescription={setFilterJD}
          onFilterSubmit={handleFilterSubmit}
          onFilterClear={() => setFilterResult(null)}
          isFiltering={isFiltering}
          filterResult={filterResult}
          selectedClientName={currentUser?.name ?? "You"}
          selectedClientId={selectedClientId ?? currentUser?.id ?? null}
          onSubmit={handleManualSubmit}
          isSubmitting={isSubmitting}
          currentUser={currentUser}
        />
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
            onClick={() => {
              setFilterResult(null);
              setFilterJD("");
              filterStartTime.current = null;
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

          <TabsContent value="all" className="space-y-4">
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
        jobDescription={filterJD}
        setJobDescription={setFilterJD}
        onFilterSubmit={handleFilterSubmit}
        onFilterClear={() => setFilterResult(null)}
        isFiltering={isFiltering}
        filterResult={filterResult}
        selectedClientName={selectedClientName}
        selectedClientId={selectedClientId ?? null}
        onSubmit={handleManualSubmit}
        isSubmitting={isSubmitting}
        currentUser={currentUser}
      />
    </div>
  );
}

// Add Job Wizard - 3-step flow: Filter > ClientGPT > Add Job
function AddJobWizard({
  open,
  onOpenChange,
  jobDescription,
  setJobDescription,
  onFilterSubmit,
  onFilterClear,
  isFiltering,
  filterResult,
  selectedClientName,
  selectedClientId,
  onSubmit,
  isSubmitting,
  currentUser,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobDescription: string;
  setJobDescription: (value: string) => void;
  onFilterSubmit: () => void;
  onFilterClear: () => void;
  isFiltering: boolean;
  filterResult: JobFilterResult | null;
  selectedClientName: string;
  selectedClientId: string | null;
  onSubmit: (wizardData: {
    jobDescription: string;
    gptQA: { question: string; answer: string }[];
    manualEntry: { job_title: string; company_name: string; job_url: string };
  }) => void;
  isSubmitting: boolean;
  currentUser: any;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const isApply = filterResult?.decision === "CONTINUE";

  // Manual entry fields - kept in wizard to avoid re-rendering parent on every keystroke
  const [manualEntry, setManualEntry] = useState({
    job_title: "",
    company_name: "",
    job_url: "",
  });

  // Filter progress animation
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // ClientGPT state - multi-question
  const [gptQuestions, setGptQuestions] = useState<string[]>([""]);
  const [gptAnswers, setGptAnswers] = useState<string[]>([]);
  const [gptLoading, setGptLoading] = useState(false);
  const [gptError, setGptError] = useState("");

  // Admin feedback state
  const [feedbackRating, setFeedbackRating] = useState<"up" | "down" | null>(
    null,
  );
  const [feedbackComment, setFeedbackComment] = useState("");
  const [showFeedbackComment, setShowFeedbackComment] = useState(false);

  // Reset wizard state when opened/closed
  useEffect(() => {
    if (open) {
      setStep(1);
      setManualEntry({ job_title: "", company_name: "", job_url: "" });
      setGptQuestions([""]);
      setGptAnswers([]);
      setGptError("");
      setFeedbackRating(null);
      setFeedbackComment("");
      setShowFeedbackComment(false);
    }
  }, [open]);

  // Animate progress bar over ~4s when filtering
  const ESTIMATED_MS = 4000;
  useEffect(() => {
    if (isFiltering) {
      setProgress(0);
      const startTime = Date.now();
      intervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const raw = elapsed / ESTIMATED_MS;
        const eased = Math.min(
          raw < 1 ? raw * 90 : 90 + (1 - Math.exp(-(raw - 1) * 2)) * 8,
          98,
        );
        setProgress(eased);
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
  }, [isFiltering, filterResult]);

  const handleGoToClientGPT = () => {
    if (filterResult) {
      setManualEntry((prev) => ({
        ...prev,
        job_title: filterResult.job_title || "",
        company_name: filterResult.company || "",
      }));
    }
    setStep(2);
  };

  const handleGoToAddJob = () => {
    setStep(3);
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
    { num: 2, label: "ClientGPT" },
    { num: 3, label: "Add Job" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === 1 && <Filter className="w-5 h-5 text-[#0077B5]" />}
            {step === 2 && <Bot className="w-5 h-5 text-[#0077B5]" />}
            {step === 3 && <Briefcase className="w-5 h-5" />}
            {step === 1 && "Filter Job"}
            {step === 2 && "ClientGPT"}
            {step === 3 && "Add Application"}
          </DialogTitle>
        </DialogHeader>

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
          {/* Client badge */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-white/5 border border-white/10 w-fit">
            <User className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Client:</span>
            <span className="text-sm font-medium">{selectedClientName}</span>
          </div>

          {/* ===== STEP 1: Filter ===== */}
          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="filter_jd">Paste Job Description</Label>
                <Textarea
                  id="filter_jd"
                  placeholder="Paste the full job description here..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="min-h-[200px] bg-[#111] border-white/10"
                  disabled={isFiltering}
                />
              </div>

              {isFiltering && (
                <div className="space-y-2">
                  <Progress
                    value={progress}
                    className="h-2 bg-white/10"
                    indicatorClassName="bg-red-500"
                  />
                  <p className="text-xs text-muted-foreground text-center">
                    Analyzing job description...
                  </p>
                </div>
              )}

              {filterResult && (
                <div
                  className={`rounded-lg border p-4 ${
                    isApply
                      ? "bg-green-500/10 border-green-500/30"
                      : "bg-red-500/10 border-red-500/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isApply ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : (
                      <XOctagon className="w-5 h-5 text-red-500" />
                    )}
                    <span
                      className={`font-semibold ${
                        isApply ? "text-green-500" : "text-red-500"
                      }`}
                    >
                      {isApply ? "Apply" : "Skip"}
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

          {/* ===== STEP 2: ClientGPT ===== */}
          {step === 2 && (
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

          {/* ===== STEP 3: Add Job ===== */}
          {step === 3 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="job_title">Job Title</Label>
                <Input
                  id="job_title"
                  placeholder="e.g. Senior Data Engineer"
                  value={manualEntry.job_title}
                  onChange={(e) =>
                    setManualEntry((prev) => ({
                      ...prev,
                      job_title: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company_name">Company Name</Label>
                <Input
                  id="company_name"
                  placeholder="e.g. Google"
                  value={manualEntry.company_name}
                  onChange={(e) =>
                    setManualEntry((prev) => ({
                      ...prev,
                      company_name: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="job_url">Job URL</Label>
                <Input
                  id="job_url"
                  placeholder="e.g. https://linkedin.com/jobs/view/..."
                  value={manualEntry.job_url}
                  onChange={(e) =>
                    setManualEntry((prev) => ({
                      ...prev,
                      job_url: e.target.value,
                    }))
                  }
                />
              </div>
            </>
          )}
        </div>

        {/* Footer with navigation */}
        <DialogFooter className="flex gap-2 sm:gap-2">
          {/* Left side: Back or Cancel */}
          {step === 1 ? (
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isFiltering}
            >
              Cancel
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => setStep((step - 1) as 1 | 2)}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          )}

          <div className="flex-1" />

          {/* Right side: Step-specific actions */}
          {step === 1 && (
            <>
              {filterResult && !isFiltering && (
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
              {!isApply && (
                <Button
                  onClick={onFilterSubmit}
                  disabled={isFiltering || !jobDescription.trim()}
                  className="bg-red-600 hover:bg-red-700 text-white"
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
                  onClick={handleGoToClientGPT}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Next
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              )}
            </>
          )}

          {step === 2 && (
            <Button
              onClick={handleGoToAddJob}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}

          {step === 3 && (
            <Button
              onClick={() =>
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
                })
              }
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
      </DialogContent>
    </Dialog>
  );
}
