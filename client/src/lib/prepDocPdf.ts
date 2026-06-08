import type { Application } from "@shared/schema";

export function markdownToHtml(markdown: string): string {
  return markdown
    .replace(
      /^### (.+)$/gm,
      '<h3 style="font-size: 16px; font-weight: 600; color: #ef4444; margin: 24px 0 12px 0;">$1</h3>',
    )
    .replace(
      /^## (.+)$/gm,
      '<h2 style="font-size: 18px; font-weight: 600; color: #ef4444; margin: 28px 0 14px 0;">$1</h2>',
    )
    .replace(
      /\*\*(.+?)\*\*/g,
      '<strong style="font-weight: 600; color: #ffffff;">$1</strong>',
    )
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(
      /^- (.+)$/gm,
      '<li style="margin: 6px 0; margin-left: 20px;">$1</li>',
    )
    .replace(
      /^\d+\. (.+)$/gm,
      '<li style="margin: 6px 0; margin-left: 20px;">$1</li>',
    )
    .replace(
      /^---$/gm,
      '<hr style="border: none; border-top: 1px solid #333; margin: 24px 0;">',
    )
    .replace(/\n\n/g, '</p><p style="margin: 12px 0;">')
    .replace(/^(?!<)/, '<p style="margin: 12px 0;">')
    .replace(/(?<!>)$/, "</p>");
}

export async function downloadPrepDocPdf(app: Application): Promise<void> {
  const html2pdf = (await import("html2pdf.js")).default;
  const prepDocHtml = markdownToHtml(
    (app as Application & { prep_doc?: string }).prep_doc ||
      "No prep document available.",
  );
  const container = document.createElement("div");
  container.innerHTML = `
    <div style="font-family: Helvetica, Arial, sans-serif; padding: 40px; color: #e5e5e5; background-color: #0a0a0a; max-width: 800px;">
      <div style="border-bottom: 3px solid #ef4444; padding-bottom: 20px; margin-bottom: 30px;">
        <h1 style="margin: 0 0 8px 0; font-size: 28px; color: #ffffff;">Interview Prep</h1>
        <h2 style="margin: 0 0 4px 0; font-size: 20px; color: #ef4444; font-weight: 600;">${app.company_name}</h2>
        <p style="margin: 0; font-size: 16px; color: #a3a3a3;">${app.job_title}</p>
      </div>
      <div style="font-size: 14px; line-height: 1.8; color: #d4d4d4;">${prepDocHtml}</div>
    </div>
  `;
  await html2pdf()
    .set({
      margin: 0,
      filename: `Interview_Prep_${app.company_name.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#0a0a0a" },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    } as Record<string, unknown>)
    .from(container)
    .save();
}
