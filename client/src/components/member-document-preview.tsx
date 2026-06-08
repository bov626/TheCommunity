import { FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfViewer } from "@/components/pdf-viewer";
import {
  isMemberDocumentPdf,
  memberDocumentFormatLabel,
} from "@/lib/memberDocumentFile";

type MemberDocumentPreviewProps = {
  url: string;
  fileName?: string | null;
  contentType?: string | null;
  scale?: number;
};

export function MemberDocumentPreview({
  url,
  fileName,
  contentType,
  scale = 0.72,
}: MemberDocumentPreviewProps) {
  if (isMemberDocumentPdf(fileName, contentType, url)) {
    return <PdfViewer url={url} scale={scale} />;
  }

  const format = memberDocumentFormatLabel(fileName, contentType);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 px-6 text-center bg-black/40 rounded-lg border border-white/10">
      <div className="w-14 h-14 rounded-full bg-primary/15 flex items-center justify-center">
        <FileText className="w-7 h-7 text-primary" />
      </div>
      <div className="space-y-2 max-w-md">
        <p className="text-white font-medium">
          {format} preview isn&apos;t available in the browser
        </p>
        <p className="text-sm text-muted-foreground">
          Your file was saved. Download it to open in Word or another app.
        </p>
      </div>
      <Button
        size="sm"
        className="bg-red-600 hover:bg-red-700 gap-2"
        onClick={() => window.open(url, "_blank")}
      >
        <Download className="w-4 h-4" />
        Download {fileName || "file"}
      </Button>
    </div>
  );
}
