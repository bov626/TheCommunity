import { useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Download,
  Upload,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchClientDocuments,
  deleteClientDocument,
} from "@/lib/api";
import { uploadMemberDocument, type MemberDocType } from "@/lib/memberDocumentUpload";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { useTourUI } from "@/lib/tour-ui-context";
import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import { MemberDocumentPreview } from "@/components/member-document-preview";
import { MEMBER_DOCUMENT_ACCEPT } from "@/lib/memberDocumentFile";
import { isLegacyMemberDocumentPath } from "@/lib/memberDocumentStorage";
import { useMemberDocumentAccessUrl } from "@/hooks/use-member-document-access-url";
import { PageLoader } from "@/components/page-loader";
import { toast } from "sonner";
import { memberHasResumeUploaded } from "@/lib/memberApplyGate";

const DOC_LABELS: Record<MemberDocType, string> = {
  resume: "Resume",
  "cover-letter": "Cover Letter",
};

export default function MemberDocumentsPage() {
  const { currentUser } = useUser();
  const { hubUnlocked, tourActive } = useOnboarding();
  const tour = useTourUI();
  const queryClient = useQueryClient();
  /** During tour, never flash real uploads (e.g. interview prep PDFs saved as resume). */
  const hideDocPreviewForTour = tourActive && tour?.isRunning;
  const [activeTab, setActiveTab] = useState<MemberDocType>("resume");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["client-documents", currentUser?.id],
    queryFn: () => fetchClientDocuments(currentUser!.id),
    enabled: !!currentUser?.id,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      uploadMemberDocument(currentUser!.id, activeTab, file),
    onSuccess: () => {
      toast.success(`${DOC_LABELS[activeTab]} saved`);
      queryClient.invalidateQueries({
        queryKey: ["client-documents", currentUser?.id],
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteClientDocument(currentUser!.id, activeTab),
    onSuccess: () => {
      toast.success(`${DOC_LABELS[activeTab]} removed`);
      queryClient.invalidateQueries({
        queryKey: ["client-documents", currentUser?.id],
      });
    },
    onError: () => toast.error("Failed to remove document"),
  });

  const doc = docs.find(
    (d) => (d as { document_type: string }).document_type === activeTab,
  );
  const storedPath =
    (doc as { file_url?: string })?.file_url || doc?.object_path;
  const { accessUrl: docAccessUrl, loading: docUrlLoading } =
    useMemberDocumentAccessUrl(storedPath);

  if (isLoading && hubUnlocked) {
    return <PageLoader variant="documents" />;
  }
  const legacyStorage = isLegacyMemberDocumentPath(storedPath);
  const fileName = doc?.file_name;
  const contentType = (doc as { content_type?: string })?.content_type;
  const hasResume = memberHasResumeUploaded(docs);

  const openFilePicker = () => fileInputRef.current?.click();

  const onFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    uploadMutation.mutate(file);
  };

  const documentActions = (
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      <Button
        size="sm"
        className="bg-red-600 hover:bg-red-700 gap-2"
        onClick={openFilePicker}
        disabled={uploadMutation.isPending}
      >
        {uploadMutation.isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : storedPath ? (
          <RefreshCw className="w-4 h-4" />
        ) : (
          <Upload className="w-4 h-4" />
        )}
        {storedPath
          ? `Change ${DOC_LABELS[activeTab]}`
          : `Upload ${DOC_LABELS[activeTab]}`}
      </Button>
      {docAccessUrl && (
        <>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 border-white/10"
            onClick={() => window.open(docAccessUrl, "_blank")}
          >
            <Download className="w-4 h-4" />
            Download
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-red-400 shrink-0"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </>
      )}
    </div>
  );

  return (
    <OnboardingLockOverlay>
    <div id="tour-documents-page" className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept={MEMBER_DOCUMENT_ACCEPT}
        className="hidden"
        onChange={onFileSelected}
      />

      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Documents
        </h1>
        <p className="text-muted-foreground mt-1">
          Garage for your resume and cover letter (PDF, DOC, or DOCX).
        </p>
      </div>

      <div className="relative">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as MemberDocType)}
        >
          <div className="absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1/2">
            <TabsList className="bg-[#111] border border-white/10 shadow-md">
              {(Object.keys(DOC_LABELS) as MemberDocType[]).map((key) => (
                <TabsTrigger key={key} value={key}>
                  {DOC_LABELS[key]}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>

        <Card
          id="tour-documents-card"
          className="bg-[#111] border-white/10 min-h-[520px]"
        >
        <CardContent className="p-4 md:p-6 pt-8">
          {storedPath && !hideDocPreviewForTour ? (
            <div className="space-y-4">
              {legacyStorage && (
                <p className="text-sm text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-md px-3 py-2">
                  This file was stored on old infrastructure and can&apos;t be
                  opened. Please upload it again.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-5 h-5 text-primary shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {fileName || DOC_LABELS[activeTab]}
                  </span>
                  {fileName?.includes("Sample") && (
                    <Badge
                      variant="outline"
                      className="text-xs border-amber-500/40 text-amber-300 shrink-0"
                    >
                      Sample PDF
                    </Badge>
                  )}
                </div>
                {documentActions}
              </div>
              {docUrlLoading ? (
                <div className="flex justify-center py-24">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : docAccessUrl ? (
                <MemberDocumentPreview
                  url={docAccessUrl}
                  fileName={fileName}
                  contentType={contentType}
                  scale={0.72}
                />
              ) : (
                <p className="text-sm text-muted-foreground text-center py-12">
                  Could not load this file. Try uploading again.
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 rounded-full bg-primary/15 flex items-center justify-center mb-6">
                <FileText className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-6">
                No {DOC_LABELS[activeTab].toLowerCase()} yet
              </h2>
              <Button
                id="tour-documents-upload"
                size="sm"
                className="bg-red-600 hover:bg-red-700 gap-2"
                onClick={openFilePicker}
                disabled={uploadMutation.isPending}
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                Upload {DOC_LABELS[activeTab]}
              </Button>
              {activeTab === "resume" && !hasResume && (
                <p className="text-sm text-muted-foreground mt-4 max-w-sm">
                  Please upload a resume for Job Filter to work.
                </p>
              )}
            </div>
          )}
        </CardContent>
        </Card>
      </div>
    </div>
    </OnboardingLockOverlay>
  );
}
