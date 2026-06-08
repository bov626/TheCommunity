/** Lightweight UI mockups for roadmap previews (not screenshots). */

import {
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  LayoutDashboard,
  Mail,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SIDEBAR_NAV = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Send, label: "Applications" },
  { icon: Calendar, label: "Interviews" },
] as const;

export function EmailManagementMockup() {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0a0a0a] overflow-hidden shadow-2xl flex min-h-[220px]">
      <aside className="flex w-[92px] sm:w-[108px] shrink-0 flex-col border-r border-white/10 bg-[#050505]">
        <div className="h-9 border-b border-white/10 bg-white/[0.02]" />
        <nav className="flex-1 p-2 space-y-0.5">
          {SIDEBAR_NAV.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[9px] font-medium text-white/35"
            >
              <Icon className="h-3 w-3 shrink-0 opacity-60" />
              <span className="truncate">{label}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[9px] font-medium bg-primary/15 text-primary border border-primary/25">
            <Mail className="h-3 w-3 shrink-0" />
            <span className="truncate">Email</span>
          </div>
        </nav>
      </aside>

      <div className="min-w-0 flex-1 flex flex-col">
        <div className="border-b border-white/10 px-4 py-2.5 flex items-center justify-between bg-white/[0.03]">
          <span className="text-xs font-medium text-white/70">Action Items</span>
          <span className="text-[10px] text-primary font-semibold">3 new</span>
        </div>
        <div className="p-3 space-y-2 flex-1">
          {[
            { from: "Gavin Belson", subject: "We need you", preview: "Interview with us please…", new: true },
            { from: "Recruiting @ Stripe", subject: "Next steps", preview: "Thanks for applying…", new: true },
            { from: "People Ops", subject: "Schedule your screen", preview: "Pick a time that works…", new: false },
          ].map((row) => (
            <div
              key={row.from}
              className={cn(
                "flex gap-3 rounded-lg px-3 py-2.5",
                row.new
                  ? "bg-primary/10 border border-primary/20"
                  : "bg-white/[0.04] border border-white/5",
              )}
            >
              <div className="h-9 w-9 rounded-lg bg-red-500/90 shrink-0 flex items-center justify-center text-[10px] font-bold text-white">
                {row.from.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{row.from}</span>
                  <span className="text-[10px] text-white/40 shrink-0">2h</span>
                </div>
                <p className="text-xs font-medium text-white/90 truncate">{row.subject}</p>
                <p className="text-[11px] text-white/50 truncate">{row.preview}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ResumeTailorerMockup() {
  const steps = [
    { num: 1, label: "Filter", done: true, active: false },
    { num: 2, label: "Tailorer", done: false, active: true },
    { num: 3, label: "ClientGPT", done: false, active: false },
    { num: 4, label: "Add Job", done: false, active: false },
  ] as const;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0a0a0a] overflow-hidden shadow-2xl p-4 space-y-4">
      <div className="flex items-center gap-1.5 px-0.5">
        {steps.map((s, i) => (
          <div key={s.label} className="flex items-center gap-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <div
                className={cn(
                  "w-5 h-5 rounded-full flex items-center justify-center shrink-0",
                  s.active && "bg-[#0077B5] text-white",
                  s.done && "bg-green-500/20 text-green-500",
                  !s.active && !s.done && "bg-white/10 text-white/40",
                )}
              >
                {s.done ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <span className="text-[9px] font-medium">{s.num}</span>
                )}
              </div>
              <span
                className={cn(
                  "text-[10px] truncate",
                  s.active ? "text-white font-medium" : "text-white/45",
                )}
              >
                {s.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={cn(
                  "h-px flex-1 min-w-[8px]",
                  s.done ? "bg-green-500/30" : "bg-white/10",
                )}
              />
            )}
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
          <span className="text-xs font-semibold text-green-500">Apply</span>
        </div>
        <p className="text-[11px] text-white/80 font-medium mt-1.5">
          Senior Product Manager{" "}
          <span className="text-white/45 font-normal">@ Acme</span>
        </p>
        <p className="text-[10px] text-white/50 mt-0.5">
          Matches your job criteria — ready to tailor.
        </p>
      </div>

      <div className="rounded-lg border border-white/10 bg-[#111] p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-8 rounded border border-white/10 bg-white/[0.04] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-red-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              Resume — Senior Product Manager (Acme)
            </p>
            <p className="text-[10px] text-white/45 mt-0.5">
              Tailored from your base resume · PDF
            </p>
          </div>
        </div>
        <div className="h-16 rounded-md border border-dashed border-white/10 bg-white/[0.02] px-3 py-2 space-y-1.5">
          <div className="h-1.5 w-full rounded bg-white/10" />
          <div className="h-1.5 w-[88%] rounded bg-white/10" />
          <div className="h-1.5 w-[72%] rounded bg-white/10" />
          <div className="h-1.5 w-[60%] rounded bg-white/10" />
        </div>
        <div className="flex justify-end">
          <span className="inline-flex items-center gap-1.5 text-[10px] rounded-md bg-red-600 text-white px-3 py-1.5 font-medium">
            <Download className="w-3 h-3" />
            Download resume
          </span>
        </div>
      </div>
    </div>
  );
}

export function CustomJobBoardMockup() {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0a0a0a] overflow-hidden shadow-2xl">
      <div className="border-b border-white/10 px-4 py-2.5 flex items-center justify-between bg-white/[0.03]">
        <span className="text-xs font-medium text-white/70">Job queue</span>
        <span className="text-[10px] text-white/40">12 roles · updated today</span>
      </div>
      <div className="p-3 space-y-2">
        {[
          { title: "Head Dreamer", company: "Hooli" },
          { title: "Product Manager", company: "Pied Piper" },
          { title: "Program Manager", company: "Raviga" },
        ].map((job) => (
          <div
            key={job.company}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{job.title}</p>
              <p className="text-[11px] text-white/50">{job.company}</p>
            </div>
            <span className="text-[10px] rounded bg-red-600/90 text-white px-2 py-0.5 shrink-0">
              Apply
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
