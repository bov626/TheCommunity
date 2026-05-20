import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Download,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Document, Page, pdfjs } from "react-pdf";
import { useUser } from "@/lib/userContext";
import { useQuery } from "@tanstack/react-query";
import {
  fetchClient,
  fetchClientDocuments,
} from "@/lib/api";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

type DocType = "resume" | "cover-letter" | "linkedin";

const DOC_CONFIG = {
  resume: {
    label: "Resume",
    bg: "bg-red-500",
    text: "text-red-500",
  },
  "cover-letter": {
    label: "Cover Letter",
    bg: "bg-purple-500",
    text: "text-purple-500",
  },
  linkedin: {
    label: "LinkedIn Profile",
    bg: "bg-blue-500",
    text: "text-blue-500",
  },
};

const PDFViewer = ({ url, scale = 0.65 }: { url: string; scale?: number }) => {
  const [numPages, setNumPages] = useState<number>(0);

  return (
    <Document
      file={url}
      className="flex flex-col gap-8 items-center"
      loading={
        <div className="text-gray-500 animate-pulse">Loading PDF...</div>
      }
      error={
        <div className="text-red-500">
          Failed to load PDF. Please try again.
        </div>
      }
      onLoadSuccess={({ numPages }) => setNumPages(numPages)}
    >
      {Array.from(new Array(numPages || 2), (_, index) => (
        <Page
          key={`page_${index + 1}`}
          pageNumber={index + 1}
          scale={scale}
          renderTextLayer={false}
          renderAnnotationLayer={false}
          className="shadow-xl"
          width={816}
        />
      ))}
    </Document>
  );
};

export default function ClientDocumentsPage() {
  const { currentUser } = useUser();
  const [activeTab, setActiveTab] = useState<DocType>("resume");
  const [isFlipped, setIsFlipped] = useState(false);

  // Check if this is a real Supabase UUID vs mock ID
  const isRealClientId = Boolean(
    currentUser?.id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        currentUser?.id,
      ),
  );

  // Fetch client data from API
  const { data: clientData } = useQuery({
    queryKey: ["client", currentUser?.id],
    queryFn: () => fetchClient(currentUser?.id!),
    enabled: isRealClientId,
  });

  // Load uploaded files from the database
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>(
    {},
  );

  // Fetch client documents from database
  const { data: clientDocuments } = useQuery({
    queryKey: ["client-documents", currentUser?.id],
    queryFn: () => fetchClientDocuments(currentUser?.id!),
    enabled: isRealClientId,
  });

  // Sync clientDocuments to uploadedFiles for UI display
  useEffect(() => {
    if (clientDocuments) {
      const files: Record<string, string> = {};
      clientDocuments.forEach((doc) => {
        files[doc.document_type] = doc.object_path;
      });
      setUploadedFiles(files);
    }
  }, [clientDocuments]);

  // PDF URLs for current tab
  const beforePdfUrl =
    activeTab === "resume"
      ? uploadedFiles["resume_original"] || null
      : activeTab === "cover-letter"
        ? uploadedFiles["cover_letter_original"] || null
        : uploadedFiles["linkedin_original"] || null;

  const afterPdfUrl =
    activeTab === "resume"
      ? uploadedFiles["resume_improved"] || null
      : activeTab === "cover-letter"
        ? uploadedFiles["cover_letter_A"] || null
        : uploadedFiles["linkedin_A"] || null;

  const config = DOC_CONFIG[activeTab];

  // Reset flip state on tab change
  useEffect(() => {
    setIsFlipped(false);
  }, [activeTab]);

  return (
    <div className="space-y-6 h-[calc(100vh-6rem)] flex flex-col relative overflow-hidden">
      <div>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Application Documents
            </h1>
            <p className="text-muted-foreground mt-1">
              The documents being used for your job applications.
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as DocType)}
          className="flex-1 flex flex-col"
        >
          <TabsList className="bg-white/5 border border-white/10 p-1 w-fit mb-4">
            {(Object.keys(DOC_CONFIG) as DocType[])
              .filter((tabKey) => {
                // Hide LinkedIn tab if no LinkedIn document uploaded
                if (tabKey === "linkedin") {
                  const hasLinkedInDoc =
                    uploadedFiles["linkedin_A"] ||
                    uploadedFiles["linkedin_improved"];
                  return !!hasLinkedInDoc;
                }
                return true;
              })
              .map((tabKey) => (
                <TabsTrigger
                  key={tabKey}
                  value={tabKey}
                  className="data-[state=active]:bg-primary data-[state=active]:text-white gap-2 capitalize"
                >
                  {DOC_CONFIG[tabKey].label}
                </TabsTrigger>
              ))}
          </TabsList>

          <div className="flex-1 relative">
            <div className="flex gap-6 h-full">
              {/* Document Viewer Area */}
              <div className="flex-1 relative h-full min-h-0">
                <div
                  className={cn(
                    "absolute inset-0 bg-[#111] text-white shadow-2xl rounded-lg overflow-hidden flex flex-col",
                  )}
                >
                  <div className="bg-[#111] border-b border-white/10 p-4 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-4">
                      <div
                        className={cn(
                          "text-white px-4 py-1 rounded font-bold uppercase tracking-wider text-sm flex items-center gap-2",
                          config.bg,
                        )}
                      >
                        <Sparkles className="w-4 h-4" />
                        {isFlipped ? `Original ${config.label}` : `Your ${config.label}`}
                      </div>
                      {/* Toggle to view original */}
                      {beforePdfUrl && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-gray-400 hover:text-white hover:bg-white/10 gap-2"
                          onClick={() => setIsFlipped(!isFlipped)}
                        >
                          {isFlipped ? (
                            <>
                              <ArrowLeft className="w-4 h-4" />
                              Back to Improved
                            </>
                          ) : (
                            <>
                              View Original
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {(isFlipped ? beforePdfUrl : afterPdfUrl) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-white/20 hover:bg-white/10 gap-2"
                          onClick={() =>
                            window.open(
                              isFlipped ? beforePdfUrl! : afterPdfUrl!,
                              "_blank",
                            )
                          }
                        >
                          <Download className="w-4 h-4" />
                          Download
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-8 bg-[#111] relative scroll-smooth">
                    {isFlipped ? (
                      <div className="w-full min-h-full flex flex-col items-center gap-8 pb-20 origin-top">
                        {beforePdfUrl ? (
                          <PDFViewer url={beforePdfUrl} scale={0.65} />
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full min-h-[600px] w-full text-gray-400">
                            <Clock className="w-16 h-16 mb-4 opacity-50" />
                            <h2 className="text-2xl font-bold mb-2 text-white">
                              No Original
                            </h2>
                            <p className="text-center max-w-md text-gray-400">
                              Original document not available.
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full min-h-full flex flex-col items-center gap-8 pb-20 origin-top">
                        {afterPdfUrl ? (
                          <PDFViewer url={afterPdfUrl} scale={0.65} />
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full min-h-[600px] w-full text-gray-400">
                            <Clock className="w-16 h-16 mb-4 opacity-50" />
                            <h2 className="text-2xl font-bold mb-2 text-white">
                              Coming Soon
                            </h2>
                            <p className="text-center max-w-md text-gray-400">
                              Your improved {config.label.toLowerCase()} is being
                              prepared by your team.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sidebar */}
              <div className="w-80 flex flex-col gap-4 h-full min-h-0 relative">
                <Card className="bg-[#111] border-white/10 flex-1 h-full relative overflow-hidden">
                  <CardContent className="p-6 h-full flex flex-col justify-center items-center text-center space-y-6">
                    <div className="p-4 bg-green-500/10 rounded-full text-green-500 mb-2">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">
                        Approved!
                      </h3>
                      <p className="text-sm text-muted-foreground mt-2">
                        You can review your applications.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
