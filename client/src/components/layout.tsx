import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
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
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { fetchMyRank } from "@/lib/api";
import { toast } from "sonner";
import logoUrl from "/jumpseat-logo.png";

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: ClipboardCheck, label: "Job Criteria", href: "/job-criteria" },
  { icon: FileText, label: "Documents", href: "/documents" },
  { icon: Calendar, label: "Interviews", href: "/interviews" },
  { icon: Send, label: "Applications", href: "/applications" },
  { icon: Trophy, label: "Leaderboard", href: "/leaderboard" },
] as const;

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { currentUser, logout, isPreviewMode } = useUser();
  const { hubUnlocked } = useOnboarding();
  const [myRank, setMyRank] = useState<number | null>(null);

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

  const handleLockedNav = (e: React.MouseEvent, label: string) => {
    if (hubUnlocked) return;
    e.preventDefault();
    toast.info(`Complete onboarding first to unlock ${label}.`);
    setLocation("/");
  };

  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans relative">
      <div className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[50%] bg-primary/20 blur-[150px] rounded-full opacity-40 pointer-events-none z-0" />

      <aside className="w-64 bg-[#050505] border-r border-white/5 hidden md:flex flex-col z-20 shadow-xl">
        <div className="p-6 h-[88px] flex items-center justify-center border-b border-white/5">
          <img
            src={logoUrl}
            alt="Jumpseat"
            className="h-12 w-auto object-contain"
          />
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            const locked = !hubUnlocked && item.href !== "/";
            const isDashboard = item.href === "/";

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (locked) handleLockedNav(e, item.label);
                }}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200",
                  locked && "opacity-40 cursor-not-allowed",
                  !locked && isActive && "bg-primary/10 text-primary shadow-sm",
                  !locked &&
                    !isActive &&
                    "text-muted-foreground hover:bg-white/5 hover:text-white",
                  isDashboard &&
                    !hubUnlocked &&
                    isActive &&
                    "bg-primary/10 text-primary",
                  isDashboard &&
                    !hubUnlocked &&
                    !isActive &&
                    "text-white/70 hover:bg-white/5",
                )}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 shrink-0",
                    locked && "text-muted-foreground",
                    !locked && isActive && "text-primary",
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {locked && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5 bg-white/5">
          <div className="flex items-center gap-3 mb-4">
            <Avatar className="h-9 w-9 border border-white/10">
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
          </div>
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

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-black">
        {isPreviewMode && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-sm text-amber-200">
            UI preview mode — mock data only.
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          <div className="container max-w-6xl mx-auto p-4 md:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
