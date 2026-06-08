import { motion } from "framer-motion";
import { SESSION_LOADING_MIN_MS } from "@/hooks/use-minimum-loading";
import logoUrl from "/job-lab-logo.png";

type LoadingScreenProps = {
  /** Match useMinimumLoading / AuthGuard timing so the bar reaches 100% when loading ends. */
  durationMs?: number;
  message?: string;
};

export default function LoadingScreen({
  durationMs = SESSION_LOADING_MIN_MS,
  message = "Preparing your session...",
}: LoadingScreenProps) {
  return (
    <div className="login-page-bg fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden">
      <div
        className="login-orb pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-red-600/16 blur-[90px]"
        aria-hidden
      />
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.07] pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="mb-8"
        >
          <img
            src={logoUrl}
            alt="Job Lab"
            className="h-16 w-16 rounded-full object-cover"
          />
        </motion.div>

        <div className="w-full space-y-4">
          <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="loading-progress-indicator h-full w-full bg-primary shadow-[0_0_10px_2px_rgba(220,38,38,0.5)]"
              style={{ animationDuration: `${durationMs}ms` }}
            />
          </div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-center text-xs text-muted-foreground tracking-wide"
          >
            {message}
          </motion.p>
        </div>
      </div>
    </div>
  );
}
