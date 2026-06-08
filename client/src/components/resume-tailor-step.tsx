import { Copy, Check, Sparkles, Target, Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ResumeTailorSkillLine } from "@/lib/api";
import { useResumeTailor } from "@/hooks/use-resume-tailor";

function normalizeTailorText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function hasTailorChange(section: {
  before: string;
  after: string;
  added: string[];
  removed: string[];
}): boolean {
  if (section.added.length > 0 || section.removed.length > 0) return true;
  return (
    normalizeTailorText(section.before) !== normalizeTailorText(section.after)
  );
}

function highlightTerms(
  text: string,
  terms: string[],
  className: string,
): ReactNode {
  if (terms.length === 0) return text;
  const escaped = terms
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
      <span key={i} className={className}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function CopyableBlock({
  label,
  text,
  children,
  className,
  readOnly = false,
}: {
  label: string;
  text: string;
  children?: ReactNode;
  className?: string;
  readOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (readOnly) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(`${label} copied`);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={cn(
        "group w-full text-left rounded-lg border border-white/10 bg-[#111] p-3 transition-colors",
        readOnly
          ? "cursor-default hover:border-white/10 hover:bg-[#111]"
          : "hover:border-[#0077B5]/40 hover:bg-[#0077B5]/5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {readOnly ? label : `${label} — click to copy`}
        </span>
        {readOnly ? (
          <Copy className="w-3.5 h-3.5 text-muted-foreground shrink-0 opacity-70" />
        ) : copied ? (
          <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0" />
        )}
      </div>
      <p className="text-sm leading-relaxed text-white">{children ?? text}</p>
    </button>
  );
}

function SkillLineRow({
  line,
  readOnly = false,
}: {
  line: ResumeTailorSkillLine;
  readOnly?: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{line.label}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-black/30 p-3">
          <p className="text-[10px] uppercase tracking-wide text-red-400/80 mb-1.5">
            Before
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {highlightTerms(line.before, line.removed, "text-red-400 line-through")}
          </p>
        </div>
        <CopyableBlock label={line.label} text={line.after} readOnly={readOnly}>
          {highlightTerms(line.after, line.added, "text-green-400 font-medium")}
        </CopyableBlock>
      </div>
      {line.note && (
        <p className="text-xs text-muted-foreground pl-1">{line.note}</p>
      )}
    </div>
  );
}

export function ResumeTailorStep({
  jobDescription,
  tourPreview = false,
}: {
  jobDescription: string;
  tourPreview?: boolean;
}) {
  const jd = jobDescription.trim();
  const { data: result, isLoading, isFetching, error } = useResumeTailor(
    jobDescription,
    { tourPreview },
  );

  if (!jd) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
        Paste a job description in step 1 first.
      </div>
    );
  }

  if (isLoading || (isFetching && !result)) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin mb-3 text-[#0077B5]" />
        <p className="text-sm">Tailoring summary & skills for this job...</p>
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
        {error instanceof Error ? error.message : "Could not generate tailor suggestions."}
      </div>
    );
  }

  const summary = result.summary;
  const skillLines = Array.isArray(result.skill_lines) ? result.skill_lines : [];
  if (
    !summary ||
    typeof summary.before !== "string" ||
    typeof summary.after !== "string"
  ) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
        Could not generate tailor suggestions. Try going back and filtering again.
      </div>
    );
  }

  const coverage = result.coverage_percent ?? 0;
  const summaryChanged = hasTailorChange(summary);
  const changedSkillLines = skillLines.filter(hasTailorChange);
  const hasAnyChanges = summaryChanged || changedSkillLines.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-lg border border-[#0077B5]/20 bg-[#0077B5]/5 p-3">
        <Target className="w-5 h-5 text-[#0077B5] shrink-0 mt-0.5" />
        <div className="text-sm flex-1">
          <p className="font-medium text-white flex items-center gap-2 flex-wrap">
            <Sparkles className="w-4 h-4 text-[#0077B5]" />
            Resume tailor — {result.role_label || "this role"}
            <span
              className={cn(
                "text-xs font-bold px-2 py-0.5 rounded",
                coverage >= 60
                  ? "bg-green-500/20 text-green-400"
                  : coverage >= 40
                    ? "bg-yellow-500/20 text-yellow-400"
                    : "bg-red-500/20 text-red-400",
              )}
            >
              ~{coverage}% requirement alignment
            </span>
          </p>
          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
            {tourPreview
              ? "Based on your uploaded resume and this job description. Green = add, red = remove."
              : "Based on your uploaded resume and this job description. Green = add, red = remove. Click any updated block to copy."}
          </p>
        </div>
      </div>

      {!hasAnyChanges ? (
        <p className="text-sm text-muted-foreground rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3">
          Your resume already matches this job — no summary or skills changes
          suggested.
        </p>
      ) : null}

      {summaryChanged ? (
      <div className="space-y-2">
        <p className="text-sm font-medium text-white">Summary</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-black/30 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1.5">
              Before
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {highlightTerms(
                summary.before,
                summary.removed ?? [],
                "text-red-400 line-through",
              )}
            </p>
          </div>
          <CopyableBlock label="Summary" text={summary.after} readOnly={tourPreview}>
            {highlightTerms(
              summary.after,
              summary.added ?? [],
              "text-green-400 font-medium",
            )}
          </CopyableBlock>
        </div>
        {summary.note && (
          <p className="text-xs text-muted-foreground pl-1">
            {summary.note}
          </p>
        )}
      </div>
      ) : null}

      {changedSkillLines.length > 0 ? (
      <div className="space-y-4">
        <p className="text-sm font-medium text-white">Skills</p>
        {changedSkillLines.map((line) => (
          <SkillLineRow key={line.label} line={line} readOnly={tourPreview} />
        ))}
      </div>
      ) : null}
    </div>
  );
}
