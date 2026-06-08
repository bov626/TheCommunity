import { useEffect, useState } from "react";
import {
  LOGIN_NOTICE_NO_MEMBER_KEY,
} from "@/lib/authSession";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { JobLabWordmark } from "@/components/job-lab-wordmark";
import { supabase } from "@/lib/supabase";
import { getAuthCallbackUrl } from "@/lib/authRedirect";
import { useQueryClient } from "@tanstack/react-query";
import LoadingScreen from "@/components/loading";
import { LoginSignInCard } from "@/components/login-sign-in-card";
import {
  SESSION_LOADING_MIN_MS,
  useMinimumLoading,
} from "@/hooks/use-minimum-loading";

type LoginStep = "magic" | "password";

const loginInputClass =
  "login-input h-11 focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:ring-offset-transparent";

const loginPrimaryBtnClass =
  "login-btn-primary w-full font-semibold text-white h-11 gap-2 border-0 transition-all duration-200";

const loginSecondaryBtnClass =
  "login-btn-secondary w-full h-11 border-white/10 text-white/85 hover:text-white";

export default function LoginPage() {
  const [step, setStep] = useState<LoginStep>("magic");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);
  const [error, setError] = useState("");
  const [magicSent, setMagicSent] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    try {
      const notice = sessionStorage.getItem(LOGIN_NOTICE_NO_MEMBER_KEY);
      if (notice) {
        sessionStorage.removeItem(LOGIN_NOTICE_NO_MEMBER_KEY);
        setError(notice);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleMagicLink = async () => {
    setError("");
    setMagicSent(false);

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email.");
      return;
    }

    if (!supabase) {
      setError("Sign-in is not configured. Contact support.");
      return;
    }

    setMagicLoading(true);

    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          emailRedirectTo: getAuthCallbackUrl(),
          shouldCreateUser: false,
        },
      });

      if (otpError) {
        throw new Error(otpError.message);
      }

      setMagicSent(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send magic link. Please try again.",
      );
    } finally {
      setMagicLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setForgotSent(false);

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email first.");
      return;
    }

    if (!supabase) {
      setError("Sign-in is not configured. Contact support.");
      return;
    }

    setForgotLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmed,
        { redirectTo: window.location.origin },
      );
      if (resetError) throw resetError;
      setForgotSent(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send reset email. Please try again.",
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!password) {
      setError("Enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      if (!supabase) {
        throw new Error("Sign-in is not configured. Contact support.");
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword(
        {
          email: email.trim(),
          password,
        },
      );

      if (authError) {
        const msg = authError.message || "Invalid email or password";
        if (msg.includes("Invalid path specified in request URL")) {
          throw new Error(
            "Sign-in is misconfigured: check VITE_SUPABASE_URL in .env is https://YOUR_PROJECT.supabase.co (no /rest/v1 suffix). Restart the dev server after fixing.",
          );
        }
        throw new Error(msg);
      }

      if (!data.session) {
        throw new Error("Login failed - no session created");
      }

      await queryClient.invalidateQueries({ queryKey: ["supabase-auth-user"] });
      setLoginSuccess(true);
      setIsLoading(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again.",
      );
      setIsLoading(false);
      setLoginSuccess(false);
    }
  };

  const showPostLoginLoading = useMinimumLoading(loginSuccess);

  if (showPostLoginLoading) {
    return <LoadingScreen durationMs={SESSION_LOADING_MIN_MS} />;
  }

  return (
    <div className="login-page-bg min-h-screen w-full flex items-center justify-center relative overflow-hidden">
      <div
        className="login-orb pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-red-600/16 blur-[90px]"
        aria-hidden
      />
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.07] pointer-events-none" />

      <LoginSignInCard>
        <Card className="login-card-surface w-full border-0 shadow-none backdrop-blur-xl">
        <div className="login-card-glow-stack" aria-hidden>
          <div className="login-card-cursor-fill" />
        </div>
        <div className="login-card-content">
        <CardHeader className="space-y-3 text-center pb-6 pt-8">
          <div className="flex justify-center px-2">
            <JobLabWordmark className="h-[3.25rem] w-full max-w-[280px] [-webkit-mask-image:linear-gradient(to_bottom,rgba(0,0,0,1),rgba(0,0,0,0.75))] [mask-image:linear-gradient(to_bottom,rgba(0,0,0,1),rgba(0,0,0,0.75))]" />
          </div>
          <div className="space-y-1">
            <CardTitle className="text-2xl font-bold tracking-tight bg-gradient-to-b from-white to-white/75 bg-clip-text text-transparent">
              Welcome back
            </CardTitle>
            <CardDescription className="px-2 leading-snug text-white/50">
              Enter your credentials to access the portal
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-0 pb-8">
          {step === "magic" ? (
            <div className="space-y-4 pb-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white/80">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  className={loginInputClass}
                  data-testid="input-email"
                />
              </div>

              <Button
                type="button"
                className={loginPrimaryBtnClass}
                disabled={magicLoading}
                onClick={() => void handleMagicLink()}
                data-testid="button-magic-login"
              >
                {magicLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending link...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" />
                    Email me a magic link
                  </>
                )}
              </Button>

              {magicSent && (
                <div
                  className="text-emerald-400 text-sm text-center rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2"
                  data-testid="text-magic-sent"
                >
                  Check your inbox for a magic link. It expires in about an hour.
                </div>
              )}

              {error && (
                <div
                  className="text-red-500 text-sm text-center"
                  data-testid="text-error"
                >
                  {error}
                </div>
              )}

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-white/10" />
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className={`${loginSecondaryBtnClass} bg-gradient-to-b from-white/[0.07] to-white/[0.02] hover:from-white/[0.1] hover:to-white/[0.04] shadow-[0_1px_0_0_rgba(255,255,255,0.06)_inset]`}
                onClick={() => {
                  setError("");
                  setMagicSent(false);
                  setStep("password");
                }}
                data-testid="button-open-password-login"
              >
                Sign in with password
              </Button>
            </div>
          ) : (
            <div className="relative pb-10">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email-password" className="text-white/80">
                  Email
                </Label>
                <Input
                  id="email-password"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  className={loginInputClass}
                  data-testid="input-email-password"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-white/80">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className={loginInputClass}
                  data-testid="input-password"
                />
              </div>

              {error && (
                <div
                  className="text-red-500 text-sm text-center"
                  data-testid="text-error"
                >
                  {error}
                </div>
              )}

              <Button
                className={loginPrimaryBtnClass}
                type="submit"
                disabled={isLoading || forgotLoading}
                data-testid="button-login"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>

              <div className="border-t border-white/10 pt-4">
                <p className="text-center">
                  <button
                    type="button"
                    className="text-sm text-muted-foreground underline underline-offset-2 hover:text-white/80 disabled:opacity-50"
                    disabled={isLoading || forgotLoading}
                    onClick={() => void handleForgotPassword()}
                    data-testid="button-forgot-password"
                  >
                    {forgotLoading ? "Sending…" : "Forgot password?"}
                  </button>
                </p>
                {forgotSent && (
                  <p className="text-emerald-400/90 text-xs text-center mt-2">
                    Check your email for a password reset link.
                  </p>
                )}
              </div>
            </form>

            <button
              type="button"
              onClick={() => {
                setError("");
                setForgotSent(false);
                setStep("magic");
              }}
              className="absolute bottom-0 left-0 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            </div>
          )}
        </CardContent>
        </div>
        </Card>
      </LoginSignInCard>
    </div>
  );
}
