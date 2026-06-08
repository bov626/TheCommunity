import { Badge } from "@/components/ui/badge";
import {
  CustomJobBoardMockup,
  EmailManagementMockup,
  ResumeTailorerMockup,
} from "@/components/roadmap/RoadmapMockups";
import type { ReactNode } from "react";

export const DASHBOARD_ROADMAP_ITEMS = [
  {
    id: "email-management",
    title: "Email Management",
    description:
      "All your action items (Interviews, follow-ups, etc) in one place. No more digging through email.",
    mockup: <EmailManagementMockup />,
  },
  {
    id: "resume-tailorer",
    title: "Resume Tailorer",
    description:
      "Resume tailor step will now automatically regenerate a tailored resume based on the job description.",
    mockup: <ResumeTailorerMockup />,
  },
  {
    id: "custom-job-board",
    title: "Custom Job Board",
    description:
      "We pull jobs that fit your criteria for you and put them in a queue, no more wasting time on job boards.",
    mockup: <CustomJobBoardMockup />,
  },
] as const;

function RoadmapFeature({
  title,
  description,
  mockup,
}: {
  title: string;
  description: string;
  mockup: ReactNode;
}) {
  return (
    <article className="rounded-xl border border-dashed border-white/25 bg-white/[0.02] p-6 md:p-8 space-y-5">
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <h2 className="text-xl font-semibold tracking-tight text-white md:text-2xl">
          {title}
        </h2>
        <Badge
          variant="outline"
          className="border-primary/30 text-primary text-[10px] uppercase tracking-wide"
        >
          Coming soon
        </Badge>
      </div>
      <div className="w-full max-w-3xl">{mockup}</div>
      <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl md:text-base">
        {description}
      </p>
    </article>
  );
}

export function DashboardRoadmap() {
  return (
    <div className="space-y-8 md:space-y-10">
      {DASHBOARD_ROADMAP_ITEMS.map((item) => (
        <RoadmapFeature
          key={item.id}
          title={item.title}
          description={item.description}
          mockup={item.mockup}
        />
      ))}
    </div>
  );
}
