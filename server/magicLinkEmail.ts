function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function extractSupabaseActionLink(data: unknown): string | null {
  const payload = data as {
    properties?: { action_link?: string };
    action_link?: string;
  };
  return payload?.properties?.action_link ?? payload?.action_link ?? null;
}

export function buildMagicLinkSignInButton(signInUrl: string): string {
  return `<a href="${escapeHtml(signInUrl)}" style="display:inline-block;background:#dc2626;color:#ffffff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;line-height:1.2">Sign in</a>`;
}

export function buildMagicLinkEmailHtml(params: {
  firstName?: string | null;
  signInUrl: string;
  logoUrl?: string | null;
}): string {
  const firstName = (params.firstName || "").trim() || "there";
  const signInButton = buildMagicLinkSignInButton(params.signInUrl);
  const logoBlock = params.logoUrl
    ? `<img src="${escapeHtml(params.logoUrl)}" alt="Job Lab" width="64" height="64" style="display:block;width:64px;height:64px;border-radius:9999px;margin:0 0 20px" />`
    : `<p style="margin:0 0 20px;font-size:24px;font-weight:700;color:#ffffff">Job Lab</p>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#0a0a0a;color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px 24px">
<div style="max-width:560px;margin:0 auto;width:100%">
  ${logoBlock}
  <h1 style="margin:0 0 12px;font-size:24px;font-weight:700;color:#ffffff">Sign in to Job Lab</h1>
  <p style="margin:0 0 12px;line-height:1.6;color:#d4d4d4">Hi ${escapeHtml(firstName)},</p>
  <p style="margin:0 0 12px;line-height:1.6;color:#d4d4d4">Use the button below to sign in. This link expires shortly and can only be used once.</p>
  <p style="margin:24px 0">${signInButton}</p>
  <p style="margin:24px 0 0;line-height:1.6;color:#a3a3a3;font-size:14px">If you did not request this email, you can ignore it.</p>
  <p style="margin:16px 0 0;line-height:1.6;color:#fafafa">-W.W.</p>
</div>
</body></html>`;
}
