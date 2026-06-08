import { createPortal } from "react-dom";
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";

type TourGmailNotificationProps = {
  /** Banner is visible (Look step and later in this block). */
  visible: boolean;
  /** Mount in DOM one step early while hidden so Joyride can target it. */
  prefetch?: boolean;
};

/** iOS-style banner — fixed anchor + inner highlight target (tour-highlight must not break fixed). */
export function TourGmailNotification({
  visible,
  prefetch = false,
}: TourGmailNotificationProps) {
  if (!visible && !prefetch) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "fixed top-3 right-3 z-[10040] w-[min(340px,calc(100vw-1.5rem))] pointer-events-none",
        !visible && prefetch && "opacity-0",
      )}
      style={{
        position: "fixed",
        margin: 0,
        transform: "translateZ(0)",
      }}
      aria-hidden={!visible}
    >
      <div
        id="tour-gmail-notification"
        className={cn(!visible && prefetch && "invisible")}
      >
        <div
          className={cn(
            "rounded-[20px] border border-white/15 bg-[#2c2c2e]/95 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.45)] px-3.5 py-3",
            visible && "opacity-0 animate-[tourGmailIn_0.45s_ease-out_forwards]",
          )}
          style={visible ? { willChange: "opacity, transform" } : undefined}
        >
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-[10px] bg-gradient-to-b from-red-500 to-red-600 flex items-center justify-center shrink-0 shadow-sm">
              <Mail className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-white/50">
                  Gmail
                </span>
                <span className="text-[11px] text-white/40 shrink-0">now</span>
              </div>
              <p className="text-[15px] font-semibold text-white leading-tight truncate">
                Gavin Belson
              </p>
              <p className="text-[14px] font-medium text-white/95 leading-snug truncate">
                We need you
              </p>
              <p className="text-[13px] text-white/65 leading-snug line-clamp-2 mt-0.5">
                Interview with us please dear god...
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
