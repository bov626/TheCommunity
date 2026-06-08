import { MEMBER_DOCUMENTS_BUCKET } from "@shared/memberDocumentStorage";
import { supabase, isSupabaseConfigured } from "./supabase";
import { memberStorage } from "./memberStorage";

function extensionFromName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return ".pdf";
  if (lower.endsWith(".docx")) return ".docx";
  if (lower.endsWith(".doc")) return ".doc";
  return "";
}

async function downloadStorageFile(
  storagePath: string,
): Promise<Buffer | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .download(storagePath);
  if (error || !data) {
    console.error("[memberDocumentText] download failed:", error?.message);
    return null;
  }
  const ab = await data.arrayBuffer();
  return Buffer.from(ab);
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text?.trim() ?? "";
  } finally {
    await parser.destroy();
  }
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value?.trim() ?? "";
}

/** Extract plain text from a member storage object (PDF, DOCX). */
export async function extractTextFromMemberFile(
  storagePath: string,
  fileName: string,
): Promise<string> {
  const buffer = await downloadStorageFile(storagePath);
  if (!buffer || buffer.length === 0) return "";

  const ext = extensionFromName(fileName);
  try {
    if (ext === ".pdf") return await extractPdfText(buffer);
    if (ext === ".docx") return await extractDocxText(buffer);
    if (ext === ".doc") {
      console.warn(
        "[memberDocumentText] Legacy .doc not supported for extraction; upload PDF or DOCX.",
      );
      return "";
    }
  } catch (e) {
    console.error("[memberDocumentText] extract failed:", e);
    return "";
  }
  return "";
}

async function syncMemberDocumentText(
  memberId: string,
  storagePath: string,
  fileName: string,
  field: "resume_text" | "cover_letter_text",
): Promise<void> {
  const text = await extractTextFromMemberFile(storagePath, fileName);
  if (!text) return;
  await memberStorage.updateMember(memberId, { [field]: text });
  console.log(
    `[memberDocumentText] Saved ${field} for ${memberId} (${text.length} chars)`,
  );
}

/** Pull resume text from storage into members.resume_text. */
export async function syncResumeTextFromStorage(
  memberId: string,
  storagePath: string,
  fileName: string,
): Promise<void> {
  return syncMemberDocumentText(memberId, storagePath, fileName, "resume_text");
}

/** Pull cover letter text from storage into members.cover_letter_text. */
export async function syncCoverLetterTextFromStorage(
  memberId: string,
  storagePath: string,
  fileName: string,
): Promise<void> {
  return syncMemberDocumentText(
    memberId,
    storagePath,
    fileName,
    "cover_letter_text",
  );
}
