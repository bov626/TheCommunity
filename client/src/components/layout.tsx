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
  Map,
  Crown,
  Medal,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/userContext";
import { fetchMyRank } from "@/lib/api";
import logoUrl from "/jumpseat-logo.png";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { currentUser, logout, isPreviewMode } = useUser();
  const [myRank, setMyRank] = useState<number | null>(null);

  useEffect(() => {
    if (!currentUser?.id) return;
    const loadRank = () => {
      fetchMyRank(currentUser.id)
        .then((data) => setMyRank(data.rank))
        .catch(() => {});
    };
    loadRank();
    const interval = setInterval(loadRank, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: "/" },
    { icon: ClipboardCheck, label: "Job Criteria", href: "/job-criteria" },
    { icon: FileText, label: "Documents", href: "/documents" },
    { icon: Calendar, label: "Interviews", href: "/interviews" },
    { icon: Send, label: "Applications", href: "/applications" },
    { icon: Trophy, label: "Leaderboard", href: "/leaderboard" },
    { icon: Map, label: "Roadmap", href: "/roadmap" },
  ];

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
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 group",
                  isActive
                    ? "bg-primary/10 text-primary shadow-sm"
                    : "text-muted-foreground hover:bg-white/5 hover:text-white",
                )}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5",
                    isActive ? "text-primary" : "text-muted-foreground group-hover:text-white",
                  )}
                />
                {item.label}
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
                {myRank === 1 && (
                  <Crown className="w-4 h-4 text-yellow-400 shrink-0" />
                )}
                {myRank === 2 && (
                  <Trophy className="w-4 h-4 text-gray-300 shrink-0" />
                )}
                {myRank === 3 && (
                  <Medal className="w-4 h-4 text-amber-600 shrink-0" />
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
            className="w-full justify-start text-muted-foreground hover:text-destructive border-white/10 bg-transparent"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-black">
        {isPreviewMode && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-sm text-amber-200">
            UI preview mode — mock data only. Add Supabase secrets when you are ready
            for a real backend.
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
