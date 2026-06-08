import { DashboardRoadmap } from "@/components/dashboard-roadmap";

export default function RoadmapPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Roadmap
        </h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Updates that members have been asking for. Vote within the community
          and we will prioritize the winner.
        </p>
      </div>
      <div className="pt-2">
        <DashboardRoadmap />
      </div>
    </div>
  );
}
