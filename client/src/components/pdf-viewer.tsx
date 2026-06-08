import { useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { InlineLoader } from "@/components/page-loader";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

type PdfViewerProps = {
  url: string;
  scale?: number;
  className?: string;
};

export function PdfViewer({ url, scale = 0.75, className }: PdfViewerProps) {
  const [numPages, setNumPages] = useState(0);

  return (
    <div
      className={
        className ??
        "flex flex-col items-center gap-6 py-4 max-h-[70vh] overflow-y-auto bg-black/40 rounded-lg"
      }
    >
      <Document
        file={url}
        loading={<InlineLoader text="Loading PDF…" />}
        error={
          <div className="text-red-400 py-12 text-center text-sm px-4">
            Could not load PDF preview. Use Download to open the file.
          </div>
        }
        onLoadSuccess={({ numPages: n }) => setNumPages(n)}
      >
        {Array.from(new Array(numPages || 1), (_, i) => (
          <Page
            key={`page_${i + 1}`}
            pageNumber={i + 1}
            scale={scale}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            className="shadow-xl mb-4"
            width={816}
          />
        ))}
      </Document>
    </div>
  );
}
