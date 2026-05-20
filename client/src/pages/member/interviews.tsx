import { useState } from "react";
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
  FileText,
  Sparkles,
  Clock,
} from "lucide-react";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { Redirect } from "wouter";
import { apiFetch } from "@/lib/api";
import type { Application } from "@shared/schema";
import { format } from "date-fns";
import { toast } from "sonner";

function canViewPrepDoc(app: Application): boolean {
  return Boolean(app.prep_doc);
}

export default function MemberInterviewsPage() {
  const { hubUnlocked } = useOnboarding();
  const { currentUser } = useUser();

  if (!hubUnlocked) {
    return <Redirect to="/" />;
  }
  const queryClient = useQueryClient();
  const [generateFor, setGenerateFor] = useState<Application | null>(null);
  const [jdText, setJdText] = useState("");
  const [viewApp, setViewApp] = useState<Application | null>(null);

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

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Interviews
        </h1>
        <p className="text-muted-foreground mt-1">
          Mark applications as interviews from the Applications page, then
          generate prep documents here.
        </p>
      </div>

      {interviewApps.length === 0 ? (
        <Card className="bg-[#111] border-white/10">
          <CardContent className="py-16 text-center text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No interviews yet. Update an application status to Interview.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {interviewApps.map((app: Application) => (
            <Card key={app.id} className="bg-[#111] border-white/10">
              <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-4">
                  <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <Briefcase className="w-6 h-6 text-blue-500" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {app.company_name}
                    </h3>
                    <p className="text-muted-foreground text-sm">{app.job_title}</p>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Applied{" "}
                      {app.applied_date
                        ? format(new Date(app.applied_date), "MMM d, yyyy")
                        : "—"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canViewPrepDoc(app) ? (
                    <Badge className="bg-green-500/20 text-green-400">Prep ready</Badge>
                  ) : (
                    <Badge className="bg-yellow-500/20 text-yellow-400">No prep yet</Badge>
                  )}
                  {canViewPrepDoc(app) ? (
                    <Button variant="outline" size="sm" onClick={() => setViewApp(app)}>
                      <FileText className="w-4 h-4 mr-2" />
                      View prep
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="bg-red-600 hover:bg-red-700"
                      onClick={() => {
                        setGenerateFor(app);
                        setJdText(app.job_description || "");
                      }}
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      Generate prep
                    </Button>
                  )}
                  {app.job_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => window.open(app.job_url, "_blank")}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!generateFor} onOpenChange={() => setGenerateFor(null)}>
        <DialogContent className="bg-[#111] border-white/10 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">Generate prep doc</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label className="text-white/80">Job description</Label>
            <Textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              rows={8}
              className="bg-white/5 border-white/10 text-white"
              placeholder="Paste the job description..."
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setGenerateFor(null)}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              disabled={!jdText.trim() || generateMutation.isPending}
              onClick={() =>
                generateFor &&
                generateMutation.mutate({
                  appId: generateFor.id,
                  jd: jdText.trim(),
                })
              }
            >
              {generateMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Generate"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewApp} onOpenChange={() => setViewApp(null)}>
        <DialogContent className="bg-[#111] border-white/10 max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">
              {viewApp?.company_name} — Prep doc
            </DialogTitle>
          </DialogHeader>
          <pre className="text-sm text-gray-300 whitespace-pre-wrap font-sans">
            {viewApp?.prep_doc}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
