/**
 * Normalize Supabase project URL from .env (strips /rest/v1, trailing slashes, etc.).
 * Wrong URLs cause auth errors like "Invalid path specified in request URL".
 */
export function normalizeSupabaseUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;

  let url = raw.trim().replace(/\/+$/, "");
  url = url.replace(/\/rest\/v1$/i, "");
  url = url.replace(/\/auth\/v1$/i, "");

  if (url.includes("/dashboard/project/")) {
    console.error(
      "Supabase URL looks like a dashboard link. Use Project Settings → API → Project URL (https://xxxxx.supabase.co).",
    );
    return null;
  }
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    console.error(
      "Supabase URL must be the HTTP API URL (https://xxxxx.supabase.co), not Postgres.",
    );
    return null;
  }
  if (!url.startsWith("https://") || !url.includes(".supabase.co")) {
    console.error(
      `Supabase URL must look like https://YOUR_PROJECT_REF.supabase.co (got: ${url})`,
    );
    return null;
  }

  return url;
}
