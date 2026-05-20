import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Briefcase,
  ExternalLink,
  Loader2,
  FileText,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { fetchClients, apiFetch } from "@/lib/api";
import type { Client, Application, Interview } from "@shared/schema";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const NEW_INTERVIEWS_CLIENT_ID = "__new_interviews__";

export default function AdminInterviewsPage() {
  const [selectedClientId, setSelectedClientId] = useState<string>(
    NEW_INTERVIEWS_CLIENT_ID,
  );
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [prepDocModalOpen, setPrepDocModalOpen] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [prepDocContent, setPrepDocContent] = useState("");
  const [jdText, setJdText] = useState("");
  const [sendEmailModalOpen, setSendEmailModalOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all clients
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: fetchClients,
  });

  const isNewInterviewsView =
    selectedClientId === NEW_INTERVIEWS_CLIENT_ID;

  const clientById = new Map(clients.map((c: Client) => [c.id, c]));

  const {
    data: pendingApps = [],
    isLoading: isLoadingPending,
    isFetching: isFetchingPending,
  } = useQuery({
    queryKey: ["pending-prep-review"],
    queryFn: async () => {
      const response = await apiFetch("/api/applications/pending-prep-review");
      if (!response.ok) throw new Error("Failed to fetch new interviews");
      return response.json() as Promise<Application[]>;
    },
    refetchInterval: 30_000,
  });

  // Fetch applications with interview status for selected client
  const { data: interviewApps = [], isLoading: isLoadingApps } = useQuery({
    queryKey: ["interview-applications", selectedClientId],
    queryFn: async () => {
      const response = await apiFetch(
        `/api/applications?client_id=${selectedClientId}&limit=5000`,
      );
      if (!response.ok) throw new Error("Failed to fetch applications");
      const result = await response.json();
      const data = result?.data ?? [];
      return data.filter((app: Application) => {
        if (app.status?.toLowerCase() !== "interview") return false;
        if (app.prep_doc && app.prep_doc_generated_at && !app.prep_doc_reviewed_at) {
          return false;
        }
        return true;
      });
    },
    enabled: !!selectedClientId && !isNewInterviewsView,
  });

  const { data: interviews = [] } = useQuery({
    queryKey: ["interviews", selectedClientId],
    queryFn: async () => {
      const response = await apiFetch(
        `/api/interviews?client_id=${selectedClientId}`,
      );
      if (!response.ok) throw new Error("Failed to fetch interviews");
      return response.json();
    },
    enabled: !!selectedClientId && !isNewInterviewsView,
  });

  const { data: allInterviews = [] } = useQuery({
    queryKey: ["interviews", "all"],
    queryFn: async () => {
      const response = await apiFetch("/api/interviews");
      if (!response.ok) throw new Error("Failed to fetch interviews");
      return response.json();
    },
    enabled: isNewInterviewsView,
  });

  const isLoadingList = isNewInterviewsView ? isLoadingPending : isLoadingApps;
  const displayApps = isNewInterviewsView ? pendingApps : interviewApps;

  const interviewByApplicationId = new Map<string, Interview>();
  const interviewsForLookup = isNewInterviewsView ? allInterviews : interviews;
  for (const i of interviewsForLookup as Interview[]) {
    if (i?.application_id) interviewByApplicationId.set(i.application_id, i);
  }

  // Save prep doc mutation
  const savePrepDocMutation = useMutation({
    mutationFn: async ({
      appId,
      prepDoc,
      markReviewed,
    }: {
      appId: string;
      prepDoc: string;
      markReviewed: boolean;
    }) => {
      const response = await apiFetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prep_doc: prepDoc,
          ...(markReviewed ? { mark_prep_reviewed: true } : {}),
        }),
      });
      if (!response.ok) throw new Error("Failed to save prep doc");
      return response.json();
    },
    onSuccess: (_data, { markReviewed }) => {
      queryClient.invalidateQueries({
        queryKey: ["interview-applications", selectedClientId],
      });
      queryClient.invalidateQueries({ queryKey: ["pending-prep-review"] });
      toast({
        title: markReviewed
          ? "Prep doc saved and marked reviewed"
          : "Prep doc saved!",
      });
      setPrepDocModalOpen(false);
    },
    onError: () => {
      toast({ title: "Failed to save prep doc", variant: "destructive" });
    },
  });

  // Generate prep doc mutation
  const generatePrepMutation = useMutation({
    mutationFn: async ({
      appId,
      jdText,
    }: {
      appId: string;
      jdText: string;
    }) => {
      const response = await apiFetch(
        `/api/applications/${appId}/generate-prep`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jd_text: jdText }),
        },
      );
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate prep doc");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["interview-applications", selectedClientId],
      });
      toast({ title: "Prep doc generated!" });
      setGenerateModalOpen(false);
      setJdText("");
      // Open the view/edit modal with the generated content
      if (selectedApp) {
        setPrepDocContent(data.prep_doc);
        setPrepDocModalOpen(true);
      }
    },
    onError: (error: Error) => {
      toast({ title: error.message, variant: "destructive" });
    },
  });

  const sendPrepDocEmailMutation = useMutation({
    mutationFn: async ({
      clientId,
      applicationId,
      subject,
      message,
    }: {
      clientId: string;
      applicationId: string;
      subject: string;
      message: string;
    }) => {
      const response = await apiFetch("/api/admin/send-prep-doc-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, applicationId, subject, message }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || "Failed to send email");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interviews", selectedClientId] });
      queryClient.invalidateQueries({ queryKey: ["interviews", "all"] });
      queryClient.invalidateQueries({ queryKey: ["pending-prep-review"] });
      toast({ title: "Email sent to client!" });
      setSendEmailModalOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: error.message, variant: "destructive" });
    },
  });

  const saveReviewAndEmailMutation = useMutation({
    mutationFn: async ({
      app,
      prepDoc,
      subject,
      message,
    }: {
      app: Application;
      prepDoc: string;
      subject: string;
      message: string;
    }) => {
      const saveRes = await apiFetch(`/api/applications/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prep_doc: prepDoc,
          mark_prep_reviewed: true,
        }),
      });
      if (!saveRes.ok) throw new Error("Failed to save prep doc");

      const alreadySent = interviewByApplicationId.get(app.id)?.prep_doc_email_sent_at;
      if (!alreadySent) {
        const emailRes = await apiFetch("/api/admin/send-prep-doc-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: app.client_id,
            applicationId: app.id,
            subject,
            message,
          }),
        });
        if (!emailRes.ok) {
          const error = await emailRes.json().catch(() => ({}));
          throw new Error(error?.error || "Saved but failed to send email");
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["interview-applications", selectedClientId],
      });
      queryClient.invalidateQueries({ queryKey: ["pending-prep-review"] });
      queryClient.invalidateQueries({ queryKey: ["interviews", "all"] });
      toast({ title: "Prep doc saved and email sent to client!" });
      setPrepDocModalOpen(false);
      setSendEmailModalOpen(false);
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ["pending-prep-review"] });
      queryClient.invalidateQueries({ queryKey: ["interviews", "all"] });
      toast({ title: error.message, variant: "destructive" });
    },
  });

  // Filter clients that are applying or done
  const activeClients = clients.filter(
    (c: Client) => c.status === "applying" || c.status === "done",
  );

  // Open prep doc modal for viewing/editing
  const openPrepDoc = (app: Application) => {
    setSelectedApp(app);
    setPrepDocContent((app as any).prep_doc || "");
    setPrepDocModalOpen(true);
  };

  const openSendEmailModal = () => {
    if (!selectedApp) return;
    const co = (selectedApp.company_name || "").trim();
    const pos = (selectedApp.job_title || "").trim();
    setEmailSubject(co ? `New Interview @ ${co}!` : `New Interview!`);
    let intro = "Just finished up a prep document.";
    if (pos && co) intro = `Just finished up a prep document for ${pos} at ${co}.`;
    else if (pos) intro = `Just finished up a prep document for ${pos}.`;
    else if (co) intro = `Just finished up a prep document at ${co}.`;
    setEmailMessage(intro);
    setSendEmailModalOpen(true);
  };

  // Open generate modal
  const openGenerateModal = (app: Application) => {
    setSelectedApp(app);
    setJdText(app.job_description || "");
    setGenerateModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Interviews
          </h1>
          <p className="text-muted-foreground mt-1">
            Review new auto-generated prep docs or manage interviews by client.
          </p>
        </div>
        {isNewInterviewsView && isFetchingPending && !isLoadingPending && (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        )}
      </div>

      {/* Client Selector */}
      <Card className="bg-[#111] border-white/10">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium text-muted-foreground">
              View:
            </label>
            <Select
              value={selectedClientId}
              onValueChange={setSelectedClientId}
            >
              <SelectTrigger className="w-[320px] bg-black border-white/10">
                <SelectValue placeholder="Choose a view..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEW_INTERVIEWS_CLIENT_ID}>
                  New Interviews
                  {pendingApps.length > 0 ? ` (${pendingApps.length})` : ""}
                </SelectItem>
                {activeClients.map((client: Client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.first_name} {client.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {isLoadingList ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Interviews */}
          <div>
            <h2 className="text-xl font-bold text-white mb-4">
              {isNewInterviewsView
                ? `New Interviews (${displayApps.length})`
                : `Interviews (${displayApps.length})`}
            </h2>
            {isNewInterviewsView && (
              <p className="text-sm text-muted-foreground -mt-2 mb-4">
                Auto-generated prep docs awaiting review. Save to approve and
                move to that client&apos;s interview list.
              </p>
            )}
            {displayApps.length === 0 ? (
              <Card className="bg-[#111] border-white/10">
                <CardContent className="py-8 text-center text-muted-foreground">
                  {isNewInterviewsView
                    ? "All caught up — no new interviews waiting for review."
                    : "No interviews for this client."}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {displayApps.map((app: Application) => {
                  const client = clientById.get(app.client_id);
                  return (
                    <Card
                    key={app.id}
                    className="bg-[#111] border-white/10 hover:border-white/20 transition-colors"
                  >
                    <CardContent className="p-4">
                      {/* Main row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`h-12 w-12 rounded-lg flex items-center justify-center ${
                              isNewInterviewsView
                                ? "bg-amber-500/10"
                                : "bg-blue-500/10"
                            }`}
                          >
                            <Briefcase
                              className={`w-6 h-6 ${
                                isNewInterviewsView
                                  ? "text-amber-500"
                                  : "text-blue-500"
                              }`}
                            />
                          </div>
                          <div>
                            <h3 className="font-semibold text-white">
                              {app.company_name}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {app.job_title}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {isNewInterviewsView ? (
                                <>
                                  {client
                                    ? `${client.first_name} ${client.last_name}`
                                    : "Unknown client"}
                                  {app.prep_doc_generated_at && (
                                    <>
                                      {" · "}Generated{" "}
                                      {format(
                                        new Date(app.prep_doc_generated_at),
                                        "MMM d, h:mm a",
                                      )}
                                    </>
                                  )}
                                </>
                              ) : (
                                <>
                                  Applied:{" "}
                                  {app.applied_date
                                    ? format(
                                        new Date(app.applied_date),
                                        "MMM d, yyyy",
                                      )
                                    : "Unknown"}
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isNewInterviewsView ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openPrepDoc(app)}
                              className="gap-2"
                            >
                              <FileText className="w-4 h-4" />
                              Review prep doc
                            </Button>
                          ) : (
                          <>
                          {app.prep_doc ? (
                            <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                              Prep Ready
                            </Badge>
                          ) : (
                            <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                              Needs Prep
                            </Badge>
                          )}

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openGenerateModal(app)}
                            className="gap-2"
                          >
                            {app.prep_doc ? (
                              <>
                                <RefreshCw className="w-4 h-4" />
                                Regenerate
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4" />
                                Generate Prep
                              </>
                            )}
                          </Button>

                          {app.prep_doc && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openPrepDoc(app)}
                              className="gap-2"
                            >
                              <FileText className="w-4 h-4" />
                              View Prep
                            </Button>
                          )}

                          {/* View Job button */}
                          {app.job_url && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => window.open(app.job_url, "_blank")}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          )}

                          {/* Expand/Collapse */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setExpandedAppId(
                                expandedAppId === app.id ? null : app.id,
                              )
                            }
                          >
                            {expandedAppId === app.id ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </Button>
                          </>
                          )}
                        </div>
                      </div>

                      {!isNewInterviewsView && expandedAppId === app.id && (
                        <div className="mt-4 pt-4 border-t border-white/10">
                          <h4 className="text-sm font-medium text-white mb-2">
                            Prep Doc Preview
                          </h4>
                          {(app as any).prep_doc ? (
                            <div className="bg-black/50 rounded-lg p-4 text-sm text-muted-foreground whitespace-pre-wrap max-h-96 overflow-y-auto">
                              {(app as any).prep_doc}
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">
                              No prep doc yet. Click "Generate Prep" to create
                              one.
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Generate Prep Modal */}
      <Dialog open={generateModalOpen} onOpenChange={setGenerateModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Generate Prep Doc: {selectedApp?.company_name}
            </DialogTitle>
            <DialogDescription>
              Paste the job description below. Claude will research the company
              and generate a comprehensive interview prep document.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-2 block">
                Job Description
              </label>
              <Textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description here..."
                className="min-h-[300px] bg-black border-white/10"
              />
            </div>
            <div className="flex justify-between items-center">
              <p className="text-xs text-muted-foreground">
                This will call Claude with web search to research the company.
                Takes ~30-60 seconds.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setGenerateModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (selectedApp && jdText.trim()) {
                      generatePrepMutation.mutate({
                        appId: selectedApp.id,
                        jdText: jdText.trim(),
                      });
                    }
                  }}
                  disabled={generatePrepMutation.isPending || !jdText.trim()}
                >
                  {generatePrepMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Generate Prep Doc
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View/Edit Prep Doc Modal */}
      <Dialog open={prepDocModalOpen} onOpenChange={setPrepDocModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Prep Doc: {selectedApp?.company_name} - {selectedApp?.job_title}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={prepDocContent}
              onChange={(e) => setPrepDocContent(e.target.value)}
              placeholder="Prep doc content..."
              className="min-h-[500px] bg-black border-white/10 font-mono text-sm"
            />
            <div className="flex justify-end gap-2 flex-wrap">
              <Button
                variant="secondary"
                onClick={openSendEmailModal}
                disabled={
                  !selectedApp ||
                  !!interviewByApplicationId.get(selectedApp.id)?.prep_doc_email_sent_at ||
                  sendPrepDocEmailMutation.isPending ||
                  saveReviewAndEmailMutation.isPending
                }
              >
                {interviewByApplicationId.get(selectedApp?.id || "")?.prep_doc_email_sent_at
                  ? "Email sent"
                  : sendPrepDocEmailMutation.isPending
                    ? "Sending..."
                    : "Send email"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setPrepDocModalOpen(false)}
              >
                Cancel
              </Button>
              {isNewInterviewsView && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setPrepDocModalOpen(false);
                    if (selectedApp) openGenerateModal(selectedApp);
                  }}
                  disabled={generatePrepMutation.isPending}
                  className="gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Regenerate
                </Button>
              )}
              <Button
                onClick={() => {
                  if (selectedApp) {
                    savePrepDocMutation.mutate({
                      appId: selectedApp.id,
                      prepDoc: prepDocContent,
                      markReviewed: isNewInterviewsView,
                    });
                  }
                }}
                disabled={
                  savePrepDocMutation.isPending ||
                  saveReviewAndEmailMutation.isPending
                }
              >
                {savePrepDocMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {isNewInterviewsView
                  ? "Save & mark reviewed"
                  : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={sendEmailModalOpen} onOpenChange={setSendEmailModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Send prep doc email</DialogTitle>
            <DialogDescription>
              This sends to the client&apos;s contact email (hidden from appliers) with a one-click login link. Edit the subject or first line if needed; the rest of the email is fixed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="text-sm text-gray-300">Subject</div>
              <Input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="bg-black border-white/10"
              />
            </div>
            <div className="space-y-1">
              <div className="text-sm text-gray-300">Opening line</div>
              <Textarea
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
                className="min-h-[100px] bg-black border-white/10"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSendEmailModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!selectedApp) return;
                  sendPrepDocEmailMutation.mutate({
                    clientId: selectedApp.client_id,
                    applicationId: selectedApp.id,
                    subject: emailSubject,
                    message: emailMessage,
                  });
                }}
                disabled={sendPrepDocEmailMutation.isPending || !selectedApp}
              >
                {sendPrepDocEmailMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                Send
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
