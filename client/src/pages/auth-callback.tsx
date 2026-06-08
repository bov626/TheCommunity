import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import LoadingScreen from "@/components/loading";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/lib/supabase";

function hasAuthParamsInUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  if (params.get("code")) return true;

  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return false;

  const hashParams = new URLSearchParams(hash);
  return (
    hashParams.has("access_token") ||
    hashParams.has("error") ||
    hashParams.has("error_description")
  );
}

async function waitForAuthSession(timeoutMs = 12_000): Promise<void> {
  if (!supabase) throw new Error("Sign-in is not configured. Contact support.");

  const existing = await supabase.auth.getSession();
  if (existing.data.session) return;

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      subscription.unsubscribe();
      reject(new Error("Sign-in timed out. Request a new magic link."));
    }, timeoutMs);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        window.clearTimeout(timeout);
        subscription.unsubscribe();
        resolve();
      }
    });

    void supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        window.clearTimeout(timeout);
        subscription.unsubscribe();
        reject(error);
        return;
      }
      if (session) {
        window.clearTimeout(timeout);
        subscription.unsubscribe();
        resolve();
      }
    });
  });
}

export default function AuthCallbackPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function completeSignIn() {
      if (!supabase) {
        if (!cancelled) {
          setError("Sign-in is not configured. Contact support.");
        }
        return;
      }

      if (!hasAuthParamsInUrl()) {
        if (!cancelled) {
          setError("Missing sign-in link data. Request a new magic link.");
        }
        return;
      }

      try {
        // detectSessionInUrl on the Supabase client completes the exchange.
        // Do not call exchangeCodeForSession here — that double-exchange causes
        // "PKCE code verifier not found" when the email opens a new tab.
        await waitForAuthSession();

        await queryClient.invalidateQueries({
          queryKey: ["supabase-auth-user"],
        });

        if (!cancelled) {
          window.location.replace("/");
        }
      } catch (e) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && !cancelled) {
          window.location.replace("/");
          return;
        }

        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Could not complete sign-in.",
          );
        }
      }
    }

    void completeSignIn();
    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center px-4">
        <Card className="w-full max-w-md bg-[#0a0a0a] border-white/10">
          <CardHeader className="text-center">
            <CardTitle className="text-white">Sign-in failed</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full bg-primary"
              onClick={() => {
                window.location.href = "/login";
              }}
            >
              Back to login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <LoadingScreen />;
}
