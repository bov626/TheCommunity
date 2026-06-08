/** Resume / cover letter uploads: PDF, legacy Word (.doc), and .docx */

export const MEMBER_DOCUMENT_ACCEPT =
  ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;

export type MemberDocumentExtension = (typeof ALLOWED_EXTENSIONS)[number];

export function getMemberDocumentExtension(
  fileName: string,
): MemberDocumentExtension | null {
  const lower = fileName.toLowerCase();
  for (const ext of ALLOWED_EXTENSIONS) {
    if (lower.endsWith(ext)) return ext;
  }
  return null;
}

export function inferMemberDocumentContentType(file: File): string {
  if (file.type && file.type !== "application/octet-stream") {
    return file.type;
  }
  switch (getMemberDocumentExtension(file.name)) {
    case ".pdf":
      return "application/pdf";
    case ".doc":
      return "application/msword";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    default:
      return "application/octet-stream";
  }
}

export function validateMemberDocumentFile(file: File): void {
  if (!getMemberDocumentExtension(file.name)) {
    throw new Error("Please upload a PDF, DOC, or DOCX file.");
  }
}

export function isMemberDocumentPdf(
  fileName?: string | null,
  contentType?: string | null,
  url?: string | null,
): boolean {
  if (url?.startsWith("data:application/pdf")) return true;
  if (contentType === "application/pdf") return true;
  return !!fileName?.toLowerCase().endsWith(".pdf");
}

export function memberDocumentFormatLabel(
  fileName?: string | null,
  contentType?: string | null,
): string {
  const ext = fileName ? getMemberDocumentExtension(fileName) : null;
  if (ext === ".docx" || ext === ".doc") return "Word";
  if (ext === ".pdf") return "PDF";
  if (contentType?.includes("wordprocessingml")) return "Word";
  if (contentType === "application/msword") return "Word";
  if (contentType === "application/pdf") return "PDF";
  return "Document";
}
