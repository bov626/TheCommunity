import { useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ClipboardList, Loader2, ArrowLeft } from "lucide-react";
import { useOnboarding } from "@/lib/onboardingContext";
import { toast } from "sonner";

export default function OnboardingQuestionnairePage() {
  const { completeQuestionnaire, state } = useOnboarding();
  const [saving, setSaving] = useState(false);
  const [targetRoles, setTargetRoles] = useState("");
  const [background, setBackground] = useState("");
  const [goals, setGoals] = useState("");
  const [timeline, setTimeline] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRoles.trim() || !background.trim()) {
      toast.error("Please fill in at least your target roles and background.");
      return;
    }
    setSaving(true);
    await completeQuestionnaire();
    setSaving(false);
    toast.success("Questionnaire saved. Next, book your resume call.");
    window.location.href = "/onboarding/schedule";
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Link href="/">
        <Button variant="ghost" size="sm" className="text-muted-foreground -ml-2">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to dashboard
        </Button>
      </Link>

      <div>
        <h1 className="text-3xl font-bold text-white">Onboarding questionnaire</h1>
        <p className="text-muted-foreground mt-1">
          Help us understand your search so your resume rewrite and job criteria
          are on target. (Full CRM questionnaire will plug in here later.)
        </p>
      </div>

      <Card className="bg-[#111] border-white/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white text-lg">
            <ClipboardList className="w-5 h-5 text-primary" />
            Tell us about your search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label className="text-white">Target roles</Label>
              <Input
                value={targetRoles}
                onChange={(e) => setTargetRoles(e.target.value)}
                placeholder="e.g. Product Manager, Program Manager"
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Background & experience</Label>
              <Textarea
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                rows={4}
                placeholder="Industries, years of experience, what you've been doing..."
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">What does success look like?</Label>
              <Textarea
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                rows={3}
                placeholder="Offer timeline, salary goals, type of company..."
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Timeline</Label>
              <Input
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                placeholder="e.g. Actively applying now / starting in 2 weeks"
                className="bg-white/5 border-white/10"
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-red-600 hover:bg-red-700"
              disabled={saving || state.questionnaire_completed}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : state.questionnaire_completed ? (
                "Completed"
              ) : (
                "Save & continue"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
