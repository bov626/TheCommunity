import { useQuery } from "@tanstack/react-query";
import { Link, useRoute } from "wouter";
import { format } from "date-fns";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Calendar,
  Download,
  Gamepad2,
  Linkedin,
  Loader2,
  Trophy,
  User,
  Wrench,
} from "lucide-react";
import {
  fetchAdminMemberDetail,
  type AdminMemberDetail,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MemberProgressBubbles } from "@/components/admin/member-progress-bubbles";
import {
  ONBOARDING_ANSWER_DISPLAY_ORDER,
  ONBOARDING_ANSWER_HIDDEN_KEYS,
  ONBOARDING_ANSWER_LABELS,
  formatOnboardingAnswerValue,
  hasOnboardingAnswers,
} from "@shared/onboardingForm";
import { cn } from "@/lib/utils";

function memberFullName(member: AdminMemberDetail): string {
  return `${member.first_name} ${member.last_name}`.trim();
}

function getTierIcon(tier: string | null | undefined) {
  if (!tier) return <Bot className="h-5 w-5 text-zinc-400" />;
  if (tier.includes("Perfectionist"))
    return <Trophy className="h-5 w-5 text-yellow-400" />;
  if (tier.includes("Main Character"))
    return <Trophy className="h-5 w-5 text-purple-400" />;
  if (tier.includes("Gamer"))
    return <Gamepad2 className="h-5 w-5 text-emerald-400" />;
  if (tier.includes("Operator"))
    return <Wrench className="h-5 w-5 text-blue-400" />;
  return <Bot className="h-5 w-5 text-zinc-400" />;
}

function getTierColor(tier: string | null | undefined) {
  if (!tier) return "from-zinc-400 to-zinc-600";
  if (tier.includes("Perfectionist"))
    return "from-yellow-400 via-amber-500 to-yellow-400";
  if (tier.includes("Main Character")) return "from-purple-400 to-purple-600";
  if (tier.includes("Gamer")) return "from-emerald-400 to-emerald-600";
  if (tier.includes("Operator")) return "from-blue-400 to-blue-600";
  return "from-zinc-400 to-zinc-600";
}

function openDocument(access: {
  available: boolean;
  downloadUrl: string | null;
  legacyOnly?: boolean;
}) {
  if (access.legacyOnly) {
    window.alert(
      "This file was stored on legacy infrastructure. Ask the member to re-upload.",
    );
    return;
  }
  if (access.available && access.downloadUrl) {
    window.open(access.downloadUrl, "_blank", "noopener,noreferrer");
  }
}

export default function AdminMemberDetailPage() {
  const [, params] = useRoute("/admin/members/:id");
  const memberId = params?.id ?? "";

  const { data: member, isLoading, error } = useQuery({
    queryKey: ["admin-member", memberId],
    queryFn: () => fetchAdminMemberDetail(memberId),
    enabled: Boolean(memberId),
  });

  if (!memberId) {
    return null;
  }

  const answers = member?.onboarding?.answers ?? {};
  const hasAnswers = hasOnboardingAnswers(member?.onboarding);
  const displayedAnswerKeys = [
    ...ONBOARDING_ANSWER_DISPLAY_ORDER.filter((key) => key in answers),
    ...Object.keys(answers).filter(
      (key) =>
        !ONBOARDING_ANSWER_DISPLAY_ORDER.includes(
          key as (typeof ONBOARDING_ANSWER_DISPLAY_ORDER)[number],
        ) &&
        !ONBOARDING_ANSWER_HIDDEN_KEYS.has(key),
    ),
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/members">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-white"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            All members
          </Button>
        </Link>
      </div>

      {isLoading && (
        <div className="rounded-lg border border-white/5 bg-[#111] p-12 text-center text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" />
          Loading member...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-12 text-center text-red-400">
          <AlertCircle className="mx-auto mb-2 h-6 w-6" />
          <p className="font-medium">Failed to load member</p>
          <p className="mt-2 text-sm text-red-300/90">
            {error instanceof Error ? error.message : "Please try again."}
          </p>
        </div>
      )}

      {member && (
        <>
          <Card className="border-white/10 bg-[#111]">
            <CardContent className="flex flex-col gap-6 p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-muted-foreground">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold">{memberFullName(member)}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {member.email}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                      <span className="capitalize">{member.status}</span>
                      <span className="text-white/20">•</span>
                      <span>
                        Created{" "}
                        {member.created_at
                          ? format(new Date(member.created_at), "MMM d, yyyy")
                          : "N/A"}
                      </span>
                      {member.questionnaire_completed && hasAnswers && (
                        <>
                          <span className="text-white/20">•</span>
                          <span className="text-emerald-400">
                            Questionnaire complete
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3">
                  <MemberProgressBubbles progress={member.progress} />
                  {member.application_stats && (
                    <div className="space-y-1 text-right text-sm">
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-white">
                          {member.application_stats.totalApplications}
                        </span>{" "}
                        application
                        {member.application_stats.totalApplications === 1
                          ? ""
                          : "s"}
                      </p>
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-white">
                          {member.application_stats.avgTimePerApp}
                        </span>{" "}
                        avg per app
                      </p>
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-white">
                          {member.application_stats.interviewCount}
                        </span>{" "}
                        interview
                        {member.application_stats.interviewCount === 1
                          ? ""
                          : "s"}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "gap-1.5 text-xs",
                    member.documents.resume.available
                      ? "border-emerald-600 text-emerald-400 hover:bg-emerald-950"
                      : "opacity-40",
                  )}
                  disabled={!member.documents.resume.available}
                  onClick={() => openDocument(member.documents.resume)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Resume
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "gap-1.5 text-xs",
                    member.documents.coverLetter.available
                      ? "border-blue-600 text-blue-400 hover:bg-blue-950"
                      : "opacity-40",
                  )}
                  disabled={!member.documents.coverLetter.available}
                  onClick={() => openDocument(member.documents.coverLetter)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Cover Letter
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "gap-1.5 text-xs",
                    member.documents.linkedIn.available
                      ? "border-sky-600 text-sky-400 hover:bg-sky-950"
                      : "opacity-40",
                  )}
                  disabled={!member.documents.linkedIn.available}
                  onClick={() => {
                    if (member.documents.linkedIn.url) {
                      window.open(
                        member.documents.linkedIn.url,
                        "_blank",
                        "noopener,noreferrer",
                      );
                    }
                  }}
                >
                  <Linkedin className="h-3.5 w-3.5" />
                  LinkedIn
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-[#111]">
            <CardContent className="p-6">
              <div className="mb-6 flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Onboarding questionnaire</h2>
                  <p className="text-sm text-muted-foreground">
                    Answers saved when the member submits the community portal
                    form.
                  </p>
                </div>
                {member.onboarding && (
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      {getTierIcon(member.onboarding.tier)}
                      <span
                        className={cn(
                          "font-bold text-transparent bg-clip-text bg-gradient-to-r",
                          getTierColor(member.onboarding.tier),
                        )}
                      >
                        {member.onboarding.tier ?? "Not scored"}
                      </span>
                    </div>
                    <span className="font-semibold text-amber-400">
                      {member.onboarding.totalPoints.toLocaleString()} pts
                    </span>
                    {member.onboarding.submittedAt && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          {format(
                            new Date(member.onboarding.submittedAt),
                            "MMM d, yyyy",
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!member.questionnaire_completed && !hasAnswers && (
                <div className="rounded-lg border border-dashed border-white/10 bg-black/20 p-8 text-center text-muted-foreground">
                  <p className="font-medium">No questionnaire submitted yet</p>
                  <p className="mt-2 text-sm">
                    Answers will appear here after the member completes the
                    onboarding form.
                  </p>
                </div>
              )}

              {member.questionnaire_completed && !hasAnswers && (
                <div className="rounded-lg border border-dashed border-amber-500/20 bg-amber-500/5 p-8 text-center text-muted-foreground">
                  <p className="font-medium text-amber-200/90">
                    Questionnaire flag is set, but no answers on file
                  </p>
                  <p className="mt-2 text-sm">
                    This account is marked complete in the database, but there
                    are no saved form answers. Common for seeded test accounts
                    or members created before the questionnaire was wired up.
                  </p>
                </div>
              )}

              {hasAnswers && displayedAnswerKeys.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2">
                  {displayedAnswerKeys.map((key) => {
                    const value = formatOnboardingAnswerValue(answers[key]);
                    if (!value) return null;
                    const label = ONBOARDING_ANSWER_LABELS[key] ?? key;
                    return (
                      <div key={key} className="space-y-1">
                        <span className="text-xs font-medium uppercase tracking-wide text-primary">
                          {label}
                        </span>
                        <p className="whitespace-pre-wrap text-sm text-foreground/80">
                          {value}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
