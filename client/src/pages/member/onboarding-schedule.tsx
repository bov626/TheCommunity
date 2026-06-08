import { useEffect, useMemo, useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, Loader2, CheckCircle2 } from "lucide-react";
import { useOnboarding } from "@/lib/onboardingContext";
import { toast } from "sonner";

const RESUME_CALL_BOOKING_URL =
  import.meta.env.VITE_RESUME_CALL_URL ||
  "https://calendly.com/wyedoyoudothis/resume-rewrite";

const CALENDLY_ORIGIN = "https://calendly.com";

function buildCalendlyEmbedUrl() {
  const url = new URL(RESUME_CALL_BOOKING_URL.replace(/\/$/, ""));
  url.searchParams.set("embed", "true");
  url.searchParams.set("embed_domain", window.location.hostname || "localhost");
  return url.toString();
}

export default function OnboardingSchedulePage() {
  const { state, confirmCallBooked } = useOnboarding();
  const [, setLocation] = useLocation();
  const [saving, setSaving] = useState(false);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const [calendlyInteractive, setCalendlyInteractive] = useState(false);

  const calendlyEmbedUrl = useMemo(() => buildCalendlyEmbedUrl(), []);

  useEffect(() => {
    const preconnect = document.createElement("link");
    preconnect.rel = "preconnect";
    preconnect.href = CALENDLY_ORIGIN;
    document.head.append(preconnect);
    const dnsPrefetch = document.createElement("link");
    dnsPrefetch.rel = "dns-prefetch";
    dnsPrefetch.href = CALENDLY_ORIGIN;
    document.head.append(dnsPrefetch);
    return () => {
      preconnect.remove();
      dnsPrefetch.remove();
    };
  }, []);

  /** Calendly postMessage when embed_domain is set (not guaranteed on bare iframe). */
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== CALENDLY_ORIGIN) return;
      const name = (event.data as { event?: string })?.event;
      if (
        name === "calendly.event_type_viewed" ||
        name === "calendly.profile_page_viewed"
      ) {
        setCalendlyInteractive(true);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  /** If postMessage never fires, still unlock shortly after iframe load. */
  useEffect(() => {
    if (!embedLoaded || calendlyInteractive) return;
    const fallback = window.setTimeout(() => setCalendlyInteractive(true), 4000);
    return () => window.clearTimeout(fallback);
  }, [embedLoaded, calendlyInteractive]);

  const canConfirmBooking = embedLoaded && calendlyInteractive;

  if (state.call_booked || state.tour_completed) {
    return <Redirect to="/" />;
  }

  if (!state.questionnaire_completed) {
    return (
      <div className="max-w-lg mx-auto w-full min-h-[calc(100dvh-11rem)] flex flex-col justify-center space-y-4 text-center">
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
    toast.success("Call Booked. It's tour time");
    setLocation("/");
  };

  return (
    <div className="max-w-lg mx-auto w-full min-h-[calc(100dvh-11rem)] flex flex-col space-y-6">
      <div className="text-center">
        <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
          Book your call
        </h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          If no times are available that work for you, send me a message in Skool
        </p>
      </div>

      <Card className="bg-[#111] border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-center gap-2 text-white text-lg">
            <Calendar className="w-5 h-5 text-primary shrink-0" />
            Resume rewrite consultation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative rounded-lg border border-white/10 overflow-hidden bg-white/5">
            {!embedLoaded && (
              <div
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#111]/90"
                aria-hidden
              >
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading calendar…</p>
              </div>
            )}
            <iframe
              src={calendlyEmbedUrl}
              title="Schedule resume rewrite call"
              className="w-full border-0 bg-white"
              style={{ minHeight: "620px" }}
              onLoad={() => setEmbedLoaded(true)}
            />
          </div>
          <Button
            className="w-full bg-red-600 hover:bg-red-700"
            onClick={handleConfirmed}
            disabled={saving || state.call_booked || !canConfirmBooking}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : state.call_booked ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Call booked
              </>
            ) : !canConfirmBooking ? (
              "Loading scheduler…"
            ) : (
              "I've booked my call"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
