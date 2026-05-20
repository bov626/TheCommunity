import { useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, Loader2, ArrowLeft, ExternalLink, CheckCircle2 } from "lucide-react";
import { useOnboarding } from "@/lib/onboardingContext";
import { toast } from "sonner";

/** Replace with your Calendly (or similar) embed URL when ready. */
const RESUME_CALL_BOOKING_URL =
  import.meta.env.VITE_RESUME_CALL_URL || "https://calendly.com";

export default function OnboardingSchedulePage() {
  const { state, confirmCallBooked } = useOnboarding();
  const [saving, setSaving] = useState(false);

  if (!state.questionnaire_completed) {
    return (
      <div className="space-y-4 max-w-lg">
        <p className="text-muted-foreground">
          Complete the questionnaire first, then you can book your resume rewrite
          call.
        </p>
        <Link href="/onboarding/questionnaire">
          <Button className="bg-red-600 hover:bg-red-700">
            Go to questionnaire
          </Button>
        </Link>
      </div>
    );
  }

  const handleConfirmed = async () => {
    setSaving(true);
    await confirmCallBooked();
    setSaving(false);
    toast.success("You're all set. Explore your hub!");
    window.location.href = "/";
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
        <h1 className="text-3xl font-bold text-white">Book your resume call</h1>
        <p className="text-muted-foreground mt-1">
          Schedule a rewrite session with our team. Once booked, your full hub
          unlocks so you can explore applications, criteria, and more.
        </p>
      </div>

      <Card className="bg-[#111] border-white/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white text-lg">
            <Calendar className="w-5 h-5 text-primary" />
            Resume rewrite consultation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Pick a time that works for you. After your call is scheduled, confirm
            below to unlock the hub.
          </p>
          <Button
            className="w-full bg-white text-black hover:bg-white/90"
            onClick={() => window.open(RESUME_CALL_BOOKING_URL, "_blank")}
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Open scheduling page
          </Button>
          <div className="rounded-lg border border-white/10 bg-white/5 p-8 text-center text-muted-foreground text-sm">
            Calendly embed will go here. For now, use the button above, then
            confirm when done.
          </div>
          <Button
            className="w-full bg-red-600 hover:bg-red-700"
            onClick={handleConfirmed}
            disabled={saving || state.call_booked}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : state.call_booked ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Call booked — hub unlocked
              </>
            ) : (
              "I've booked my call"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
