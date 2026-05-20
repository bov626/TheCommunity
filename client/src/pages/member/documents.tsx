import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, FileText, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchClientDocuments } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { Redirect } from "wouter";

type DocType = "resume" | "cover-letter";

const DOC_LABELS: Record<DocType, string> = {
  resume: "Resume",
  "cover-letter": "Cover Letter",
};

export default function MemberDocumentsPage() {
  const { currentUser } = useUser();
  const { hubUnlocked } = useOnboarding();
  const [activeTab, setActiveTab] = useState<DocType>("resume");

  const { data: docs = [] } = useQuery({
    queryKey: ["client-documents", currentUser?.id],
    queryFn: () => fetchClientDocuments(currentUser!.id),
    enabled: !!currentUser?.id && hubUnlocked,
  });

  if (!hubUnlocked) {
    return <Redirect to="/" />;
  }

  const doc = docs.find((d) => d.document_type === activeTab);
  const downloadUrl = doc?.file_url || doc?.object_path;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Documents</h1>
        <p className="text-muted-foreground mt-1">
          Your rewritten resume and cover letter will appear here after your
          consultation. Feedback happens over email for now.
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as DocType)}
        className="space-y-4"
      >
        <TabsList className="bg-[#111] border border-white/10">
          {(Object.keys(DOC_LABELS) as DocType[]).map((key) => (
            <TabsTrigger key={key} value={key}>
              {DOC_LABELS[key]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card className="bg-[#111] border-white/10 min-h-[400px]">
        <CardContent className="p-8">
          {downloadUrl ? (
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
                <FileText className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Your {DOC_LABELS[activeTab]}
                </h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Delivered by your resume writer.
                </p>
              </div>
              <Button
                size="lg"
                className="bg-red-600 hover:bg-red-700 gap-2 min-w-[200px]"
                onClick={() => window.open(downloadUrl, "_blank")}
              >
                <Download className="w-5 h-5" />
                Download {DOC_LABELS[activeTab]}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <Clock className="w-14 h-14 mb-4 opacity-30" />
              <h2 className="text-xl font-semibold text-white mb-2">
                Coming soon
              </h2>
              <p className="max-w-md text-sm">
                Your {DOC_LABELS[activeTab].toLowerCase()} will be uploaded here
                after your resume rewrite call.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
