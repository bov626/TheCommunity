import { useState, useEffect, useMemo } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import {
  fetchApplications,
  fetchAppliers,
  fetchTrainees,
  updateApplication,
} from "@/lib/api";
import type { Application } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, CheckCircle2, Trophy, Loader2, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { AppPagination } from "@/components/AppPagination";

/** Row shape returned by admin paginated applications (client + applier join) */
type ApplicationWithClient = Application & {
  client?: { id: string; first_name: string; last_name: string } | null;
  applier?: {
    id: string;
    first_name: string;
    last_name: string;
    email?: string;
  } | null;
};

const PAGE_LIMIT = 100;

export default function AdminApplicationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedApplier, setSelectedApplier] = useState<string | "all">("all");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim().slice(0, 120));
    }, 450);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedApplier, debouncedSearch]);

  const {
    data: result,
    isLoading: isLoadingApps,
    isFetching: isFetchingApps,
    isError,
    error,
  } = useQuery({
    queryKey: [
      "applications",
      "admin",
      currentPage,
      selectedApplier,
      debouncedSearch,
    ],
    queryFn: () =>
      fetchApplications({
        page: currentPage,
        limit: PAGE_LIMIT,
        applier_id:
          selectedApplier === "all" ? undefined : selectedApplier,
        search: debouncedSearch || undefined,
      }),
    placeholderData: keepPreviousData,
  });

  const applications: ApplicationWithClient[] =
    (result?.data ?? []) as ApplicationWithClient[];
  const total = result?.total ?? 0;
  const scopeTotal = result?.scope_total ?? total;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const showingFrom = total === 0 ? 0 : (currentPage - 1) * PAGE_LIMIT + 1;
  const showingTo = Math.min(currentPage * PAGE_LIMIT, total);

  const { data: appliers = [], isLoading: isLoadingAppliers } = useQuery({
    queryKey: ["appliers"],
    queryFn: fetchAppliers,
  });

  const { data: trainees = [], isLoading: isLoadingTrainees } = useQuery({
    queryKey: ["trainees"],
    queryFn: fetchTrainees,
  });

  /** Pills: full-time appliers only — same idea as Appliers "senior" list, plus trainee pipeline exclusions */
  const pillAppliers = useMemo(() => {
    const traineePipelineExclude = new Set(["training", "trial", "removed"]);
    return appliers.filter((a) => {
      if (!a.is_active) return false;
      if (a.is_junior) return false;
      const tr = trainees.find((t) => t.id === a.id);
      if (tr && traineePipelineExclude.has(tr.status)) return false;
      return true;
    });
  }, [appliers, trainees]);

  useEffect(() => {
    if (
      selectedApplier !== "all" &&
      !pillAppliers.some((a) => a.id === selectedApplier)
    ) {
      setSelectedApplier("all");
    }
  }, [selectedApplier, pillAppliers]);

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateApplication(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      toast({
        title: "Status updated",
        description: "Application status has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update application status.",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = async (value: string, description: string) => {
    if (!value) {
      toast({
        title: "Nothing to copy",
        description: "This value is missing on this row.",
        variant: "destructive",
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description });
    } catch {
      toast({
        title: "Copy failed",
        description: "Your browser may block clipboard access.",
        variant: "destructive",
      });
    }
  };

  const getApplierName = (app: ApplicationWithClient) => {
    if (app.applier) {
      return `${app.applier.first_name} ${app.applier.last_name}`.trim();
    }
    const applier = appliers.find((a) => a.id === app.applier_id);
    return applier ? `${applier.first_name} ${applier.last_name}` : "Unknown";
  };

  const getApplierInitials = (app: ApplicationWithClient) => {
    if (app.applier) {
      return `${app.applier.first_name[0] ?? "?"}${app.applier.last_name[0] ?? ""}`;
    }
    const applier = appliers.find((a) => a.id === app.applier_id);
    if (!applier) return "?";
    return `${applier.first_name[0]}${applier.last_name[0]}`;
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "offer":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "interview":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "rejected":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "applied":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/20";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const isLoading = isLoadingApps || isLoadingAppliers || isLoadingTrainees;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Applications Overview
        </h1>
        <p className="text-muted-foreground">
          Monitor and action all submitted applications.
        </p>
      </div>

      {isError && (
        <div
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          Failed to load applications:{" "}
          {error instanceof Error ? error.message : "Unknown error"}. Try again
          or check server logs.
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center bg-[#111] p-4 rounded-lg border border-white/5">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={selectedApplier === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedApplier("all")}
            className="rounded-full"
            data-testid="filter-all-appliers"
          >
            All Appliers
          </Button>
          {pillAppliers.map((applier) => (
            <Button
              key={applier.id}
              variant={selectedApplier === applier.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedApplier(applier.id)}
              className="rounded-full flex items-center gap-2"
              data-testid={`filter-applier-${applier.id}`}
            >
              <div className="w-4 h-4 rounded-full bg-primary/30 flex items-center justify-center text-[8px] font-bold text-primary">
                {applier.first_name[0]}
                {applier.last_name[0]}
              </div>
              {applier.first_name} {applier.last_name}
            </Button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search company or job title…"
            className="pl-9 bg-background"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-applications"
          />
          {isFetchingApps && !isLoadingApps && (
            <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Stats Summary — aggregates for current applier scope (from API) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-[#111] border-white/10">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-white">{scopeTotal}</div>
            <p className="text-sm text-muted-foreground">Total Apps</p>
          </CardContent>
        </Card>
        <Card className="bg-[#111] border-white/10">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-500">
              {result?.applied ?? 0}
            </div>
            <p className="text-sm text-muted-foreground">Applied</p>
          </CardContent>
        </Card>
        <Card className="bg-[#111] border-white/10">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-500">
              {result?.interviews ?? 0}
            </div>
            <p className="text-sm text-muted-foreground">Interviews</p>
          </CardContent>
        </Card>
        <Card className="bg-[#111] border-white/10">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-500">
              {result?.offers ?? 0}
            </div>
            <p className="text-sm text-muted-foreground">Offers</p>
          </CardContent>
        </Card>
      </div>

      {/* List */}
      <Card className="bg-[#111] border-white/10">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <div className="p-12 text-center text-muted-foreground">
              Could not load applications.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {applications.map((app) => {
                const status = app.status?.toLowerCase();
                return (
                <div
                  key={app.id}
                  className="p-4 hover:bg-white/5 transition-colors flex flex-col md:flex-row gap-4 justify-between items-center group"
                  data-testid={`application-row-${app.id}`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0 w-full">
                    <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center font-bold text-lg text-muted-foreground">
                      {app.company_name?.substring(0, 1) || "?"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-white truncate">
                          {app.job_title || "Unknown Role"}
                        </h3>
                        <Badge
                          variant="outline"
                          role="button"
                          tabIndex={0}
                          title="Click to copy application ID"
                          className={cn(
                            getStatusColor(app.status),
                            "cursor-pointer select-none hover:opacity-90"
                          )}
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyToClipboard(
                              app.id,
                              `Application ID: ${app.id}`
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              void copyToClipboard(
                                app.id,
                                `Application ID: ${app.id}`
                              );
                            }
                          }}
                        >
                          {app.status || "Pending"}
                        </Badge>
                        <Badge
                          variant="outline"
                          role="button"
                          tabIndex={0}
                          title="Click to copy client ID"
                          className="bg-slate-500/10 text-slate-300 border-slate-500/25 cursor-pointer select-none hover:opacity-90"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyToClipboard(
                              app.client_id,
                              `Client ID: ${app.client_id}`
                            );
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              void copyToClipboard(
                                app.client_id,
                                `Client ID: ${app.client_id}`
                              );
                            }
                          }}
                        >
                          {app.client
                            ? `${app.client.first_name} ${app.client.last_name}`.trim()
                            : "—"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
                        <span className="font-medium text-white">
                          {app.company_name || "Unknown Company"}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          Applied by
                          <span className="inline-flex items-center gap-1 ml-1">
                            <span className="w-4 h-4 rounded-full bg-primary/30 flex items-center justify-center text-[8px] font-bold text-primary">
                              {getApplierInitials(app)}
                            </span>
                            {getApplierName(app)}
                          </span>
                        </span>
                        <span>•</span>
                        <span>
                          {formatDate(app.applied_date || app.created_at)}
                        </span>
                        {app.duration_seconds && (
                          <>
                            <span>•</span>
                            <span>
                              {Math.floor(app.duration_seconds / 60)}:
                              {(app.duration_seconds % 60)
                                .toString()
                                .padStart(2, "0")}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="sm"
                      variant="outline"
                      className={
                        status === "interview"
                          ? "bg-blue-500/20 text-blue-500 border-blue-500/40"
                          : "border-blue-500/20 hover:bg-blue-500/10 hover:text-blue-500"
                      }
                      onClick={() =>
                        updateStatusMutation.mutate({
                          id: app.id,
                          status: status === "interview" ? "applied" : "Interview",
                        })
                      }
                      disabled={updateStatusMutation.isPending}
                      data-testid={`btn-interview-${app.id}`}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Interview
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className={
                        status === "offer" || status === "offered"
                          ? "bg-green-500/20 text-green-500 border-green-500/40"
                          : "border-green-500/20 hover:bg-green-500/10 hover:text-green-500"
                      }
                      onClick={() =>
                        updateStatusMutation.mutate({
                          id: app.id,
                          status: status === "offer" || status === "offered" ? "applied" : "Offer",
                        })
                      }
                      disabled={updateStatusMutation.isPending}
                      data-testid={`btn-offer-${app.id}`}
                    >
                      <Trophy className="w-4 h-4 mr-2" />
                      Offer
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className={
                        status === "rejected"
                          ? "bg-red-500/20 text-red-500 border-red-500/40"
                          : "border-red-500/20 hover:bg-red-500/10 hover:text-red-500"
                      }
                      onClick={() =>
                        updateStatusMutation.mutate({
                          id: app.id,
                          status: status === "rejected" ? "applied" : "Rejected",
                        })
                      }
                      disabled={updateStatusMutation.isPending}
                      data-testid={`btn-rejected-${app.id}`}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Rejected
                    </Button>
                  </div>
                </div>
              );
              })}

              {applications.length === 0 && !isLoading && !isError && (
                <div className="p-12 text-center text-muted-foreground">
                  {debouncedSearch
                    ? "No applications match your search. Try different company or job title keywords."
                    : scopeTotal === 0
                      ? "No applications have been submitted yet."
                      : "No applications on this page."}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {!isLoading && !isError && total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>
            Showing {showingFrom}–{showingTo} of {total}
          </p>
          {totalPages > 1 && (
            <AppPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      )}
    </div>
  );
}
