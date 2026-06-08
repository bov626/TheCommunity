const DEFAULT_ADMIN_EMAILS = [
  "admin@jumpseat.com",
  "admin@jumpseathub.com",
] as const;

function readAdminEmailsFromEnv(): string[] | null {
  try {
    const viteEnv = (
      import.meta as ImportMeta & { env?: Record<string, string> }
    ).env?.VITE_ADMIN_EMAILS;
    if (viteEnv) {
      const parsed = viteEnv
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      if (parsed.length) return parsed;
    }
  } catch {
    // not in a Vite client bundle
  }
  if (typeof process !== "undefined" && process.env?.ADMIN_EMAILS) {
    const parsed = process.env.ADMIN_EMAILS.split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (parsed.length) return parsed;
  }
  return null;
}

export function getAdminEmails(): string[] {
  return readAdminEmailsFromEnv() ?? [...DEFAULT_ADMIN_EMAILS];
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
