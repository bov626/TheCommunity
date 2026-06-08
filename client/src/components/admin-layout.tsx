import { Link } from "wouter";
import { LogOut, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/userContext";
import jumpseatLogoUrl from "/jumpseat-logo.png";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { logout, currentUser } = useUser();

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-white/10 bg-[#050505]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src={jumpseatLogoUrl}
              alt="Jumpseat"
              className="h-7 w-auto object-contain opacity-90"
            />
            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-2 text-sm font-medium">
              <Users className="h-4 w-4 text-primary" />
              Community Admin
            </div>
          </div>
          <div className="flex items-center gap-3">
            {currentUser?.role === "Member" && (
              <Link href="/">
                <Button variant="outline" className="border-white/10 text-white">
                  Back to Hub
                </Button>
              </Link>
            )}
            <Button
              variant="ghost"
              className="text-muted-foreground hover:text-white"
              onClick={logout}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
