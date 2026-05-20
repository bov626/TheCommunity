import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Trainee, Client, TestSubmission } from "@shared/schema";
import {
  fetchTrainees,
  createTrainee,
  confirmTrainee,
  rejectTrainee,
  removeTrainee,
  fetchTraineeTrialStats,
  fetchClients,
  fetchTestSubmissions,
  onboardTestPasser,
  sendOnboardEmail,
  sendTraineeEmail,
  apiFetch,
  type TrialDayStat,
} from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Plus,
  GraduationCap,
  Eye,
  EyeOff,
  Copy,
  Check,
  Loader2,
  BookOpen,
  Clock,
  UserCheck,
  AlertCircle,
  XCircle,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  X,
  CheckCircle2,
  Mail,
  Archive,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

function TraineeStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    training: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    trial: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    confirmed: "bg-green-500/10 text-green-400 border-green-500/20",
    removed: "bg-red-500/10 text-red-400 border-red-500/20",
  };
  return (
    <Badge
      variant="outline"
      className={`h-5 text-[10px] px-1.5 ${styles[status] || styles.training}`}
    >
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}

function TrialTiles({ traineeId }: { traineeId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["trainee-trial-stats", traineeId],
    queryFn: () => fetchTraineeTrialStats(traineeId),
  });

  if (isLoading) {
    return (
      <div className="flex gap-1.5 mt-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="w-12 h-14 rounded bg-white/5 animate-pulse"
          />
        ))}
      </div>
    );
  }

  const days = data?.days || [];
  const today = new Date().toISOString().slice(0, 10);

  const formatDayLabel = (day: { day: number; date?: string }) => {
    if (day.day === 1 && day.date) {
      const d = new Date(day.date + "T12:00:00");
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    return `Day ${day.day}`;
  };

  return (
    <div className="flex gap-1.5 mt-2">
      {days.map((day) => {
        const isFuture = day.date && day.date > today;
        const bg =
          isFuture && day.count === 0
            ? "bg-white/5 border-white/10 text-muted-foreground"
            : day.count === 0
              ? "bg-red-500/10 border-red-500/20 text-red-400"
              : day.count < 10
                ? "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
                : "bg-green-500/10 border-green-500/20 text-green-400";
        return (
          <div
            key={day.day}
            className={cn(
              "w-12 h-14 rounded border flex flex-col items-center justify-center",
              bg,
            )}
          >
            <span className="text-[10px] opacity-70">{formatDayLabel(day)}</span>
            <span className="text-sm font-bold">{day.count}</span>
          </div>
        );
      })}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 80
      ? "text-green-400"
      : score >= 60
        ? "text-yellow-400"
        : "text-red-400";
  return <span className={cn("font-semibold", color)}>{score}</span>;
}

function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function TestPasserDetail({
  submission,
  onClose,
  onOnboard,
  isOnboarding,
  clients,
}: {
  submission: TestSubmission;
  onClose: () => void;
  onOnboard: (assignedClientId?: string) => void;
  isOnboarding: boolean;
  clients: Client[];
}) {
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const screeningAnswers = submission.screening_answers as Record<string, unknown>;
  const reviewDetails = submission.review_details as Record<string, unknown>;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-[520px] sm:max-w-[520px] bg-[#0a0a0a] border-white/10 overflow-y-auto p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b border-white/10 shrink-0">
          <SheetTitle className="text-xl text-white">
            {submission.candidate_name}
          </SheetTitle>
          <p className="text-sm text-muted-foreground">
            {submission.candidate_email} &middot;{" "}
            {new Date(submission.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            {" "}&middot; {formatSeconds(submission.elapsed_seconds)} total
          </p>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Score grid */}
          <div className="grid grid-cols-4 gap-3">
            <div className="bg-[#111] border border-white/[0.08] rounded-lg p-3 text-center">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Overall</div>
              <div className="text-xl font-bold"><ScoreBadge score={submission.overall_score} /></div>
            </div>
            <div className="bg-[#111] border border-white/[0.08] rounded-lg p-3 text-center">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Typing</div>
              <div className="text-xl font-bold text-white">
                {submission.typing_wpm}
                <span className="text-xs text-muted-foreground font-normal ml-1">WPM</span>
              </div>
              <div className="text-[10px] text-muted-foreground">{submission.typing_accuracy}% acc</div>
            </div>
            <div className="bg-[#111] border border-white/[0.08] rounded-lg p-3 text-center">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Review</div>
              <div className="text-xl font-bold text-white">{submission.review_score}</div>
            </div>
            <div className="bg-[#111] border border-white/[0.08] rounded-lg p-3 text-center">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">App Score</div>
              <div className="text-xl font-bold text-white">
                {submission.app_correct_count}
                <span className="text-sm text-muted-foreground font-normal">/{submission.app_total_scored}</span>
              </div>
            </div>
          </div>

          {/* Screening Answers (multiple choice + open-ended) */}
          {screeningAnswers && Object.keys(screeningAnswers).length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 pb-2 border-b border-white/[0.06]">
                Screening Answers
              </h3>
              <div className="space-y-4">
                {Object.entries(screeningAnswers).map(([question, answer]) => (
                  <div key={question}>
                    <div className="text-[13px] font-medium text-zinc-400 mb-1.5">
                      {question}
                    </div>
                    <div className="text-sm text-zinc-200 leading-relaxed bg-[#111] border border-white/[0.06] rounded-lg px-3 py-2.5">
                      {typeof answer === "string"
                        ? answer
                        : JSON.stringify(answer)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Review Details */}
          {reviewDetails && Object.keys(reviewDetails).length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 pb-2 border-b border-white/[0.06]">
                Review Details
              </h3>
              <div className="space-y-2">
                {Object.entries(reviewDetails).map(([key, value]) => {
                  // Try to detect correct/incorrect from the value
                  const val = typeof value === "object" && value !== null ? value as Record<string, unknown> : null;
                  const isCorrect = val?.correct === true || val?.passed === true;
                  const isWrong = val?.correct === false || val?.passed === false;

                  return (
                    <div
                      key={key}
                      className="flex items-start gap-2.5 py-2 border-b border-white/[0.04] last:border-b-0"
                    >
                      {(isCorrect || isWrong) && (
                        <div
                          className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold",
                            isCorrect
                              ? "bg-green-500/15 text-green-400"
                              : "bg-red-500/15 text-red-400",
                          )}
                        >
                          {isCorrect ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-zinc-300">{key}</div>
                        {val && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {val.answer !== undefined
                              ? String(val.answer)
                              : typeof value === "string"
                                ? value
                                : JSON.stringify(value)}
                          </div>
                        )}
                        {typeof value === "string" && (
                          <div className="text-xs text-muted-foreground mt-0.5">{value}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer */}
        <div className="p-4 border-t border-white/10 shrink-0 bg-[#0a0a0a] space-y-3">
          {submission.invited_at ? (
            <div className="flex items-center justify-center gap-2 py-2 text-green-400">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-sm font-medium">Already Invited</span>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Assign to Client (optional)</Label>
                <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                  <SelectTrigger className="bg-white/5 border-white/10 h-9 text-sm">
                    <SelectValue placeholder="No client assigned" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111] border-white/10">
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.first_name} {client.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full bg-primary hover:bg-primary/90 text-white font-semibold"
                onClick={() => onOnboard(selectedClientId || undefined)}
                disabled={isOnboarding}
              >
                {isOnboarding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Onboarding...
                  </>
                ) : (
                  `Onboard ${submission.candidate_name}`
                )}
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TestPassersTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const limit = 50;
  const [selectedSubmission, setSelectedSubmission] = useState<TestSubmission | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Onboard result dialog state
  const [onboardResult, setOnboardResult] = useState<{
    email: string;
    password: string;
    firstName: string;
  } | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [emailSending, setEmailSending] = useState(false);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: fetchClients,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["test-submissions", page, debouncedSearch],
    queryFn: () => fetchTestSubmissions(page, limit, debouncedSearch || undefined),
  });

  const onboardMutation = useMutation({
    mutationFn: ({ submissionId, assignedClientId }: { submissionId: string; assignedClientId?: string }) =>
      onboardTestPasser(submissionId, assignedClientId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["test-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      setSelectedSubmission(null);
      setEmailSent(false);
      setOnboardResult({
        email: result.trainee.email,
        password: result.generatedPassword,
        firstName: result.trainee.first_name,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to onboard test passer. They may already have an account.",
        variant: "destructive",
      });
    },
  });

  const submissions = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit);
  const showingFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, total);

  const handleCopyInvite = () => {
    if (!onboardResult) return;
    const trainingAppUrl =
      import.meta.env.VITE_TRAINING_APP_URL || "http://localhost:5173";
    const inviteText = `Welcome to Jumpseat Training!\n\nHere are your login details:\nEmail: ${onboardResult.email}\nPassword: ${onboardResult.password}\n\nLog in at: ${trainingAppUrl}`;
    navigator.clipboard.writeText(inviteText);
    toast({ title: "Invite copied to clipboard." });
  };

  const handleSendEmail = async () => {
    if (!onboardResult) return;
    setEmailSending(true);
    try {
      await sendOnboardEmail(onboardResult.email, onboardResult.password, onboardResult.firstName);
      setEmailSent(true);
      toast({ title: "Welcome email sent!" });
    } catch (err: any) {
      toast({
        title: "Failed to send email",
        description: err.message || "Gmail may not be configured on this environment.",
        variant: "destructive",
      });
    } finally {
      setEmailSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
        Loading test passers...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-12 text-center text-red-400 bg-red-500/10 rounded-lg border border-red-500/20">
        <AlertCircle className="w-6 h-6 mx-auto mb-2" />
        Failed to load test passers.
      </div>
    );
  }

  if (submissions.length === 0 && !searchTerm) {
    return (
      <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5 border-dashed">
        <ClipboardList className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p className="text-lg font-semibold mb-2">No test passers yet</p>
        <p className="text-sm">
          People who pass the applier test will appear here.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Search */}
      <div className="relative max-w-md mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or email..."
          className="pl-9 bg-[#111] border-white/10 text-white"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {submissions.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5">
          No test passers found matching "{searchTerm}"
        </div>
      ) : (
      <>
      <div className="border border-white/10 rounded-xl overflow-hidden bg-[#111]">
        <table className="w-full">
          <thead>
            <tr className="bg-[#0a0a0a] border-b border-white/10">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Name
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Overall Score
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Typing WPM
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Review Score
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                App Score
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Date
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {submissions.map((sub) => (
              <tr
                key={sub.id}
                className="border-b border-white/5 hover:bg-white/[0.03] transition-colors cursor-pointer"
                onClick={() => setSelectedSubmission(sub)}
              >
                <td className="px-4 py-3">
                  <span className="font-medium text-white">
                    {sub.candidate_name}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <ScoreBadge score={sub.overall_score} />
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {sub.typing_wpm}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {sub.review_score}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {sub.app_correct_count}/{sub.app_total_scored} correct
                </td>
                <td className="px-4 py-3 text-sm text-zinc-500">
                  {new Date(sub.created_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </td>
                <td className="px-4 py-3">
                  {sub.invited_at ? (
                    <Badge className="bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/10">
                      Invited
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Click to review
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-4">
        <span className="text-sm text-muted-foreground">
          Showing {showingFrom}–{showingTo} of {total.toLocaleString()} test
          passers
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 border-white/10 bg-[#111]"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 border-white/10 bg-[#111]"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
      </>
      )}

      {/* Detail panel */}
      {selectedSubmission && (
        <TestPasserDetail
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
          onOnboard={(assignedClientId) =>
            onboardMutation.mutate({ submissionId: selectedSubmission.id, assignedClientId })
          }
          isOnboarding={onboardMutation.isPending}
          clients={clients}
        />
      )}

      {/* Onboard Result Dialog */}
      <Dialog
        open={!!onboardResult}
        onOpenChange={(open) => !open && setOnboardResult(null)}
      >
        <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Trainee Onboarded</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                <Check className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-green-500">
                  Trainee Created from Test Passer!
                </p>
                <p className="text-xs text-green-400/80">
                  Share these credentials so they can log into the training app.
                </p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">Email</Label>
                <div className="p-3 bg-white/5 rounded-lg border border-white/10 font-mono text-sm">
                  {onboardResult?.email}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Password</Label>
                <div className="p-3 bg-white/5 rounded-lg border border-white/10 font-mono text-sm">
                  {onboardResult?.password}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <div className="flex gap-2 w-full">
              <Button
                variant="outline"
                onClick={handleCopyInvite}
                className="flex-1 border-white/10 hover:bg-white/5"
              >
                <Copy className="w-4 h-4 mr-2" /> Copy Invite
              </Button>
              <Button
                variant="outline"
                onClick={handleSendEmail}
                disabled={emailSent || emailSending}
                className="flex-1 border-white/10 hover:bg-white/5"
              >
                {emailSending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</>
                ) : emailSent ? (
                  <><Check className="w-4 h-4 mr-2" /> Email Sent</>
                ) : (
                  <><Mail className="w-4 h-4 mr-2" /> Send Email</>
                )}
              </Button>
              <Button
                onClick={() => setOnboardResult(null)}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                Done
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function AdminTraineesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Create form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [assignedClientId, setAssignedClientId] = useState<string>("");
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCreated, setIsCreated] = useState(false);
  const [createEmailSent, setCreateEmailSent] = useState(false);
  const [createEmailSending, setCreateEmailSending] = useState(false);

  // Edit trainee dialog state
  const [assignTrainee, setAssignTrainee] = useState<Trainee | null>(null);
  const [assignClientId, setAssignClientId] = useState<string>("");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");

  // Email trainee dialog state
  const [emailTrainee, setEmailTrainee] = useState<Trainee | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  const sendTraineeEmailMutation = useMutation({
    mutationFn: async () => {
      if (!emailTrainee) throw new Error("No trainee selected");
      return sendTraineeEmail(emailTrainee.id, emailSubject, emailBody);
    },
    onSuccess: () => {
      toast({ title: "Email sent to trainee." });
      setEmailTrainee(null);
      setEmailSubject("");
      setEmailBody("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send email",
        description: error?.message || "Gmail may not be configured on this environment.",
        variant: "destructive",
      });
    },
  });

  const {
    data: trainees = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["trainees"],
    queryFn: fetchTrainees,
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: fetchClients,
  });

  const createMutation = useMutation({
    mutationFn: createTrainee,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      setGeneratedPassword(data.generatedPassword);
      setIsCreated(true);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create trainee. Please try again.",
        variant: "destructive",
      });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: confirmTrainee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      toast({ title: "Trainee confirmed as permanent applier." });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to confirm trainee.",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: rejectTrainee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      toast({ title: "Trainee rejected. They will be notified by email." });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reject trainee.",
        variant: "destructive",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeTrainee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      toast({ title: "Trainee removed." });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove trainee.",
        variant: "destructive",
      });
    },
  });

  const updateTraineeMutation = useMutation({
    mutationFn: async ({ traineeId, updates }: { traineeId: string; updates: Record<string, unknown> }) => {
      const res = await apiFetch(`/api/trainees/${traineeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Failed to update trainee");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainees"] });
      setAssignTrainee(null);
      toast({ title: "Trainee updated." });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update trainee.",
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    if (!firstName || !lastName || !email) return;
    createMutation.mutate({
      first_name: firstName,
      last_name: lastName,
      email,
      assigned_client_id: assignedClientId || undefined,
    });
  };

  const handleCopyInvite = () => {
    const trainingAppUrl =
      import.meta.env.VITE_TRAINING_APP_URL || "http://localhost:5173";
    const inviteText = `Welcome to Jumpseat Training!\n\nHere are your login details:\nEmail: ${email}\nPassword: ${generatedPassword}\n\nLog in at: ${trainingAppUrl}`;
    navigator.clipboard.writeText(inviteText);
    toast({ title: "Invite copied to clipboard." });
  };

  const handleCreateSendEmail = async () => {
    setCreateEmailSending(true);
    try {
      await sendOnboardEmail(email, generatedPassword, firstName);
      setCreateEmailSent(true);
      toast({ title: "Welcome email sent!" });
    } catch (err: any) {
      toast({
        title: "Failed to send email",
        description: err.message || "Gmail may not be configured on this environment.",
        variant: "destructive",
      });
    } finally {
      setCreateEmailSending(false);
    }
  };

  const resetForm = () => {
    setIsCreateOpen(false);
    setIsCreated(false);
    setFirstName("");
    setLastName("");
    setEmail("");
    setAssignedClientId("");
    setGeneratedPassword("");
    setShowPassword(false);
    setCreateEmailSent(false);
  };

  const getClientName = (clientId?: string | null) => {
    if (!clientId) return null;
    const client = clients.find((c) => c.id === clientId);
    return client ? `${client.first_name} ${client.last_name}` : "Unknown";
  };

  const filteredTrainees = trainees.filter((t) => {
    if (t.status === "removed") return false;
    const fullName = `${t.first_name} ${t.last_name}`.toLowerCase();
    return (
      fullName.includes(searchTerm.toLowerCase()) ||
      t.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const inTraining = trainees.filter((t) => t.status === "training").length;
  const inTrial = trainees.filter((t) => t.status === "trial").length;
  const confirmed = trainees.filter((t) => t.status === "confirmed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Trainees
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage trainees going through the training pipeline.
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-primary hover:bg-primary/90 text-white font-bold"
        >
          <Plus className="w-4 h-4 mr-2" /> Add New Trainee
        </Button>
      </div>

      <Tabs defaultValue="current" className="w-full">
        <TabsList className="bg-[#111] border border-white/10">
          <TabsTrigger
            value="current"
            className="data-[state=active]:bg-black data-[state=active]:text-white"
          >
            Current Trainees
          </TabsTrigger>
          <TabsTrigger
            value="test-passers"
            className="data-[state=active]:bg-black data-[state=active]:text-white"
          >
            Test Passers
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Current Trainees (existing content) */}
        <TabsContent value="current" className="space-y-6 mt-6">
          {/* Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-[#111] border-white/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{inTraining}</p>
                  <p className="text-sm text-muted-foreground">In Training</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-[#111] border-white/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-yellow-500/10 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{inTrial}</p>
                  <p className="text-sm text-muted-foreground">In Trial</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-[#111] border-white/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center">
                  <UserCheck className="w-6 h-6 text-green-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{confirmed}</p>
                  <p className="text-sm text-muted-foreground">Confirmed</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search trainees..."
              className="pl-9 bg-[#111] border-white/10 text-white"
              value={searchTerm}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Trainee List */}
          <div className="grid gap-4">
            {isLoading && (
              <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                Loading trainees...
              </div>
            )}

            {error && (
              <div className="p-12 text-center text-red-400 bg-red-500/10 rounded-lg border border-red-500/20">
                <AlertCircle className="w-6 h-6 mx-auto mb-2" />
                Failed to load trainees.
              </div>
            )}

            {!isLoading &&
              !error &&
              filteredTrainees.map((trainee) => (
                <Card
                  key={trainee.id}
                  className="bg-[#111] border-white/10 hover:border-white/20 transition-colors cursor-pointer"
                  onClick={() => {
                    setAssignTrainee(trainee);
                    setAssignClientId(trainee.assigned_client_id || "");
                    setEditFirstName(trainee.first_name);
                    setEditLastName(trainee.last_name);
                  }}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center text-muted-foreground">
                          <GraduationCap className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-white">
                              {trainee.first_name} {trainee.last_name}
                            </h3>
                            <TraineeStatusBadge status={trainee.status} />
                          </div>
                          <div className="text-sm text-muted-foreground flex flex-col md:flex-row md:items-center gap-1 md:gap-3 mt-1">
                            <span>{trainee.email}</span>
                            {trainee.assigned_client_id && (
                              <>
                                <span className="hidden md:inline text-white/20">
                                  &bull;
                                </span>
                                <span className="text-primary">
                                  Client:{" "}
                                  {getClientName(trainee.assigned_client_id)}
                                </span>
                              </>
                            )}
                            <span className="hidden md:inline text-white/20">
                              &bull;
                            </span>
                            <span>
                              Created{" "}
                              {trainee.created_at
                                ? new Date(
                                    trainee.created_at,
                                  ).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "N/A"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {trainee.status === "trial" && (
                          <>
                            <Button
                              size="icon"
                              className="h-9 w-9 bg-green-600 hover:bg-green-700 text-white"
                              onClick={() =>
                                confirmMutation.mutate(trainee.id)
                              }
                              disabled={confirmMutation.isPending}
                              title="Confirm — remove junior status"
                            >
                              {confirmMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-5 h-5" />
                              )}
                            </Button>
                            <Button
                              size="icon"
                              className="h-9 w-9 bg-red-600 hover:bg-red-700 text-white"
                              onClick={() =>
                                rejectMutation.mutate(trainee.id)
                              }
                              disabled={rejectMutation.isPending}
                              title="Reject — deactivate account"
                            >
                              {rejectMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <XCircle className="w-5 h-5" />
                              )}
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                          onClick={() => {
                            setEmailTrainee(trainee);
                            setEmailSubject("Quick note");
                            setEmailBody("");
                          }}
                          title="Email trainee"
                        >
                          <Mail className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                          onClick={() =>
                            updateTraineeMutation.mutate({
                              traineeId: trainee.id,
                              updates: { status: "removed" },
                            })
                          }
                          disabled={updateTraineeMutation.isPending}
                          title="Archive trainee"
                        >
                          <Archive className="w-4 h-4" />
                        </Button>
                        {trainee.status === "training" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            onClick={() => removeMutation.mutate(trainee.id)}
                            disabled={removeMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Trial tiles (trial status) */}
                    {trainee.status === "trial" && (
                      <TrialTiles traineeId={trainee.id} />
                    )}
                  </CardContent>
                </Card>
              ))}

            {!isLoading &&
              !error &&
              filteredTrainees.length === 0 &&
              trainees.length > 0 && (
                <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5 border-dashed">
                  No trainees found matching "{searchTerm}"
                </div>
              )}

            {!isLoading && !error && trainees.length === 0 && (
              <div className="p-12 text-center text-muted-foreground bg-[#111] rounded-lg border border-white/5 border-dashed">
                <GraduationCap className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-semibold mb-2">No trainees yet</p>
                <p className="text-sm">
                  Click "Add New Trainee" to start onboarding someone.
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 2: Test Passers */}
        <TabsContent value="test-passers" className="mt-6">
          <TestPassersTab />
        </TabsContent>
      </Tabs>

      {/* Create Trainee Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Trainee</DialogTitle>
          </DialogHeader>

          {!isCreated ? (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="traineeFirstName">First Name</Label>
                  <Input
                    id="traineeFirstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="bg-white/5 border-white/10"
                    placeholder="e.g. Jane"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="traineeLastName">Last Name</Label>
                  <Input
                    id="traineeLastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="bg-white/5 border-white/10"
                    placeholder="e.g. Doe"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="traineeEmail">Email Address</Label>
                <Input
                  id="traineeEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-white/5 border-white/10"
                  placeholder="e.g. jane@email.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Assign to Client</Label>
                <Select
                  value={assignedClientId}
                  onValueChange={setAssignedClientId}
                >
                  <SelectTrigger className="bg-white/5 border-white/10">
                    <SelectValue placeholder="Select a client..." />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111] border-white/10">
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.first_name} {client.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  This client will be linked when the trainee becomes an
                  applier.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6 py-4">
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-green-500">Trainee Created!</p>
                  <p className="text-xs text-green-400/80">
                    Share these credentials so they can log into the training
                    app.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Email</Label>
                  <div className="p-3 bg-white/5 rounded-lg border border-white/10 font-mono text-sm">
                    {email}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Password</Label>
                  <div className="relative">
                    <div className="p-3 bg-white/5 rounded-lg border border-white/10 font-mono text-sm pr-10">
                      {showPassword ? generatedPassword : "••••••••••••"}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-white"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            {!isCreated ? (
              <Button
                onClick={handleCreate}
                className="w-full bg-primary hover:bg-primary/90"
                disabled={
                  !firstName ||
                  !lastName ||
                  !email ||
                  createMutation.isPending
                }
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />{" "}
                    Creating...
                  </>
                ) : (
                  "Create Trainee Account"
                )}
              </Button>
            ) : (
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  onClick={handleCopyInvite}
                  className="flex-1 border-white/10 hover:bg-white/5"
                >
                  <Copy className="w-4 h-4 mr-2" /> Copy Invite
                </Button>
                <Button
                  variant="outline"
                  onClick={handleCreateSendEmail}
                  disabled={createEmailSent || createEmailSending}
                  className="flex-1 border-white/10 hover:bg-white/5"
                >
                  {createEmailSending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</>
                  ) : createEmailSent ? (
                    <><Check className="w-4 h-4 mr-2" /> Email Sent</>
                  ) : (
                    <><Mail className="w-4 h-4 mr-2" /> Send Email</>
                  )}
                </Button>
                <Button
                  onClick={resetForm}
                  className="flex-1 bg-primary hover:bg-primary/90"
                >
                  Done
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Trainee Dialog */}
      <Dialog
        open={!!assignTrainee}
        onOpenChange={(open) => !open && setAssignTrainee(null)}
      >
        <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Edit Trainee</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>First Name</Label>
                <Input
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="bg-white/5 border-white/10"
                />
              </div>
              <div className="space-y-2">
                <Label>Last Name</Label>
                <Input
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="bg-white/5 border-white/10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Assigned Client</Label>
              <Select value={assignClientId} onValueChange={setAssignClientId}>
                <SelectTrigger className="bg-white/5 border-white/10">
                  <SelectValue placeholder="No client assigned" />
                </SelectTrigger>
                <SelectContent className="bg-[#111] border-white/10">
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.first_name} {client.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <div className="flex gap-2 w-full">
              {assignTrainee?.assigned_client_id && (
                <Button
                  variant="outline"
                  className="border-white/10 hover:bg-white/5 text-red-400"
                  onClick={() => {
                    if (!assignTrainee) return;
                    const updates: Record<string, unknown> = { assigned_client_id: null };
                    if (editFirstName !== assignTrainee.first_name) updates.first_name = editFirstName;
                    if (editLastName !== assignTrainee.last_name) updates.last_name = editLastName;
                    updateTraineeMutation.mutate({ traineeId: assignTrainee.id, updates });
                  }}
                  disabled={updateTraineeMutation.isPending}
                >
                  Remove Client
                </Button>
              )}
              <Button
                className="flex-1 bg-primary hover:bg-primary/90"
                onClick={() => {
                  if (!assignTrainee) return;
                  const updates: Record<string, unknown> = {};
                  if (editFirstName !== assignTrainee.first_name) updates.first_name = editFirstName;
                  if (editLastName !== assignTrainee.last_name) updates.last_name = editLastName;
                  if (assignClientId !== (assignTrainee.assigned_client_id || "")) updates.assigned_client_id = assignClientId || null;
                  if (Object.keys(updates).length === 0) {
                    setAssignTrainee(null);
                    return;
                  }
                  updateTraineeMutation.mutate({ traineeId: assignTrainee.id, updates });
                }}
                disabled={(!editFirstName || !editLastName) || updateTraineeMutation.isPending}
              >
                {updateTraineeMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Email Trainee Dialog */}
      <Dialog
        open={!!emailTrainee}
        onOpenChange={(open) => {
          if (!open) {
            setEmailTrainee(null);
            setEmailSubject("");
            setEmailBody("");
          }
        }}
      >
        <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              Email Trainee
              {emailTrainee ? ` — ${emailTrainee.first_name} ${emailTrainee.last_name}` : ""}
            </DialogTitle>
            <DialogDescription>
              This will send an email from your connected Gmail account to the trainee&apos;s email address.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>To</Label>
              <Input
                value={emailTrainee?.email || ""}
                disabled
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="bg-white/5 border-white/10"
                placeholder="Subject"
              />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="bg-white/5 border-white/10 min-h-[180px]"
                placeholder="Type your message..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEmailTrainee(null);
                setEmailSubject("");
                setEmailBody("");
              }}
              className="border-white/10 hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={() => sendTraineeEmailMutation.mutate()}
              disabled={
                !emailSubject.trim() ||
                !emailBody.trim() ||
                sendTraineeEmailMutation.isPending
              }
              className="bg-primary hover:bg-primary/90"
            >
              {sendTraineeEmailMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send Email"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
