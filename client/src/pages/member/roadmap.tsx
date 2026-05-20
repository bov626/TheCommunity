import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase, Vote } from "lucide-react";

export default function RoadmapPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Roadmap
        </h1>
        <p className="text-muted-foreground mt-1">
          Vote on what we build next for the community.
        </p>
      </div>

      <Card className="bg-[#111] border-white/10 border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Briefcase className="w-5 h-5 text-primary" />
            Review Queue
            <Badge variant="outline" className="ml-2 border-primary/30 text-primary">
              Coming soon
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-muted-foreground">
          <p>
            The automated job feed and review queue from Reviewer Hub is on the
            roadmap. Community voting will decide when we ship it.
          </p>
          <div className="flex items-center gap-2 text-sm text-white/60">
            <Vote className="w-4 h-4" />
            Voting opens in a future release.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
