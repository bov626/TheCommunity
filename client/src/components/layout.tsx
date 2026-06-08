import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchMemberStats } from "@/hooks/use-member-stats";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Send,
  Trophy,
  LogOut,
  FileText,
  Calendar,
  ClipboardCheck,
  Crown,
  Lock,
  Map,
  ChevronRight,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/userContext";
import { fetchMyRank } from "@/lib/api";
import { PreviewAccountSelector } from "@/components/preview-account-selector";
import { HubTourSpotlight } from "@/components/hub-tour-runner";
import { TourRouteGuard } from "@/components/tour-route-guard";
import { TourUIProvider, useTourUI } from "@/lib/tour-ui-context";
import { MemberProfileDialog } from "@/components/member-profile-dialog";
import {
  getNavActionForHref,
  isNavClickableDuringTour,
  isNavUnlockedDuringTour,
  isTourInteractionLocked,
} from "@/lib/hub-tour-utils";
import { useOnboarding } from "@/lib/onboardingContext";
import jobLabLogoUrl from "/job-lab-logo.png";
import jumpseatLogoUrl from "/jumpseat-logo.png";

const DELEGATE_APPLY_URL =
  import.meta.env.VITE_DELEGATE_APPLY_URL ||
  "https://calendly.com/wyedoyoudothis/jumpseat-application-call";

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: ClipboardCheck, label: "Job Criteria", href: "/job-criteria" },
  { icon: FileText, label: "Documents", href: "/documents" },
  { icon: Calendar, label: "Interviews", href: "/interviews" },
  { icon: Send, label: "Applications", href: "/applications" },
  { icon: Trophy, label: "Leaderboard", href: "/leaderboard" },
  { icon: Map, label: "Roadmap", href: "/roadmap" },
] as const;

function LayoutShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { currentUser, logout, isPreviewMode, previewAccountId, switchPreviewAccount } =
    useUser();
  const { hubUnlocked, tourActive, isLoading: onboardingLoading } = useOnboarding();
  const tour = useTourUI();
  const [myRank, setMyRank] = useState<number | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!currentUser?.id || !hubUnlocked) return;
    void prefetchMemberStats(queryClient, currentUser.id);
  }, [currentUser?.id, hubUnlocked, queryClient]);

  useEffect(() => {
    if (!currentUser?.id || !hubUnlocked) return;
    const loadRank = () => {
      fetchMyRank(currentUser.id)
        .then((data) => setMyRank(data.rank))
        .catch(() => {});
    };
    loadRank();
    const interval = setInterval(loadRank, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [currentUser?.id, hubUnlocked]);

  const interactionLocked = isTourInteractionLocked(tourActive, tour);
  const isOnboardingQuestionnaire =
    location === "/onboarding/questionnaire";

  const navTourId: Record<string, string> = {
    "/": "tour-nav-dashboard",
    "/job-criteria": "tour-nav-job-criteria",
    "/documents": "tour-nav-documents",
    "/interviews": "tour-nav-interviews",
    "/applications": "tour-nav-applications",
    "/leaderboard": "tour-nav-leaderboard",
    "/roadmap": "tour-nav-roadmap",
  };

  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans relative">
      <HubTourSpotlight />
      {!isOnboardingQuestionnaire && (
        <div className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[50%] bg-primary/20 blur-[150px] rounded-full opacity-40 pointer-events-none z-0" />
      )}

      <aside
        className={cn(
          "relative z-20 flex hidden w-64 flex-col shadow-xl md:flex",
          isOnboardingQuestionnaire
            ? "border-r-0 bg-black"
            : "border-r border-white/5 bg-[#050505]",
        )}
      >
        <div className="relative border-b border-white/5 px-4 pt-5 pb-8">
          <div className="flex flex-col items-center">
            <img
              src={jobLabLogoUrl}
              alt="Job lab"
              className="h-11 w-11 rounded-full object-cover"
            />
          </div>
          <div className="absolute bottom-2 right-3 flex items-center gap-1">
            <span className="text-[8px] leading-none text-muted-foreground">
              By
            </span>
            <img
              src={jumpseatLogoUrl}
              alt="Jumpseat"
              className="h-7 w-auto translate-y-[2px] object-contain opacity-90"
            />
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            const onboardingLocked =
              !onboardingLoading &&
              !hubUnlocked &&
              !tourActive &&
              item.href !== "/";
            const navClickable =
              interactionLocked &&
              tour != null &&
              isNavClickableDuringTour(item.href, tour.stepIndex);
            const tourUnlocked =
              tourActive &&
              tour != null &&
              isNavUnlockedDuringTour(item.href, tour.stepIndex);
            const tourNavLocked =
              interactionLocked && tour != null && !tourUnlocked;
            const tourNavStatic =
              interactionLocked && tour != null && tourUnlocked && !navClickable;
            const locked = onboardingLocked || tourNavLocked;
            const isDashboard = item.href === "/";

            const rowClass = cn(
              "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200",
              locked && "opacity-50 cursor-not-allowed pointer-events-none",
              tourNavStatic && "pointer-events-none cursor-default",
              !locked &&
                !tourNavStatic &&
                isActive &&
                "bg-primary/10 text-primary shadow-sm",
              !locked &&
                !tourNavStatic &&
                !isActive &&
                "text-muted-foreground hover:bg-white/5 hover:text-white",
              tourNavStatic &&
                isActive &&
                "bg-primary/10 text-primary shadow-sm",
              tourNavStatic &&
                !isActive &&
                "text-muted-foreground",
              isDashboard &&
                !hubUnlocked &&
                !tourActive &&
                isActive &&
                "bg-primary/10 text-primary",
              isDashboard &&
                !hubUnlocked &&
                !tourActive &&
                !isActive &&
                "text-white/70 hover:bg-white/5",
            );

            const inner = (
              <>
                <item.icon
                  className={cn(
                    "w-5 h-5 shrink-0",
                    locked && "text-muted-foreground",
                    !locked && isActive && "text-primary",
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {locked && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
              </>
            );

            if (locked || tourNavStatic) {
              return (
                <div key={item.href} id={navTourId[item.href]} className={rowClass}>
                  {inner}
                </div>
              );
            }

            const navAction = getNavActionForHref(item.href);
            const completesTourNav =
              tourActive &&
              tour != null &&
              tour.currentStep?.actionRequired != null &&
              navAction === tour.currentStep.actionRequired;

            return (
              <Link
                key={item.href}
                id={navTourId[item.href]}
                href={item.href}
                {...(navClickable ? { "data-hub-tour-clickable": "" } : {})}
                className={cn(rowClass, navClickable && "relative")}
                onClick={() => {
                  if (completesTourNav && navAction) {
                    tour!.completeAction(navAction);
                  }
                }}
              >
                {inner}
              </Link>
            );
          })}
          {currentUser?.isAdmin && (
            <Link
              href="/admin/members"
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200",
                location === "/admin/members"
                  ? "bg-primary/10 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-white/5 hover:text-white",
              )}
            >
              <Users className="w-5 h-5 shrink-0" />
              <span className="flex-1">Members Admin</span>
            </Link>
          )}
        </nav>

        <div className="px-4 pb-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full border-primary text-white hover:bg-primary/15 hover:text-white hover:border-primary text-xs font-semibold"
            onClick={() =>
              window.open(DELEGATE_APPLY_URL, "_blank", "noopener,noreferrer")
            }
          >
            <span>
              F<span className="align-text-top text-[0.8em] leading-none">*</span>
              CK It, do it for me.
            </span>
          </Button>
        </div>

        <div className="p-4 border-t border-white/5 bg-white/5">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex w-full items-center gap-3 mb-4 rounded-lg p-2 -mx-2 text-left transition-colors hover:bg-white/5 group"
            aria-label="Edit profile"
          >
            <Avatar className="h-9 w-9 border border-white/10 shrink-0">
              <AvatarImage src={undefined} />
              <AvatarFallback>
                {currentUser?.name?.substring(0, 2).toUpperCase() || "??"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {hubUnlocked && myRank === 1 && (
                  <Crown className="w-4 h-4 text-yellow-400 shrink-0" />
                )}
                <p className="text-sm font-medium truncate text-white">
                  {currentUser?.name}
                </p>
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {currentUser?.email}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
          <MemberProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
          <Button
            variant="outline"
            size="sm"
            onClick={logout}
            className="w-full justify-start text-muted-foreground border-white/10 bg-transparent"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      <main
        id="hub-tour-main"
        className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-black"
      >
        {isPreviewMode && (
          <div
            className={cn(
              "bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 flex flex-wrap items-center justify-center gap-3 text-sm text-amber-200",
              interactionLocked && "pointer-events-none",
            )}
          >
            <span className="text-xs text-amber-200/70">UI preview</span>
            <PreviewAccountSelector
              value={previewAccountId ?? ""}
              onChange={switchPreviewAccount}
            />
            <span className="text-xs text-amber-200/60 hidden sm:inline">
              <strong className="text-amber-100">newbite</strong> = fresh ·{" "}
              <strong className="text-amber-100">Quest done</strong> = step 2 unlocked
            </span>
          </div>
        )}
        {isOnboardingQuestionnaire && (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-zinc-900/25 via-transparent to-transparent" />
        )}
        <div
          className={cn(
            "hub-tour-main-content relative flex-1 overflow-y-auto",
            isOnboardingQuestionnaire && "bg-black",
          )}
        >
          <div
            className={
              isOnboardingQuestionnaire
                ? "flex min-h-full flex-col"
                : "container mx-auto max-w-6xl p-4 md:p-8"
            }
          >
            <TourRouteGuard>{children}</TourRouteGuard>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { tourActive, completeTour } = useOnboarding();

  return (
    <TourUIProvider
      active={tourActive}
      onComplete={() => void completeTour()}
    >
      <LayoutShell>{children}</LayoutShell>
    </TourUIProvider>
  );
}
