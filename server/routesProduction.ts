import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  insertClientSchema,
  updateClientSchema,
  insertApplierSchema,
  updateApplierSchema,
  insertApplicationSchema,
  insertInterviewSchema,
  insertClientDocumentSchema,
  insertJobCriteriaSampleSchema,
  insertClientJobResponseSchema,
  updateJobCriteriaSampleSchema,
  insertApplierJobSessionSchema,
  insertFlaggedApplicationSchema,
  updateFlaggedApplicationSchema,
  insertTraineeSchema,
  updateTraineeSchema,
  type Application,
} from "@shared/schema";
import {
  registerObjectStorageRoutes,
  objectStorageService,
} from "./replit_integrations/object_storage";
import { scrapeJobUrl } from "./apify";
import { presenceService } from "./presence";
import { isSupabaseAuthenticated } from "./supabaseAuth";
import { supabase } from "./supabase";
import crypto from "crypto";
import * as feedApi from "./feedApi";
import { sendEmail } from "./gmail";
import {
  getApplierQueue,
  setApplicationStatus,
  setJobFlag,
  setJobFlagResolved,
  getAdminFlaggedJobs,
  toDisplayJobs,
} from "./feedApi";

import {
  invalidateLeaderboardCache,
  getWeekBoundaries,
  getEngagementWeekNumber,
  buildLeaderboardEntries,
  getPayPeriodForDate,
  getDayOfWeekET,
} from "./leaderboard";
import {
  generatePrepDocForApplication,
  schedulePrepDocGeneration,
} from "./prepDoc";
import {
  fetchWiseTransfers,
  fetchWiseRecipients,
  normalizeWiseHandle,
  recipientMatchKeys,
  recipientNameMatchesApplier,
  recipientKeyContainsApplier,
} from "./wise";

import {
  submitManualApplication,
  submitFeedApplication,
} from "./submitApplications";

export async function registerProductionRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  // Community Hub: member-scoped routes (separate DB — register first)
  const { registerMemberRoutes } = await import("./memberRoutes");
  registerMemberRoutes(app);

  // Initialize WebSocket presence tracking for appliers
  presenceService.init(httpServer);

  // ========================================
  // EXTERNAL API - For other products consuming Hub data
  // ========================================

  // Middleware to check external API key
  const validateExternalApiKey = (req: any, res: any, next: any) => {
    const apiKey =
      req.headers["x-api-key"] ||
      req.headers["authorization"]?.replace("Bearer ", "");
    const validApiKey = process.env.EXTERNAL_API_KEY;

    if (!validApiKey) {
      console.error("EXTERNAL_API_KEY not configured");
      return res.status(500).json({ error: "API not configured" });
    }

    if (!apiKey || apiKey !== validApiKey) {
      return res.status(401).json({ error: "Invalid or missing API key" });
    }

    next();
  };

  // Cron: interview digest (call twice daily with CRON_SECRET)
  const validateCronSecret = (req: any, res: any, next: any) => {
    const secret =
      req.headers["x-cron-secret"] ||
      req.query.secret ||
      req.body?.secret;
    const valid = process.env.CRON_SECRET;
    if (!valid) {
      return res.status(500).json({ error: "CRON_SECRET not set" });
    }
    if (secret !== valid) {
      return res.status(401).json({ error: "Invalid cron secret" });
    }
    next();
  };

  const INTERVIEW_DIGEST_EMAIL = "wyedoyoudothis@gmail.com";

  const ADMIN_EMAILS = [
    "admin@jumpseat.com",
    "admin@jumpseathub.com",
  ];
  function isAdmin(req: any): boolean {
    const email = (req as any).supabaseUser?.email;
    if (!email || typeof email !== "string") return false;
    return ADMIN_EMAILS.includes(email.toLowerCase());
  }
  function stripContactEmail<T extends Record<string, unknown>>(obj: T): T {
    const out = { ...obj };
    delete out.contact_email;
    return out as T;
  }

  function escapeHtml(s: string): string {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function formatDatetime(iso: string): string {
    try {
      const d = new Date(iso);
      return d.toLocaleString("en-US", {
        dateStyle: "short",
        timeStyle: "short",
      });
    } catch {
      return iso;
    }
  }

  async function runInterviewDigest(req: any, res: any): Promise<void> {
    const hours = Math.min(24, Math.max(1, Number(req.query?.hours ?? req.body?.hours ?? 12)));
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const sinceIso = since.toISOString();
    const interviews = await storage.getInterviewsCreatedSince(sinceIso);
    if (interviews.length === 0) {
      res.json({ ok: true, sent: false, message: "No new interviews in period" });
      return;
    }
    const clientIds = [...new Set(interviews.map((i) => i.client_id))];
    const clients = await Promise.all(clientIds.map((id) => storage.getClient(id)));
    const clientMap = new Map(
      clients.filter((c): c is NonNullable<typeof c> => c != null).map((c) => [c.id, c]),
    );
    const applierIds = [...new Set(Array.from(clientMap.values()).map((c) => (c as { applier_id?: string }).applier_id).filter(Boolean))] as string[];
    const appliers = await Promise.all(applierIds.map((id) => storage.getApplier(id)));
    const applierMap = new Map(
      appliers.filter((a): a is NonNullable<typeof a> => a != null).map((a) => [a.id, a]),
    );
    const baseUrl = process.env.PUBLIC_APP_URL || "https://jumpseathub.com";
    const clientName = (c: { first_name?: string; last_name?: string } | undefined) =>
      c ? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() || "—" : "—";
    const applierName = (a: { first_name?: string; last_name?: string } | undefined) =>
      a ? `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim() || "—" : "—";
    const rows = interviews
      .map((i) => {
        const client = clientMap.get(i.client_id) as { first_name?: string; last_name?: string; applier_id?: string } | undefined;
        const applier = client?.applier_id ? applierMap.get(client.applier_id) : undefined;
        const clientLink = `${baseUrl}/admin/clients/${i.client_id}`;
        const clientDisplay = clientName(client);
        return `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #eee">${escapeHtml(applierName(applier))}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee"><a href="${escapeHtml(clientLink)}">${escapeHtml(clientDisplay)}</a></td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee">${escapeHtml(i.company_name ?? "—")}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee">${escapeHtml(i.job_title ?? "—")}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee">${formatDatetime(i.interview_datetime)}</td>
          </tr>`;
      })
      .join("");
    const body = `
      <p>New interviews added in the last ${hours} hours:</p>
      <table style="border-collapse:collapse;width:100%;max-width:700px">
        <thead>
          <tr style="background:#f5f5f5">
            <th style="padding:8px 12px;text-align:left">Applier</th>
            <th style="padding:8px 12px;text-align:left">Client (link)</th>
            <th style="padding:8px 12px;text-align:left">Company</th>
            <th style="padding:8px 12px;text-align:left">Job</th>
            <th style="padding:8px 12px;text-align:left">When</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="color:#666;font-size:12px;margin-top:16px">You get this digest twice a day. No spam. Click the client name to open them in Jumpseat.</p>
    `;
    await sendEmail(
      INTERVIEW_DIGEST_EMAIL,
      `Interview digest: ${interviews.length} new interview${interviews.length === 1 ? "" : "s"}`,
      body,
    );
    await storage.markInterviewsDigestSent(interviews.map((i) => i.id));
    res.json({ ok: true, sent: true, count: interviews.length });
  }

  app.get("/api/cron/interview-digest", validateCronSecret, async (req, res) => {
    try {
      await runInterviewDigest(req, res);
    } catch (err: any) {
      console.error("[cron] interview-digest error:", err);
      res.status(500).json({ error: err?.message ?? "Digest failed" });
    }
  });
  app.post("/api/cron/interview-digest", validateCronSecret, async (req, res) => {
    try {
      await runInterviewDigest(req, res);
    } catch (err: any) {
      console.error("[cron] interview-digest error:", err);
      res.status(500).json({ error: err?.message ?? "Digest failed" });
    }
  });

  // Captain's Log P.S. list (no leading "P.S. " — prepend when rendering to avoid "P.S. P.S."
  const CAPTAINS_LOG_PS_LIST = [
    "Cargo pants had their heyday I think cargo shorts are making a comeback.",
    "Is cereal just cold soup?",
    "Why do we call it \"shipping\" when it goes by truck and \"cargo\" when it goes by ship?",
    "Somewhere out there a guy named Keith is having a great hair day.",
    "There is nothing better than Coffee + L-Theanine. 80/20 of supplements.",
    "The first person to put ice in a drink was either a genius or deeply confused.",
    "Why do we call it rush hour?",
    "At some point you stopped running everywhere and just started walking.",
    "Why do we call it a \"building\" if it's already built?",
    "Why do we call it \"after dark\" when it's actually after light?",
    "Somewhere a life coach is between jobs.",
    "We all have a drawer we refuse to think about.",
    "You have never once looked as weird as you thought you did.",
    "That bag of salad in your fridge is not going to make it.",
    "I am optimizing for \"small dog\" confidence.",
    "Somewhere a guy is absolutely destroying a buffet and feeling no shame whatsoever.",
    "Why do we say \"heads up\" when we mean duck?",
    "At what point does a pile of sand stop being a pile? Then what is it?",
    "If you replace every part of a ship over time is it still the same ship?",
    "Why do we say \"I slept like a baby\". I've never met one that consistently sleeps through the night.",
    "The first person to try milk had a lot of questions to answer.",
    "Why does every dentist ask you questions while their hands are in your mouth?",
    "Nobody taught you how to whistle. Is that just an innate skill?",
  ];

  async function runCaptainsLog(req: any, res: any): Promise<void> {
    const baseUrl = process.env.PUBLIC_APP_URL || "https://jumpseathub.com";
    const { start: weekStart, end: weekEnd } = getWeekBoundaries("last");
    const weekStartIso = weekStart.toISOString();
    const weekEndIso = weekEnd.toISOString();
    const clients = await storage.getClients();
    const testOnlyEmail = (process.env.CAPTAINS_LOG_TEST_EMAIL || "").trim().toLowerCase();
    const toSend = clients.filter((c) => {
      if (c.status === "refund" || c.status === "done") return false;
      const sendTo = (c.contact_email || "").trim();
      if (sendTo.length === 0) return false;
      if (testOnlyEmail) return sendTo.toLowerCase() === testOnlyEmail;
      return true;
    });
    let sent = 0;
    for (const client of toSend) {
      const sendTo = (client.contact_email || "").trim();
      const stats = await storage.getClientCaptainLogStats(
        client.id,
        weekStartIso,
        weekEndIso,
      );
      let magicLink = baseUrl;
      try {
        const { data } = await supabase.auth.admin.generateLink({
          type: "magiclink",
          email: client.email,
          options: { redirectTo: baseUrl },
        });
        const link =
          (data as any)?.properties?.action_link ?? (data as any)?.action_link;
        if (link) magicLink = link;
      } catch (e) {
        console.warn("[captains-log] generateLink failed for", client.email, e);
      }
      const loginButton = `<a href="${escapeHtml(magicLink)}" style="display:inline-block;background:#dc2626;color:#fafafa;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;margin:12px 0">Go to hub</a>`;
      const isFirst = !client.captains_log_first_sent_at;
      const clientStart = new Date(
        client.first_application_date || client.created_at || Date.now(),
      );
      const engagementWeek = getEngagementWeekNumber(clientStart, weekStart);
      const [subject, body] = isFirst
        ? [
            `🛩️ Week ${engagementWeek}: Captain's Log`,
            buildCaptainsLogFirstEmailHtml(engagementWeek, stats, client.email, loginButton),
          ]
        : [
            `🛩️ Week ${engagementWeek}: Captain's Log`,
            buildCaptainsLogRecurringEmailHtml(
              stats,
              engagementWeek,
              client.email,
              loginButton,
            ),
          ];
      await sendEmail(sendTo, subject, body);
      sent++;
      if (isFirst) {
        await storage.updateClient(client.id, {
          captains_log_first_sent_at: new Date().toISOString(),
        });
      }
    }
    res.json({ ok: true, sent });
  }

  /** First sentence of prep-doc email when position/company may be missing. */
  function buildPrepDocOpeningLine(
    position: string | null | undefined,
    company: string | null | undefined,
  ): string {
    const pos = (position || "").trim();
    const co = (company || "").trim();
    if (pos && co) return `Just finished up a prep document for ${pos} at ${co}.`;
    if (pos) return `Just finished up a prep document for ${pos}.`;
    if (co) return `Just finished up a prep document at ${co}.`;
    return `Just finished up a prep document.`;
  }

  function buildPrepDocReadyEmailHtml(params: {
    introLine: string;
    loginButton: string;
  }): string {
    const { introLine, loginButton } = params;
    return `
<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#0a0a0a;color:#fafafa;font-family:sans-serif;padding:24px">
<div style="max-width:600px;margin:0 auto;width:100%">
  <div style="margin-bottom:24px">
    <h1 style="margin:0;font-size:1.25rem;font-weight:600"><span style="background:#dc2626;color:#fafafa;padding:2px 8px">Prep doc ready</span></h1>
  </div>
  <p style="margin:0 0 12px;line-height:1.5">${escapeHtml(introLine)}</p>
  <p style="margin:0 0 12px;line-height:1.5">Check it out in the hub.</p>
  <p style="margin:0 0 12px;line-height:1.5">You can find the specific details around the interview in your client email, we will have it tagged under the &quot;Interviews&quot; label.</p>
  <p style="margin:0 0 16px;line-height:1.5">-W.W.</p>
  <p style="margin:16px 0">${loginButton}</p>
</div>
</body></html>`;
  }

  function buildCaptainsLogFirstEmailHtml(
    engagementWeek: number,
    stats: { applicationsThisWeek: number; totalApplications: number; interviews: number; rejections: number },
    username: string,
    loginButton: string,
  ): string {
    const [a, r, i, total] = [
      stats.applicationsThisWeek,
      stats.rejections,
      stats.interviews,
      stats.totalApplications,
    ];
    return `
<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#0a0a0a;color:#fafafa;font-family:sans-serif;padding:24px">
<div style="max-width:600px;margin:0 auto;width:100%">
  <div style="margin-bottom:24px">
    <h1 style="margin:0;font-size:1.25rem;font-weight:600">🛩️ Week ${engagementWeek}: <span style="background:#dc2626;color:#fafafa;padding:2px 8px">Captain's Log</span></h1>
  </div>
  <p style="margin:0 0 8px;line-height:1.5"><strong>This week:</strong></p>
  <p style="margin:0 0 4px;line-height:1.5">${a} Applications.</p>
  <p style="margin:0 0 4px;line-height:1.5">${r} Rejections.</p>
  <p style="margin:0 0 12px;line-height:1.5">${i} Interviews.</p>
  <p style="margin:0 0 12px;line-height:1.5">Rejections are not a bad thing. They mean applications are landing. Its all data.</p>
  <p style="margin:0 0 12px;line-height:1.5">Total Applications: ${total}</p>
  <p style="margin:16px 0;line-height:1.5">Every week you will get one of these. Same time. Same format.<br>The Captain's Log.</p>
  <p style="margin:16px 0;line-height:1.5">If you want to watch the process unfold.</p>
  <p style="margin:16px 0">${loginButton}</p>
  <p style="margin:24px 0 0;line-height:1.5">Talk soon.<br>-W.W.</p>
  <p style="margin:16px 0 0;color:#fafafa;font-weight:600">P.S. Need a quick answer? (973) 986-1676 on Whatsapp.</p>
</div>
</body></html>`;
  }

  function buildCaptainsLogRecurringEmailHtml(
    stats: { applicationsThisWeek: number; totalApplications: number; interviews: number; rejections: number },
    weekNum: number,
    username: string,
    loginButton: string,
  ): string {
    const [a, y, z, w] = [
      stats.applicationsThisWeek,
      stats.totalApplications,
      stats.interviews,
      stats.rejections,
    ];
    const ps =
      CAPTAINS_LOG_PS_LIST[Math.floor(Math.random() * CAPTAINS_LOG_PS_LIST.length)];
    return `
<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#0a0a0a;color:#fafafa;font-family:sans-serif;padding:24px">
<div style="max-width:600px;margin:0 auto;width:100%">
  <div style="margin-bottom:24px">
    <h1 style="margin:0;font-size:1.25rem;font-weight:600">🛩️ Week ${weekNum}: <span style="background:#dc2626;color:#fafafa;padding:2px 8px">Captain's Log</span></h1>
  </div>
  <p style="margin:0 0 8px;line-height:1.5"><strong>This week:</strong></p>
  <p style="margin:0 0 4px;line-height:1.5">${a} applications.</p>
  <p style="margin:0 0 4px;line-height:1.5">${z} Interviews.</p>
  <p style="margin:0 0 12px;line-height:1.5">${w} Rejections.</p>
  <p style="margin:16px 0 12px;line-height:1.5">Total applications: ${y}</p>
  <p style="margin:16px 0">${loginButton}</p>
  <p style="margin:24px 0 0;line-height:1.5">Talk soon.<br>-W.W.</p>
  <p style="margin:16px 0 0;color:#fafafa;font-weight:600">P.S. ${escapeHtml(ps)}</p>
</div>
</body></html>`;
  }

  app.get("/api/cron/captains-log", validateCronSecret, async (req, res) => {
    try {
      await runCaptainsLog(req, res);
    } catch (err: any) {
      console.error("[cron] captains-log error:", err);
      res.status(500).json({ error: err?.message ?? "Captains log failed" });
    }
  });
  app.post("/api/cron/captains-log", validateCronSecret, async (req, res) => {
    try {
      await runCaptainsLog(req, res);
    } catch (err: any) {
      console.error("[cron] captains-log error:", err);
      res.status(500).json({ error: err?.message ?? "Captains log failed" });
    }
  });

  app.get("/api/admin/captains-log-preview", isSupabaseAuthenticated, async (req, res) => {
    if (!isAdmin(req)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const sampleStats = {
      applicationsThisWeek: 5,
      totalApplications: 42,
      interviews: 3,
      rejections: 12,
    };
    const loginButton = `<a href="#" style="display:inline-block;background:#dc2626;color:#fafafa;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;margin:12px 0">Go to hub</a>`;
    const firstHtml = buildCaptainsLogFirstEmailHtml(1, sampleStats, "client@example.com", loginButton);
    const recurringHtml = buildCaptainsLogRecurringEmailHtml(sampleStats, 3, "client@example.com", loginButton);
    res.json({ first: firstHtml, recurring: recurringHtml });
  });

  const CAPTAINS_LOG_SAMPLE_INBOX = "wyedoyoudothis@gmail.com";

  app.post("/api/admin/captains-log-send-test", isSupabaseAuthenticated, async (req, res) => {
    if (!isAdmin(req)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    try {
      const sampleStats = {
        applicationsThisWeek: 5,
        totalApplications: 42,
        interviews: 3,
        rejections: 12,
      };
      const loginButton = `<a href="https://jumpseathub.com" style="display:inline-block;background:#dc2626;color:#fafafa;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;margin:12px 0">Go to hub</a>`;
      const firstHtml = buildCaptainsLogFirstEmailHtml(1, sampleStats, "client@example.com", loginButton);
      const recurringHtml = buildCaptainsLogRecurringEmailHtml(sampleStats, 3, "client@example.com", loginButton);
      await sendEmail(CAPTAINS_LOG_SAMPLE_INBOX, "🛩️ Week 1: Captain's Log (sample – first email)", firstHtml);
      await sendEmail(CAPTAINS_LOG_SAMPLE_INBOX, "🛩️ Week 3: Captain's Log (sample – recurring)", recurringHtml);
      res.json({ ok: true, sentTo: CAPTAINS_LOG_SAMPLE_INBOX });
    } catch (e: any) {
      console.error("[captains-log] send-test error:", e);
      res.status(500).json({ error: e?.message ?? "Failed to send sample emails" });
    }
  });

  app.post(
    "/api/admin/send-prep-doc-email",
    isSupabaseAuthenticated,
    async (req, res) => {
      if (!isAdmin(req)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      try {
        const {
          clientId,
          applicationId,
          subject,
          message,
        }: {
          clientId: string;
          applicationId: string;
          subject?: string;
          message?: string;
        } = req.body || {};

        if (!clientId || !applicationId) {
          return res.status(400).json({ error: "clientId and applicationId are required" });
        }

        const [client, application, interview] = await Promise.all([
          storage.getClient(clientId),
          storage.getApplication(applicationId),
          storage.getInterviewByApplicationId(applicationId),
        ]);

        if (!client) return res.status(404).json({ error: "Client not found" });
        if (!application) return res.status(404).json({ error: "Application not found" });
        if (!interview) return res.status(404).json({ error: "Interview not found" });

        if (interview.prep_doc_email_sent_at) {
          return res.json({ ok: true, alreadySent: true });
        }

        const sendTo = (client.contact_email || "").trim();
        if (!sendTo) {
          return res.status(400).json({ error: "Client contact_email is missing" });
        }

        const baseUrl = process.env.PUBLIC_APP_URL || "https://jumpseathub.com";
        let magicLink = `${baseUrl}/client/interviews`;
        try {
          const { data } = await supabase.auth.admin.generateLink({
            type: "magiclink",
            email: client.email,
            options: { redirectTo: `${baseUrl}/client/interviews` },
          });
          const link =
            (data as any)?.properties?.action_link ?? (data as any)?.action_link;
          if (link) magicLink = link;
        } catch (e) {
          console.warn("[prep-doc-email] generateLink failed for", client.email, e);
        }

        const loginButton = `<a href="${escapeHtml(
          magicLink,
        )}" style="display:inline-block;background:#dc2626;color:#fafafa;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;margin:12px 0">Go to hub</a>`;

        const companyTrim = (application.company_name || "").trim();
        const defaultSubject = companyTrim
          ? `New Interview @ ${companyTrim}!`
          : `New Interview!`;
        const subjectLine = (subject || "").trim() || defaultSubject;
        const defaultIntro = buildPrepDocOpeningLine(
          application.job_title,
          application.company_name,
        );
        const introLine = (message || "").trim() || defaultIntro;

        const html = buildPrepDocReadyEmailHtml({
          introLine,
          loginButton,
        });

        await sendEmail(sendTo, subjectLine, html);

        await storage.markInterviewPrepDocEmailSent(interview.id);
        res.json({ ok: true });
      } catch (e: any) {
        console.error("[prep-doc-email] send error:", e);
        res.status(500).json({ error: e?.message ?? "Failed to send prep doc email" });
      }
    },
  );

  // Client routes (protected with Supabase auth)
  app.get("/api/clients", isSupabaseAuthenticated, async (req, res) => {
    try {
      const clients = await storage.getClients();
      const payload = isAdmin(req)
        ? clients
        : clients.map((c) => stripContactEmail(c as unknown as Record<string, unknown>));
      res.json(payload);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      const payload = isAdmin(req)
        ? client
        : stripContactEmail(client as unknown as Record<string, unknown>);
      res.json(payload);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = insertClientSchema.parse(req.body);

      // Generate a random password and create Supabase auth user first
      const generatedPassword = crypto
        .randomBytes(8)
        .toString("base64")
        .slice(0, 12);
      console.log(
        `[DEBUG] Creating applier ${validatedData.email} with password: ${generatedPassword}`,
      );
      const { data: authData, error: authError } =
        await supabase.auth.admin.createUser({
          email: validatedData.email,
          password: generatedPassword,
          email_confirm: true,
          user_metadata: {
            first_name: validatedData.first_name,
            last_name: validatedData.last_name,
          },
        });

      if (authError) {
        console.error(
          `[auth] Failed to create Supabase user for client ${validatedData.email}:`,
          authError.message,
        );
        return res.status(500).json({
          error: `Failed to create auth account: ${authError.message}`,
        });
      }

      console.log(
        `[auth] Created Supabase user for client: ${validatedData.email}`,
      );

      // Now create the client record - rollback auth user if this fails
      let client;
      try {
        // IMPORTANT: Set client.id to match auth user ID for RLS policies
        client = await storage.createClient({
          ...validatedData,
          id: authData.user.id,
        });
      } catch (dbError) {
        // Rollback: delete the Supabase auth user since DB insert failed
        console.error(
          `[auth] DB insert failed for client ${validatedData.email}, rolling back auth user`,
        );
        if (authData.user) {
          await supabase.auth.admin.deleteUser(authData.user.id);
          console.log(
            `[auth] Rolled back Supabase user for client: ${validatedData.email}`,
          );
        }
        throw dbError;
      }

      // Return the client with the generated password (so admin can share it)
      res.status(201).json({ ...client, generatedPassword });
    } catch (error) {
      console.error("Error creating client:", error);
      res.status(400).json({ error: "Failed to create client" });
    }
  });

  app.patch("/api/clients/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = updateClientSchema.parse(req.body);

      if (validatedData.status === "applying") {
        const existing = await storage.getClient(req.params.id);
        if (existing && !existing.first_application_date) {
          const nowIso = new Date().toISOString();
          validatedData.first_application_date = nowIso;
          if (!existing.created_at) {
            validatedData.created_at = nowIso.slice(0, 10);
          }
        }
      }

      const client = await storage.updateClient(req.params.id, validatedData);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      res.json(client);
    } catch (error) {
      console.error("Error updating client:", error);
      res.status(400).json({ error: "Failed to update client" });
    }
  });
  app.delete("/api/clients/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const clientId = req.params.id;

      // Delete related records first (foreign key constraints)
      const { error: appsError } = await supabase
        .from("applications")
        .delete()
        .eq("client_id", clientId);
      if (appsError) console.error("Error deleting applications:", appsError);

      const { error: interviewsError } = await supabase
        .from("interviews")
        .delete()
        .eq("client_id", clientId);
      if (interviewsError)
        console.error("Error deleting interviews:", interviewsError);

      const { error: jobsError } = await supabase
        .from("jobs")
        .delete()
        .eq("client_id", clientId);
      if (jobsError) console.error("Error deleting jobs:", jobsError);

      const { error: earningsError } = await supabase
        .from("applier_earnings")
        .delete()
        .eq("client_id", clientId);
      if (earningsError)
        console.error("Error deleting earnings:", earningsError);

      const { error: docsError } = await supabase
        .from("client_documents")
        .delete()
        .eq("client_id", clientId);
      if (docsError) console.error("Error deleting documents:", docsError);

      const { error: samplesError } = await supabase
        .from("job_criteria_samples")
        .delete()
        .eq("client_id", clientId);
      if (samplesError)
        console.error("Error deleting job samples:", samplesError);

      const { error: clientError } = await supabase
        .from("clients")
        .delete()
        .eq("id", clientId);

      if (clientError) {
        console.error("Error deleting client:", clientError);
        return res.status(500).json({ error: "Failed to delete client" });
      }

      // Delete Supabase auth user (client ID = auth user ID)
      const { error: authError } =
        await supabase.auth.admin.deleteUser(clientId);
      if (authError) {
        console.error("Error deleting client auth user:", authError);
      }

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ error: "Failed to delete client" });
    }
  });
  // Application routes
  app.get("/api/applications", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { client_id, applier_id, page, limit, search } = req.query;

      if (client_id) {
        const pageNum = page ? parseInt(page as string, 10) : 1;
        const limitNum = limit ? parseInt(limit as string, 10) : 50;
        const result = await storage.getApplicationsByClient(
          client_id as string,
          {
            page: pageNum,
            limit: limitNum,
            search: search as string | undefined,
            applierId: applier_id as string | undefined,
          },
        );
        res.json({ data: result.data, total: result.total, interviews: result.interviews, offers: result.offers, page: pageNum, limit: limitNum });
      } else {
        // Admin (no client_id): paginated — never load entire applications table in one response
        const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
        const limitNum = Math.min(
          100,
          Math.max(1, parseInt(limit as string, 10) || 100),
        );
        const applierFilter =
          typeof applier_id === "string" && applier_id.length > 0
            ? applier_id
            : undefined;
        const searchTrimmed =
          typeof search === "string" ? search.trim().slice(0, 120) : "";
        const result = await storage.getApplicationsAdminPaginated({
          page: pageNum,
          limit: limitNum,
          applierId: applierFilter,
          search: searchTrimmed || undefined,
        });
        res.json({
          data: result.data,
          total: result.total,
          scope_total: result.scope_total,
          interviews: result.interviews,
          offers: result.offers,
          applied: result.applied,
          page: pageNum,
          limit: limitNum,
        });
      }
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  app.post("/api/applications", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = insertApplicationSchema.parse(req.body);
      const application = await storage.createApplication(validatedData);
      res.status(201).json(application);
    } catch (error) {
      console.error("Error creating application:", error);
      res.status(400).json({ error: "Failed to create application" });
    }
  });

  // Manual LinkedIn application entry (for appliers)
  app.post(
    "/api/applications/manual-linkedin",
    isSupabaseAuthenticated,
    submitManualApplication,
  );

  app.patch(
    "/api/applications/:id",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const updates = req.body;

        // Get the current application to check status change
        const currentApp = await storage.getApplication(req.params.id);
        if (!currentApp) {
          return res.status(404).json({ error: "Application not found" });
        }

        if (updates.status && updates.status !== currentApp.status) {
          updates.status_updated_at = new Date().toISOString();
        }

        const markPrepReviewed = updates.mark_prep_reviewed === true;
        delete updates.mark_prep_reviewed;
        if (markPrepReviewed) {
          updates.prep_doc_reviewed_at = new Date().toISOString();
        }

        const updated = await storage.updateApplication(req.params.id, updates);
        if (!updated) {
          return res
            .status(404)
            .json({ error: "Failed to update application" });
        }

        if (markPrepReviewed) {
          try {
            const interview = await storage.getInterviewByApplicationId(
              req.params.id,
            );
            if (interview) {
              await storage.updateInterview(interview.id, {
                prep_doc_status: "complete",
              });
            }
          } catch (err) {
            console.error("[PrepDoc] Failed to mark interview complete:", err);
          }
        }

        // When status changes to Interview: create interview record + award bonus
        if (
          updates.status?.toLowerCase() === "interview" &&
          currentApp.status?.toLowerCase() !== "interview"
        ) {
          try {
            const today = new Date().toISOString().split("T")[0];

            // Create interview record
            await storage.createInterview({
              application_id: req.params.id, // Required!
              client_id: currentApp.client_id,
              company_name: currentApp.company_name,
              job_title: currentApp.job_title,
              interview_datetime: new Date().toISOString(),
              interview_type: "Phone",
              prep_doc_status: "pending",
            });
            console.log(
              `[Interview] Created interview record for ${currentApp.company_name}`,
            );

            schedulePrepDocGeneration(req.params.id);

            // Award interview bonus
            await storage.createApplierEarning({
              applier_id: currentApp.applier_id,
              client_id: currentApp.client_id,
              earnings_type: "interview_bonus",
              amount: 25,
              earned_date: today,
              payment_status: "pending",
              notes: `Interview for ${currentApp.job_title} at ${currentApp.company_name}`,
            });
            console.log(
              `[Earnings] Awarded $25 interview bonus to applier ${currentApp.applier_id}`,
            );
          } catch (bonusError) {
            console.error("Error creating interview/bonus:", bonusError);
          }
        }

        // When status changes to Offer: award placement bonus to this applier
        if (
          updates.status?.toLowerCase() === "offer" &&
          currentApp.status?.toLowerCase() !== "offer"
        ) {
          try {
            const today = new Date().toISOString().split("T")[0];

            // Check for existing placement bonus on this application to prevent duplicates
            const existingEarnings = await storage.getEarningsByClient(
              currentApp.client_id,
            );
            const alreadyHasBonus = existingEarnings.some(
              (e) =>
                e.earnings_type === "placement_bonus" &&
                e.applier_id === currentApp.applier_id &&
                e.notes?.includes(currentApp.company_name),
            );

            if (!alreadyHasBonus) {
              await storage.createApplierEarning({
                applier_id: currentApp.applier_id,
                client_id: currentApp.client_id,
                earnings_type: "placement_bonus",
                amount: 250,
                earned_date: today,
                payment_status: "pending",
                notes: `Placement bonus for ${currentApp.job_title} at ${currentApp.company_name}`,
              });
              console.log(
                `[Earnings] Awarded $250 placement bonus to applier ${currentApp.applier_id} for ${currentApp.company_name}`,
              );
            }
          } catch (bonusError) {
            console.error("Error creating placement bonus:", bonusError);
          }
        }

        res.json(updated);
      } catch (error) {
        console.error("Error updating application:", error);
        res.status(400).json({ error: "Failed to update application" });
      }
    },
  );
  app.get(
    "/api/applications/pending-prep-review",
    isSupabaseAuthenticated,
    async (_req, res) => {
      try {
        const applications = await storage.getApplicationsPendingPrepReview();
        res.json(applications);
      } catch (error) {
        console.error("Error fetching pending prep review:", error);
        res.status(500).json({ error: "Failed to fetch pending prep review" });
      }
    },
  );

  app.post(
    "/api/applications/:id/generate-prep",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { jd_text } = req.body;
        const applicationId = req.params.id;

        const result = await generatePrepDocForApplication(
          applicationId,
          jd_text,
        );
        if (!result.ok) {
          const status =
            result.error === "Application not found" ||
            result.error === "Client not found"
              ? 404
              : result.error.includes("job description")
                ? 400
                : 500;
          return res.status(status).json({ error: result.error });
        }

        res.json({ success: true, prep_doc: result.prep_doc });
      } catch (error) {
        console.error("[PrepDoc] Error:", error);
        res.status(500).json({ error: "Failed to generate prep doc" });
      }
    },
  );

  // Interview routes
  app.get("/api/interviews", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { client_id } = req.query;

      const interviews = client_id
        ? await storage.getInterviewsByClient(client_id as string)
        : await storage.getInterviews();

      res.json(interviews);
    } catch (error) {
      console.error("Error fetching interviews:", error);
      res.status(500).json({ error: "Failed to fetch interviews" });
    }
  });

  app.post("/api/interviews", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = insertInterviewSchema.parse(req.body);
      const interview = await storage.createInterview(validatedData);

      // Create interview bonus earning
      try {
        const today = new Date().toISOString().split("T")[0];

        // Find the most recent application for this client to get the applier_id
        const { data: applications } = await storage.getApplicationsByClient(
          validatedData.client_id,
        );
        const recentApplication = applications[0];

        if (recentApplication?.applier_id) {
          await storage.createApplierEarning({
            applier_id: recentApplication.applier_id,
            client_id: validatedData.client_id,
            earnings_type: "interview_bonus",
            amount: 25,
            interview_id: interview.id,
            earned_date: today,
            payment_status: "pending",
            notes: `Interview scheduled for ${validatedData.company_name || "unknown company"}`,
          });
        }
      } catch (bonusError) {
        console.error("Error creating interview bonus:", bonusError);
        // Don't fail the interview creation if bonus fails
      }

      res.status(201).json(interview);
    } catch (error) {
      console.error("Error creating interview:", error);
      res.status(400).json({ error: "Failed to create interview" });
    }
  });

  // Job routes
  app.get("/api/jobs", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { client_id } = req.query;

      const jobs = client_id
        ? await storage.getJobsByClient(client_id as string)
        : await storage.getJobs();

      res.json(jobs);
    } catch (error) {
      console.error("Error fetching jobs:", error);
      res.status(500).json({ error: "Failed to fetch jobs" });
    }
  });

  // ========================================
  // Feed API Integration - New endpoints
  // ========================================
  // GET /api/queue-jobs - Fetch queue from Feed API
  app.get("/api/queue-jobs", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { applier_id } = req.query;

      if (!applier_id) {
        return res.status(400).json({ error: "applier_id is required" });
      }

      const feedJobs = await feedApi.getApplierQueue(applier_id as string);
      const jobs = feedApi.toDisplayJobs(
        feedJobs,
        undefined,
        applier_id as string,
      );

      // Sort by posted_date (newest first)
      jobs.sort((a, b) => {
        if (!a.posted_date && !b.posted_date) return 0;
        if (!a.posted_date) return 1;
        if (!b.posted_date) return -1;
        return (
          new Date(b.posted_date).getTime() - new Date(a.posted_date).getTime()
        );
      });

      res.json(jobs);
    } catch (error) {
      console.error("[Queue] Error fetching queue jobs:", error);
      res.status(500).json({ error: "Failed to fetch queue jobs" });
    }
  });

  // Apply to job via Feed API
  app.post("/api/apply-job", isSupabaseAuthenticated, submitFeedApplication);

  // Flag job via Feed API
  app.post("/api/flag-job", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { applier_id, job_id, comment } = req.body;

      if (!applier_id || !job_id || !comment?.trim()) {
        return res
          .status(400)
          .json({ error: "applier_id, job_id, and comment are required" });
      }

      // Flag in the Feed API
      await setJobFlag(applier_id, job_id, comment.trim());

      res.json({ success: true });
    } catch (error) {
      console.error("Error flagging job:", error);
      res.status(500).json({ error: "Failed to flag job" });
    }
  });

  // Get all flagged jobs (admin view) via Feed API
  app.get(
    "/api/feed-flagged-jobs",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const includeResolved = req.query.include_resolved === "true";
        console.log(
          "[Admin] Fetching flagged jobs, includeResolved:",
          includeResolved,
        );

        const flaggedJobs = await getAdminFlaggedJobs(includeResolved);
        console.log("[Admin] Got flagged jobs:", flaggedJobs?.length || 0);

        // Transform Feed API format to Hub frontend format
        const transformed = (flaggedJobs || []).map((flag: any) => {
          const jobData = flag.job_data_points?.[0] || {};
          return {
            job_id: flag.canonical_job_id,
            applier_id: flag.applier_id,
            client_id: null, // Not provided by Feed API
            flagged_at: flag.flagged_created_at,
            comment: flag.comment,
            resolved: flag.status === "resolved",
            resolved_at: flag.resolved_at,
            resolved_by: null, // Not provided by Feed API
            resolution_note: flag.resolution_note,
            // Denormalized job data for display
            job_title: jobData.title || "Unknown Title",
            company_name: jobData.company || "Unknown Company",
            job_url: jobData.apply_url || jobData.source_url || "",
          };
        });

        console.log(
          "[Admin] Transformed flagged jobs:",
          transformed?.length || 0,
        );
        res.json(transformed);
      } catch (error) {
        console.error("Error fetching flagged jobs:", error);
        res.status(500).json({
          error: "Failed to fetch flagged jobs",
          details: String(error),
        });
      }
    },
  );

  // Resolve flagged job via Feed API
  app.post("/api/resolve-flag", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { applier_id, job_id, resolved_by, resolution_note } = req.body;

      if (!applier_id || !job_id || !resolved_by) {
        return res.status(400).json({
          error: "applier_id, job_id, and resolved_by are required",
        });
      }

      await setJobFlagResolved(
        applier_id,
        job_id,
        resolved_by,
        resolution_note || "",
      );

      res.json({ success: true, message: "Flag resolved successfully" });
    } catch (error) {
      console.error("[Admin] Error resolving flag:", error);
      res.status(500).json({ error: "Failed to resolve flag" });
    }
  });

  // Job Feed Sync routes
  app.post(
    "/api/jobs/sync/:clientId",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { clientId } = req.params;
        const { syncJobsForClient } = await import("./jobFeedSync");

        console.log(`[API] Starting job sync for client ${clientId}`);
        const result = await syncJobsForClient(clientId);

        res.json({
          success: true,
          message: `Sync complete. Added: ${result.added}, Skipped: ${result.skipped}`,
          ...result,
        });
      } catch (error) {
        console.error("Error syncing jobs:", error);
        res.status(500).json({
          error: "Failed to sync jobs",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  app.post("/api/jobs/sync-all", validateExternalApiKey, async (req, res) => {
    try {
      const { syncJobsForAllClients } = await import("./jobFeedSync");

      console.log(`[API] Starting job sync for all clients`);
      const results = await syncJobsForAllClients();

      const totals = Object.values(results).reduce(
        (acc, r) => ({
          added: acc.added + r.added,
          skipped: acc.skipped + r.skipped,
          errors: acc.errors + r.errors.length,
        }),
        { added: 0, skipped: 0, errors: 0 },
      );

      res.json({
        success: true,
        message: `Sync complete. Total added: ${totals.added}, Skipped: ${totals.skipped}, Errors: ${totals.errors}`,
        totals,
        results,
      });
    } catch (error) {
      console.error("Error syncing all jobs:", error);
      res.status(500).json({
        error: "Failed to sync jobs",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Applier routes
  app.get("/api/appliers", isSupabaseAuthenticated, async (req, res) => {
    try {
      const appliers = await storage.getAppliers();
      res.json(appliers);
    } catch (error) {
      console.error("Error fetching appliers:", error);
      res.status(500).json({ error: "Failed to fetch appliers" });
    }
  });

  app.get("/api/appliers/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const applier = await storage.getApplier(req.params.id);
      if (!applier) {
        return res.status(404).json({ error: "Applier not found" });
      }
      res.json(applier);
    } catch (error) {
      console.error("Error fetching applier:", error);
      res.status(500).json({ error: "Failed to fetch applier" });
    }
  });

  app.post("/api/appliers", isSupabaseAuthenticated, async (req, res) => {
    try {
      console.log(
        "Creating applier with data:",
        JSON.stringify(req.body, null, 2),
      );
      const validatedData = insertApplierSchema.parse(req.body);
      console.log("Validated data:", JSON.stringify(validatedData, null, 2));

      // Generate a random password and create Supabase auth user first
      const generatedPassword = crypto
        .randomBytes(8)
        .toString("base64")
        .slice(0, 12);
      const { data: authData, error: authError } =
        await supabase.auth.admin.createUser({
          email: validatedData.email,
          password: generatedPassword,
          email_confirm: true,
          user_metadata: {
            first_name: validatedData.first_name,
            last_name: validatedData.last_name,
          },
        });

      if (authError) {
        console.error(
          `[auth] Failed to create Supabase user for applier ${validatedData.email}:`,
          authError.message,
        );
        return res.status(500).json({
          error: `Failed to create auth account: ${authError.message}`,
        });
      }

      console.log(
        `[auth] Created Supabase user for applier: ${validatedData.email}`,
      );

      // Now create the applier record - rollback auth user if this fails
      let applier;
      try {
        // IMPORTANT: Set applier.id to match auth user ID for RLS policies
        applier = await storage.createApplier({
          ...validatedData,
          id: authData.user.id,
        });
      } catch (dbError) {
        // Rollback: delete the Supabase auth user since DB insert failed
        console.error(
          `[auth] DB insert failed for applier ${validatedData.email}, rolling back auth user`,
        );
        if (authData.user) {
          await supabase.auth.admin.deleteUser(authData.user.id);
          console.log(
            `[auth] Rolled back Supabase user for applier: ${validatedData.email}`,
          );
        }
        throw dbError;
      }
      console.log("Created applier:", JSON.stringify(applier, null, 2));

      // Update assigned clients to set their applier_id
      if (
        validatedData.assigned_client_ids &&
        validatedData.assigned_client_ids.length > 0
      ) {
        for (const clientId of validatedData.assigned_client_ids) {
          try {
            await storage.updateClient(clientId, { applier_id: applier.id });
            console.log(`[applier] Set applier_id on client ${clientId}`);
          } catch (updateError) {
            console.error(
              `[applier] Failed to update applier_id on client ${clientId}:`,
              updateError,
            );
          }
        }
      }

      // Return the applier with the generated password (so admin can share it)
      res.status(201).json({ ...applier, generatedPassword });
    } catch (error: any) {
      console.error("Error creating applier:", error.message || error);
      console.error(
        "Full error:",
        JSON.stringify(error, Object.getOwnPropertyNames(error), 2),
      );
      res.status(400).json({ error: "Failed to create applier" });
    }
  });

  app.patch("/api/appliers/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = updateApplierSchema.parse(req.body);
      const applierId = req.params.id;

      // Sanitize empty strings to null to avoid unique constraint violations
      const sanitizedData = Object.fromEntries(
        Object.entries(validatedData).map(([key, value]) => [
          key,
          value === "" ? null : value,
        ]),
      );

      // Get old applier data to compare assigned_client_ids
      const oldApplier = await storage.getApplier(applierId);
      const oldClientIds = oldApplier?.assigned_client_ids || [];
      const newClientIds =
        (sanitizedData.assigned_client_ids as string[] | undefined) || [];

      const applier = await storage.updateApplier(applierId, sanitizedData);
      if (!applier) {
        return res.status(404).json({ error: "Applier not found" });
      }

      // Sync applier_id on clients when assigned_client_ids changes
      if (sanitizedData.assigned_client_ids !== undefined) {
        // Remove applier_id from clients that are no longer assigned
        const removedClients = oldClientIds.filter(
          (id) => !newClientIds.includes(id),
        );
        for (const clientId of removedClients) {
          try {
            await storage.updateClient(clientId, { applier_id: null });
            console.log(`[applier] Removed applier_id from client ${clientId}`);
          } catch (updateError) {
            console.error(
              `[applier] Failed to remove applier_id from client ${clientId}:`,
              updateError,
            );
          }
        }

        // Set applier_id on newly assigned clients
        const addedClients = newClientIds.filter(
          (id) => !oldClientIds.includes(id),
        );
        for (const clientId of addedClients) {
          try {
            await storage.updateClient(clientId, { applier_id: applierId });
            console.log(`[applier] Set applier_id on client ${clientId}`);
          } catch (updateError) {
            console.error(
              `[applier] Failed to set applier_id on client ${clientId}:`,
              updateError,
            );
          }
        }
      }

      res.json(applier);
    } catch (error: any) {
      console.error("Error updating applier:", error);
      const message =
        error?.message ||
        (error?.errors?.[0]?.message) ||
        "Failed to update applier";
      res.status(400).json({ error: message });
    }
  });

  app.delete("/api/appliers/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const applierId = req.params.id;

      // Delete related records first (foreign key constraints)
      const { error: earningsError } = await supabase
        .from("applier_earnings")
        .delete()
        .eq("applier_id", applierId);
      if (earningsError)
        console.error("Error deleting applier earnings:", earningsError);

      const { error: sessionsError } = await supabase
        .from("applier_job_sessions")
        .delete()
        .eq("applier_id", applierId);
      if (sessionsError)
        console.error("Error deleting applier sessions:", sessionsError);

      const { error: notificationsError } = await supabase
        .from("applier_notifications")
        .delete()
        .eq("applier_id", applierId);
      if (notificationsError)
        console.error(
          "Error deleting applier notifications:",
          notificationsError,
        );

      // Clear applier_id from any assigned clients
      const { error: clientsError } = await supabase
        .from("clients")
        .update({ applier_id: null })
        .eq("applier_id", applierId);
      if (clientsError)
        console.error("Error clearing applier from clients:", clientsError);

      // Delete trainee record if exists
      const { error: traineeError } = await supabase
        .from("trainees")
        .delete()
        .eq("id", applierId);
      if (traineeError)
        console.error("Error deleting trainee record:", traineeError);

      // Delete applier record
      await storage.deleteApplier(applierId);

      // Delete Supabase auth user
      const { error: authError } =
        await supabase.auth.admin.deleteUser(applierId);
      if (authError) {
        console.error("Error deleting applier auth user:", authError);
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting applier:", error);
      res.status(500).json({ error: "Failed to delete applier" });
    }
  });

  // ========================================
  // TRAINEE ROUTES
  // ========================================

  // Create trainee (admin) - creates Supabase auth user + trainees record
  app.post("/api/trainees", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = insertTraineeSchema.parse(req.body);

      // Generate a random password
      const generatedPassword = crypto
        .randomBytes(8)
        .toString("base64")
        .slice(0, 12);

      // Create Supabase auth user
      const { data: authData, error: authError } =
        await supabase.auth.admin.createUser({
          email: validatedData.email,
          password: generatedPassword,
          email_confirm: true,
          user_metadata: {
            first_name: validatedData.first_name,
            last_name: validatedData.last_name,
          },
        });

      if (authError) {
        console.error(
          `[trainee] Failed to create Supabase user: ${authError.message}`,
        );
        return res.status(500).json({
          error: `Failed to create auth account: ${authError.message}`,
        });
      }

      // Create trainee record
      let trainee;
      try {
        trainee = await storage.createTrainee({
          ...validatedData,
          id: authData.user.id,
        });
      } catch (dbError) {
        // Rollback auth user if DB insert fails
        console.error(`[trainee] DB insert failed, rolling back auth user`);
        await supabase.auth.admin.deleteUser(authData.user.id);
        throw dbError;
      }

      console.log(
        `[trainee] Created trainee ${validatedData.email} with password: ${generatedPassword}`,
      );

      res.status(201).json({ trainee, generatedPassword });
    } catch (error) {
      console.error("Error creating trainee:", error);
      res.status(400).json({ error: "Failed to create trainee" });
    }
  });

  // List all trainees (admin)
  app.get("/api/trainees", isSupabaseAuthenticated, async (req, res) => {
    try {
      const trainees = await storage.getTrainees();
      res.json(trainees);
    } catch (error) {
      console.error("Error fetching trainees:", error);
      res.status(500).json({ error: "Failed to fetch trainees" });
    }
  });

  // Get trainee + progress (admin)
  app.get("/api/trainees/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const trainee = await storage.getTrainee(req.params.id);
      if (!trainee) {
        return res.status(404).json({ error: "Trainee not found" });
      }
      const progress = await storage.getTrainingProgress(req.params.id);
      res.json({ ...trainee, progress });
    } catch (error) {
      console.error("Error fetching trainee:", error);
      res.status(500).json({ error: "Failed to fetch trainee" });
    }
  });

  // Send an email to a specific trainee from the connected Gmail account
  app.post(
    "/api/trainees/:id/send-email",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { subject, body } = req.body;
        const traineeId = req.params.id;

        if (!subject || !body) {
          return res
            .status(400)
            .json({ error: "subject and body are required" });
        }

        const trainee = await storage.getTrainee(traineeId);
        if (!trainee) {
          return res.status(404).json({ error: "Trainee not found" });
        }

        await sendEmail(
          trainee.email,
          subject,
          body,
        );

        console.log(
          `[trainee-email] Sent email to trainee ${trainee.email} (${traineeId})`,
        );
        res.json({ success: true });
      } catch (error: any) {
        console.error("[trainee-email] Failed to send email:", error);
        res.status(500).json({
          error:
            error?.message ||
            "Failed to send email. Gmail may not be configured.",
        });
      }
    },
  );

  // Update trainee (admin)
  app.patch("/api/trainees/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const validatedData = updateTraineeSchema.parse(req.body);
      const trainee = await storage.updateTrainee(req.params.id, validatedData);
      if (!trainee) {
        return res.status(404).json({ error: "Trainee not found" });
      }

      // Cascade name changes to appliers table and Supabase auth
      if (validatedData.first_name || validatedData.last_name) {
        const nameUpdates: Record<string, string> = {};
        if (validatedData.first_name)
          nameUpdates.first_name = validatedData.first_name;
        if (validatedData.last_name)
          nameUpdates.last_name = validatedData.last_name;

        // Update applier record if it exists
        const { error: applierError } = await supabase
          .from("appliers")
          .update(nameUpdates)
          .eq("id", req.params.id);
        if (applierError && applierError.code !== "PGRST116") {
          console.error(
            "[trainee] Failed to cascade name to applier:",
            applierError,
          );
        }

        // Update Supabase auth user metadata
        const { error: authError } = await supabase.auth.admin.updateUserById(
          req.params.id,
          { user_metadata: nameUpdates },
        );
        if (authError) {
          console.error("[trainee] Failed to cascade name to auth:", authError);
        }
      }

      res.json(trainee);
    } catch (error) {
      console.error("Error updating trainee:", error);
      res.status(400).json({ error: "Failed to update trainee" });
    }
  });

  // Hard-delete trainee (training status trash can)
  app.delete("/api/trainees/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const trainee = await storage.getTrainee(req.params.id);
      if (!trainee) {
        return res.status(404).json({ error: "Trainee not found" });
      }

      // Delete applier record if exists
      try {
        await storage.deleteApplier(req.params.id);
      } catch (e) {
        console.error("[trainee] Failed to delete applier:", e);
      }

      // Delete trainee record
      await storage.deleteTrainee(req.params.id);

      // Delete Supabase auth user
      const { error: authError } = await supabase.auth.admin.deleteUser(
        req.params.id,
      );
      if (authError) {
        console.error("[trainee] Failed to delete auth user:", authError);
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting trainee:", error);
      res.status(500).json({ error: "Failed to delete trainee" });
    }
  });

  // Confirm trainee after trial (admin)
  app.post(
    "/api/trainees/:id/confirm",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const trainee = await storage.getTrainee(req.params.id);
        if (!trainee) {
          return res.status(404).json({ error: "Trainee not found" });
        }
        if (trainee.status !== "trial") {
          return res
            .status(400)
            .json({ error: "Can only confirm trainees in trial status" });
        }

        // 1. Update trainee status
        const updated = await storage.updateTrainee(req.params.id, {
          status: "confirmed",
        });

        // 2. Remove junior status from applier
        const { error: applierError } = await supabase
          .from("appliers")
          .update({ is_junior: false })
          .eq("id", req.params.id);

        if (applierError) {
          console.error(
            "[trainee] Failed to update applier junior status:",
            applierError,
          );
        }

        // 3. Send confirmation email
        try {
          await sendEmail(
            trainee.email,
            "You're Officially a Jumpseat Applier!",
            `<h2>Congratulations, ${trainee.first_name}!</h2>
            <p>Your trial week is complete and you've been confirmed as a full Jumpseat Applier.</p>
            <p>Please schedule a quick onboarding meeting with your admin so we can go over next steps:</p>
            <p><a href="${process.env.SCHEDULING_URL || "https://calendly.com/wyedoyoudothis/new-meeting"}">Schedule a Meeting</a></p>
            <p>Keep up the great work!</p>`,
          );
          console.log(`[trainee] Sent confirmation email to ${trainee.email}`);
        } catch (emailError) {
          console.error(
            "[trainee] Failed to send confirmation email:",
            emailError,
          );
        }

        res.json(updated);
      } catch (error) {
        console.error("Error confirming trainee:", error);
        res.status(500).json({ error: "Failed to confirm trainee" });
      }
    },
  );

  // Reject trainee after trial (admin)
  app.post(
    "/api/trainees/:id/reject",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const trainee = await storage.getTrainee(req.params.id);
        if (!trainee) {
          return res.status(404).json({ error: "Trainee not found" });
        }
        if (trainee.status !== "trial") {
          return res
            .status(400)
            .json({ error: "Can only reject trainees in trial status" });
        }

        // 1. Send rejection email before deleting
        try {
          await sendEmail(
            trainee.email,
            "Jumpseat Trial Update",
            `<p>Hi ${trainee.first_name},</p>
            <p>Thank you for completing the training and trial period.</p>
            <p>Unfortunately, your performance during the trial period wasn't quite where we needed it to be. We've decided not to move forward at this time.</p>
            <p>We appreciate the effort you put in. Wish you all the best.</p>
            <p>- W.W.</p>`,
          );
          console.log(`[trainee] Sent rejection email to ${trainee.email}`);
        } catch (emailError) {
          console.error(
            "[trainee] Failed to send rejection email:",
            emailError,
          );
        }

        // 2. Delete applier record
        try {
          await storage.deleteApplier(req.params.id);
        } catch (e) {
          console.error("[trainee] Failed to delete applier:", e);
        }

        // 3. Delete trainee record
        await storage.deleteTrainee(req.params.id);

        // 4. Delete Supabase auth user
        const { error: authError } = await supabase.auth.admin.deleteUser(
          req.params.id,
        );
        if (authError) {
          console.error("[trainee] Failed to delete auth user:", authError);
        }

        res.json({ success: true });
      } catch (error) {
        console.error("Error rejecting trainee:", error);
        res.status(500).json({ error: "Failed to reject trainee" });
      }
    },
  );

  // Get trial stats - 7-day app counts (admin)
  app.get(
    "/api/trainees/:id/trial-stats",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const trainee = await storage.getTrainee(req.params.id);
        if (!trainee) {
          return res.status(404).json({ error: "Trainee not found" });
        }

        const startDate = trainee.training_completed_at
          ? new Date(trainee.training_completed_at)
          : new Date();

        // Build 7 day tiles
        const days: { day: number; date: string; count: number }[] = [];
        for (let i = 0; i < 7; i++) {
          const dayStart = new Date(startDate);
          dayStart.setDate(dayStart.getDate() + i);
          dayStart.setHours(0, 0, 0, 0);

          const dayEnd = new Date(dayStart);
          dayEnd.setDate(dayEnd.getDate() + 1);

          // Query applications for this trainee (now an applier) for this day
          const { data, error } = await supabase
            .from("applications")
            .select("id")
            .eq("applier_id", req.params.id)
            .gte("created_at", dayStart.toISOString())
            .lt("created_at", dayEnd.toISOString());

          if (error) throw error;

          days.push({
            day: i + 1,
            date: dayStart.toISOString().split("T")[0],
            count: data?.length || 0,
          });
        }

        res.json({ days });
      } catch (error) {
        console.error("Error fetching trial stats:", error);
        res.status(500).json({ error: "Failed to fetch trial stats" });
      }
    },
  );

  // Record module completion (trainee - self)
  app.post(
    "/api/training-progress",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { trainee_id, module_number } = req.body;
        if (!trainee_id || !module_number) {
          return res
            .status(400)
            .json({ error: "trainee_id and module_number required" });
        }

        const record = await storage.recordModuleCompletion(
          trainee_id,
          module_number,
        );
        res.status(201).json(record);
      } catch (error) {
        console.error("Error recording module completion:", error);
        res.status(500).json({ error: "Failed to record module completion" });
      }
    },
  );

  // Get training progress (trainee - self)
  app.get(
    "/api/training-progress/:traineeId",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const progress = await storage.getTrainingProgress(
          req.params.traineeId,
        );
        res.json(progress);
      } catch (error) {
        console.error("Error fetching training progress:", error);
        res.status(500).json({ error: "Failed to fetch training progress" });
      }
    },
  );

  // Complete training - promote trainee to applier (trainee - self)
  app.post(
    "/api/trainees/:id/complete-training",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const traineeId = req.params.id;
        const trainee = await storage.getTrainee(traineeId);
        if (!trainee) {
          return res.status(404).json({ error: "Trainee not found" });
        }
        if (trainee.status !== "training") {
          return res.status(400).json({
            error: "Training already completed",
          });
        }

        // Verify all 5 visible modules [1, 2, 3, 6, 7] are completed
        const progress = await storage.getTrainingProgress(traineeId);
        const completedModules = new Set(progress.map((p) => p.module_number));
        const requiredModules = [1, 2, 3, 6, 7];
        const missing = requiredModules.filter((m) => !completedModules.has(m));
        if (missing.length > 0) {
          return res.status(400).json({
            error: `Modules not complete: ${missing.join(", ")}`,
          });
        }

        // 1. Create applier record with same auth user ID
        const applier = await storage.createApplier({
          first_name: trainee.first_name,
          last_name: trainee.last_name,
          email: trainee.email,
          role: "applier",
          status: "offline",
          is_active: true,
          is_junior: true,
          assigned_client_ids: trainee.assigned_client_id
            ? [trainee.assigned_client_id]
            : [],
        });

        // The applier was created with a new ID - we need to use the trainee's ID
        // Delete the auto-generated one and insert with the correct ID
        await supabase.from("appliers").delete().eq("id", applier.id);
        const trialEndsAt = new Date();
        trialEndsAt.setDate(trialEndsAt.getDate() + 7);
        const { data: correctApplier, error: applierError } = await supabase
          .from("appliers")
          .insert({
            id: traineeId,
            first_name: trainee.first_name,
            last_name: trainee.last_name,
            email: trainee.email,
            role: "applier",
            status: "offline",
            is_active: true,
            is_junior: true,
            trial_ends_at: trialEndsAt.toISOString(),
            wise_handle: req.body.wise_handle || null,
            assigned_client_ids: trainee.assigned_client_id
              ? [trainee.assigned_client_id]
              : [],
          })
          .select()
          .single();

        if (applierError) throw applierError;

        // 2. Link assigned client to new applier
        if (trainee.assigned_client_id) {
          try {
            await storage.updateClient(trainee.assigned_client_id, {
              applier_id: traineeId,
            });
            console.log(
              `[trainee] Linked client ${trainee.assigned_client_id} to new applier ${traineeId}`,
            );
          } catch (linkError) {
            console.error(`[trainee] Failed to link client: ${linkError}`);
          }
        }

        // 3. Update trainee status to "trial"
        await storage.updateTrainee(traineeId, {
          status: "trial",
          training_completed_at: new Date().toISOString(),
        });

        // 4. Send completion email
        try {
          await sendEmail(
            trainee.email,
            "Jumpseat Training Complete — Your Applier Credentials",
            `<h2>Congratulations, ${trainee.first_name}!</h2>
            <p>You've completed all training modules and are now a Jumpseat Applier.</p>

            <h3>Your Review Hub Login</h3>
            <p>Use the same email and password you used for training:</p>
            <ul>
              <li><strong>Email:</strong> ${trainee.email}</li>
              <li><strong>Review Hub:</strong> ${process.env.REVIEW_HUB_URL || "https://your-review-hub.com"}</li>
            </ul>

            <h3>Standard Operating Procedure</h3>
            <p><a href="https://scribehow.com/viewer/How_to_Review_Job_Applications_and_Answer_Screener_Questions__D5jj2AIbQ5q4wBZxJzmNRw?referrer=workspace">How to Review Job Applications and Answer Screener Questions</a></p>

            <p>Your trial week starts now. Apply to real jobs and your admin will review your progress.</p>
            <p>Good luck!</p>`,
          );
          console.log(`[trainee] Sent completion email to ${trainee.email}`);
        } catch (emailError) {
          console.error(
            "[trainee] Failed to send completion email:",
            emailError,
          );
          // Don't fail the promotion if email fails
        }

        res.json({
          success: true,
          applier: correctApplier,
          message: "Training complete! You are now an applier.",
        });
      } catch (error) {
        console.error("Error completing training:", error);
        res.status(500).json({ error: "Failed to complete training" });
      }
    },
  );

  // Client document routes
  app.get(
    "/api/clients/:clientId/documents",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const documents = await storage.getClientDocuments(req.params.clientId);
        res.json(documents);
      } catch (error) {
        console.error("Error fetching client documents:", error);
        res.status(500).json({ error: "Failed to fetch client documents" });
      }
    },
  );

  app.post(
    "/api/clients/:clientId/documents",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const validatedData = insertClientDocumentSchema.parse({
          ...req.body,
          client_id: req.params.clientId,
        });
        const document = await storage.createClientDocument(validatedData);
        res.status(201).json(document);
      } catch (error) {
        console.error("Error creating client document:", error);
        res.status(400).json({ error: "Failed to create client document" });
      }
    },
  );

  app.delete(
    "/api/clients/:clientId/documents/:documentType",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        await storage.deleteClientDocument(
          req.params.clientId,
          req.params.documentType,
        );
        res.status(204).send();
      } catch (error) {
        console.error("Error deleting client document:", error);
        res.status(500).json({ error: "Failed to delete client document" });
      }
    },
  );

  app.delete("/api/jobs/:jobId", isSupabaseAuthenticated, async (req, res) => {
    try {
      // Soft delete - mark as rejected instead of deleting
      const { error } = await supabase
        .from("jobs")
        .update({ status: "rejected" })
        .eq("id", req.params.jobId);

      if (error) throw error;
      res.status(204).send();
    } catch (error) {
      console.error("Error rejecting job:", error);
      res.status(500).json({ error: "Failed to reject job" });
    }
  });

  // Download client document from object storage
  app.get(
    "/api/clients/:clientId/documents/:documentType/download",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const documents = await storage.getClientDocuments(req.params.clientId);
        const doc = documents.find(
          (d) => d.document_type === req.params.documentType,
        );

        if (!doc) {
          return res.status(404).json({ error: "Document not found" });
        }

        // Use object storage service to stream the file with proper authentication
        const objectFile = await objectStorageService.getObjectEntityFile(
          doc.object_path,
        );

        // Set content disposition header for download with original filename
        res.set({
          "Content-Disposition": `attachment; filename="${doc.file_name}"`,
        });

        await objectStorageService.downloadObject(objectFile, res);
      } catch (error) {
        console.error("Error downloading client document:", error);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to download document" });
        }
      }
    },
  );

  // Job sample routes
  app.get(
    "/api/clients/:clientId/job-samples",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const samples = await storage.getJobSamples(req.params.clientId);
        res.json(samples);
      } catch (error) {
        console.error("Error fetching job samples:", error);
        res.status(500).json({ error: "Failed to fetch job samples" });
      }
    },
  );

  app.post(
    "/api/clients/:clientId/job-samples",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const validatedData = insertJobCriteriaSampleSchema.parse({
          ...req.body,
          client_id: req.params.clientId,
        });
        const sample = await storage.createJobSample(validatedData);
        res.status(201).json(sample);
      } catch (error) {
        console.error("Error creating job sample:", error);
        res.status(400).json({ error: "Failed to create job sample" });
      }
    },
  );

  app.post(
    "/api/clients/:clientId/job-samples/bulk",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { urls } = req.body;
        if (!Array.isArray(urls)) {
          return res.status(400).json({ error: "urls must be an array" });
        }

        const samples = [];
        for (const url of urls) {
          if (typeof url !== "string" || !url.trim()) continue;

          const sample = await storage.createJobSample({
            client_id: req.params.clientId,
            source_url: url.trim(),
            scrape_status: "pending",
          });
          samples.push(sample);
        }

        res.status(201).json(samples);
      } catch (error) {
        console.error("Error creating bulk job samples:", error);
        res.status(500).json({ error: "Failed to create job samples" });
      }
    },
  );

  app.patch(
    "/api/job-samples/:id",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const validatedData = updateJobCriteriaSampleSchema.parse(req.body);
        const sample = await storage.updateJobSample(
          req.params.id,
          validatedData,
        );
        if (!sample) {
          return res.status(404).json({ error: "Job sample not found" });
        }
        res.json(sample);
      } catch (error: any) {
        console.error("Error updating job sample:", error);
        if (error?.name === "ZodError") {
          return res
            .status(400)
            .json({ error: "Invalid update data", details: error.errors });
        }
        res.status(500).json({ error: "Failed to update job sample" });
      }
    },
  );

  app.delete(
    "/api/job-samples/:id",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        await storage.deleteJobSample(req.params.id);
        res.status(204).send();
      } catch (error) {
        console.error("Error deleting job sample:", error);
        res.status(500).json({ error: "Failed to delete job sample" });
      }
    },
  );

  app.post(
    "/api/job-samples/:id/scrape",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        if (!process.env.APIFY_API_TOKEN) {
          return res.status(500).json({
            error:
              "Apify API token not configured. Please add APIFY_API_TOKEN to environment secrets.",
          });
        }

        const sample = await storage.getJobSampleById(req.params.id);
        if (!sample) {
          return res.status(404).json({ error: "Job sample not found" });
        }

        const scrapedData = await scrapeJobUrl(sample.source_url);

        if (scrapedData) {
          await storage.updateJobSample(req.params.id, {
            title: scrapedData.title,
            company_name: scrapedData.company_name,
            location: scrapedData.location,
            is_remote: scrapedData.is_remote,
            job_type: scrapedData.job_type,
            description: scrapedData.description,
            required_skills: scrapedData.required_skills,
            experience_level: scrapedData.experience_level,
            apply_url: scrapedData.apply_url,
            salary_min: scrapedData.salary_min,
            salary_max: scrapedData.salary_max,
            company_logo_url: scrapedData.company_logo_url,
            raw_data: scrapedData.raw_data,
            scrape_status: "complete",
            scraped_at: new Date().toISOString(),
          });
          const updatedSample = await storage.getJobSampleById(req.params.id);
          const { raw_data, ...safeResponse } = updatedSample || {};
          res.json(safeResponse);
        } else {
          await storage.updateJobSample(req.params.id, {
            scrape_status: "failed",
          });
          const updatedSample = await storage.getJobSampleById(req.params.id);
          const { raw_data, ...safeResponse } = updatedSample || {};
          res.json(safeResponse);
        }
      } catch (error) {
        console.error("Error scraping job sample:", error);
        res.status(500).json({
          error: "Failed to scrape job sample. Check server logs for details.",
        });
      }
    },
  );

  // Client job response routes
  app.get(
    "/api/clients/:clientId/job-responses",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const responses = await storage.getJobResponses(req.params.clientId);
        res.json(responses);
      } catch (error) {
        console.error("Error fetching job responses:", error);
        res.status(500).json({ error: "Failed to fetch job responses" });
      }
    },
  );

  app.post(
    "/api/clients/:clientId/job-responses",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const validatedData = insertClientJobResponseSchema.parse({
          ...req.body,
          client_id: req.params.clientId,
        });

        if (validatedData.verdict === "no" && !validatedData.comment?.trim()) {
          return res
            .status(400)
            .json({ error: "Comment is required when verdict is 'no'" });
        }

        const response = await storage.createJobResponse(validatedData);
        res.status(201).json(response);
      } catch (error) {
        console.error("Error creating job response:", error);
        res.status(400).json({ error: "Failed to create job response" });
      }
    },
  );

  // ========================================
  // APPLIER STATS ROUTES
  // ========================================

  // Get applier dashboard stats
  app.get(
    "/api/applier-stats/:applierId",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const t0 = Date.now();
        const applierId = req.params.applierId;

        // Get today's date range (UTC)
        const now = new Date();
        const startOfDay = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        ).toISOString();
        const endOfDay = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + 1,
        ).toISOString();

        // Get current week boundaries (Sunday 10PM ET pay cycle) – keep this
        // exactly in sync with the leaderboard logic.
        const { start: weekStart, end: weekEnd } = getWeekBoundaries("current");
        const startOfWeek = weekStart;
        const endOfWeek = weekEnd;

        // Dates for earnings queries (date-only)
        const weekStartDate = startOfWeek.toISOString().split("T")[0];
        const todayDate = now.toISOString().split("T")[0];

        // Run all 3 data fetches in parallel
        const [applierApps, feedJobs, weekEarnings] = await Promise.all([
          storage.getApplicationsSummary({ applierId }),
          feedApi.getApplierQueue(applierId).catch((err) => {
            console.error("[Stats] Error fetching queue count:", err);
            return [] as Awaited<ReturnType<typeof feedApi.getApplierQueue>>;
          }),
          storage.getApplierEarningsByDateRange(
            applierId,
            weekStartDate,
            todayDate,
          ),
        ]);

        console.log(
          `[Stats] parallel fetch: ${Date.now() - t0}ms (${applierApps.length} apps for applier, ${feedJobs.length} jobs, ${weekEarnings.length} earnings)`,
        );

        const jobsWaiting = feedJobs.length;

        // Filter today's applications
        const todayApps = applierApps.filter((app) => {
          const appDate = new Date(
            app.applied_at || app.applied_date || app.created_at || "",
          );
          return (
            appDate >= new Date(startOfDay) && appDate < new Date(endOfDay)
          );
        });

        // Filter this week's applications
        const weekApps = applierApps.filter((app) => {
          const appDate = new Date(
            app.applied_at || app.applied_date || app.created_at || "",
          );
          return appDate >= startOfWeek && appDate < endOfWeek;
        });

        // Calculate time worked today from application duration_seconds
        const totalSeconds = todayApps.reduce(
          (sum, app) => sum + (app.duration_seconds || 0),
          0,
        );
        const hours = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const timeWorked = `${hours}:${mins.toString().padStart(2, "0")}`;

        // Calculate average time per app
        const avgSeconds =
          todayApps.length > 0
            ? Math.round(totalSeconds / todayApps.length)
            : 0;
        const avgMins = Math.floor(avgSeconds / 60);
        const avgSecs = avgSeconds % 60;
        const avgTimePerApp =
          todayApps.length > 0
            ? `${avgMins}:${avgSecs.toString().padStart(2, "0")}`
            : "-";

        // Calculate projected finish time (remaining apps * avg time)
        const dailyGoal = 100; // Standard daily goal per applier
        const remaining = Math.max(0, dailyGoal - todayApps.length);
        let projectedFinish = "-";
        if (remaining > 0 && avgSeconds > 0) {
          const remainingSeconds = remaining * avgSeconds;
          const finishHours = Math.floor(remainingSeconds / 3600);
          const finishMins = Math.floor((remainingSeconds % 3600) / 60);
          projectedFinish =
            finishHours > 0
              ? `${finishHours}h ${finishMins}m`
              : `${finishMins}m`;
        } else if (remaining === 0) {
          projectedFinish = "Done!";
        }

        // Calculate interview rate (apps with interviews / total apps)
        const interviewApps = applierApps.filter(
          (a) => a.status === "interview" || a.status === "Interview",
        );
        const interviewRate =
          applierApps.length > 0
            ? Math.round((interviewApps.length / applierApps.length) * 100)
            : 0;

        // Earnings
        const weeklyEarningsTotal = weekEarnings.reduce(
          (sum, e) => sum + Number(e.amount),
          0,
        );
        const todaysEarnings = weekEarnings.filter(
          (e) => e.earned_date === todayDate,
        );
        const dailyEarnings = todaysEarnings.reduce(
          (sum, e) => sum + Number(e.amount),
          0,
        );

        // Calculate base pay estimate: $7/hr * hours worked today
        const hoursWorkedDecimal = totalSeconds / 3600;
        const estimatedBasePay = Math.round(hoursWorkedDecimal * 7 * 100) / 100;

        console.log(`[Stats] TOTAL applier-stats: ${Date.now() - t0}ms`);

        res.json({
          dailyApps: todayApps.length,
          dailyGoal,
          timeWorked,
          avgTimePerApp,
          projectedFinish,
          weeklyApps: weekApps.length,
          weeklyEarnings: weeklyEarningsTotal,
          dailyEarnings,
          estimatedBasePay,
          interviewRate,
          jobsWaiting,
          totalApps: applierApps.length,
        });
      } catch (error) {
        console.error("Error fetching applier stats:", error);
        res.status(500).json({ error: "Failed to fetch applier stats" });
      }
    },
  );

  // ========================================
  // ADMIN PAYROLL ROUTES
  // ========================================

  // Weekly payroll summary for admins (optional ?week=current|previous)
  app.get("/api/admin/payroll", isSupabaseAuthenticated, async (req, res) => {
    try {
      const t0 = Date.now();
      const weekParam = (req.query.week as string) || "current";
      const which =
        weekParam === "previous" || weekParam === "last" ? "last" : "current";

      const [weekBounds, appliers, trainees, allApplicationsSummary, allEarnings] =
        await Promise.all([
          Promise.resolve(getWeekBoundaries(which)),
          storage.getAppliers(),
          storage.getTrainees(),
          storage.getApplicationsSummary(),
          storage.getAllEarnings(),
        ]);

      const { start: weekStart, end: weekEnd } = weekBounds;
      res.set("Cache-Control", "no-store");
      const weekStartDate = weekStart.toISOString().split("T")[0];
      const weekEndDate = weekEnd.toISOString().split("T")[0];
      console.log(
        `[Payroll] week=${which} (param=${weekParam}) ${weekStartDate}..${weekEndDate}`,
      );
      const leaderboard = buildLeaderboardEntries({
        start: weekStart,
        end: weekEnd,
        activeAppliers: appliers.filter(
          (a) => a.is_active && a.name !== "W.W.",
        ),
        allApplications: allApplicationsSummary,
      });

      // "Paid" = only manual payouts from the Payroll Pay button this week (base_pay + paid status)
      const earningsThisWeekByApplier: Record<string, number> = {};
      for (const e of allEarnings) {
        const earned = e.earned_date;
        if (!earned) continue;
        if (earned >= weekStartDate && earned <= weekEndDate &&
            e.earnings_type === "base_pay" && e.payment_status === "paid") {
          earningsThisWeekByApplier[e.applier_id] =
            (earningsThisWeekByApplier[e.applier_id] || 0) + Number(e.amount);
        }
      }

      const top1 = leaderboard[0]?.applierId;

      // Build unified list of people: active appliers plus non-archived trainees (no applier record)
      const applierIds = new Set(appliers.map((a) => a.id));
      const activeAppliers = appliers.filter((a) => a.is_active);
      const traineeOnly = trainees.filter(
        (t) => !applierIds.has(t.id) && t.status !== "removed",
      );

      const rows: any[] = [];

      const allPeople = [
        ...activeAppliers.map((a) => ({
          id: a.id,
          name: `${a.first_name} ${a.last_name}`.trim(),
          email: a.email,
          role: "applier" as const,
          wiseHandle: (a as any).wise_handle || null,
        })),
        ...traineeOnly.map((t) => ({
          id: t.id,
          name: `${t.first_name} ${t.last_name}`.trim(),
          email: t.email,
          role: "trainee" as const,
          wiseHandle: null,
        })),
      ];

      for (const person of allPeople) {
        const appsForUser = allApplicationsSummary.filter(
          (app) => app.applier_id === person.id,
        );

        const weeklyApps = appsForUser.filter((app) => {
          const appDate = new Date(
            app.applied_at || app.applied_date || app.created_at || "",
          );
          return appDate >= weekStart && appDate < weekEnd;
        });

        const appsThisWeek = weeklyApps.length;
        // Applications per day of week (Sun=0 .. Sat=6) in ET for the pay period
        const appsByDay = [0, 0, 0, 0, 0, 0, 0];
        for (const app of weeklyApps) {
          const appDate = new Date(
            app.applied_at || app.applied_date || app.created_at || "",
          );
          const day = getDayOfWeekET(appDate);
          if (day >= 0 && day <= 6) appsByDay[day]++;
        }

        const statusTaggedThisWeek = appsForUser.filter((app) => {
          if (!app.status_updated_at) return false;
          const tagged = new Date(app.status_updated_at);
          return tagged >= weekStart && tagged < weekEnd;
        });

        const interviewsThisWeek = statusTaggedThisWeek.filter(
          (a) => a.status?.toLowerCase() === "interview",
        ).length;

        const offersThisWeek = statusTaggedThisWeek.filter((a) => {
          const status = a.status?.toLowerCase() || "";
          return status === "offer" || status === "offered";
        }).length;

        const totalSecondsWeek = weeklyApps.reduce(
          (sum, app) => sum + (app.duration_seconds || 0),
          0,
        );
        const hoursThisWeek = totalSecondsWeek / 3600;
        const payableHours = Math.min(hoursThisWeek, 20);

        const basePaySuggested = Math.round(payableHours * 7 * 100) / 100;
        const interviewBonusSuggested = interviewsThisWeek * 25;
        const offerBonusSuggested = offersThisWeek * 250;

        const leaderboardBonusSuggested =
          person.id === top1 ? 75 : 0; // $75 bonus for #1 on leaderboard

        const suggestedTotal =
          basePaySuggested +
          interviewBonusSuggested +
          offerBonusSuggested +
          leaderboardBonusSuggested;

        const alreadyPaidThisWeek =
          earningsThisWeekByApplier[person.id] || 0;

        if (
          appsThisWeek === 0 &&
          interviewsThisWeek === 0 &&
          offersThisWeek === 0
        ) {
          continue;
        }

        rows.push({
          userId: person.id,
          name: person.name,
          role: person.role,
          email: person.email,
          wiseHandle: person.wiseHandle,
          appsThisWeek,
          appsByDay,
          interviewsThisWeek,
          offersThisWeek,
          hoursThisWeek,
          basePaySuggested,
          interviewBonusSuggested,
          offerBonusSuggested,
          leaderboardBonusSuggested,
          suggestedTotal,
          alreadyPaidThisWeek,
          isLeaderboardTop1: person.id === top1,
        });
      }

      console.log(
        `[Payroll] summary generated in ${Date.now() - t0}ms (${rows.length} rows)`,
      );

      // Sort by applications sent (descending) so highest volume first
      rows.sort((a, b) => (b.appsThisWeek ?? 0) - (a.appsThisWeek ?? 0));

      res.json({
        weekStart: weekStart.toISOString(),
        weekEnd: weekEnd.toISOString(),
        rows,
      });
    } catch (error) {
      console.error("[Payroll] Error building summary:", error);
      res.status(500).json({ error: "Failed to fetch payroll summary" });
    }
  });

  // Record a payout for an applier/trainee for the current week
  app.post(
    "/api/admin/payroll/:userId/pay",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { amount, notes } = req.body as {
          amount: number;
          notes?: string;
        };
        const userId = req.params.userId;

        if (!amount || typeof amount !== "number" || amount <= 0) {
          return res
            .status(400)
            .json({ error: "Valid numeric amount is required" });
        }

        // Ensure this user exists as an applier or trainee
        const [applier, trainee] = await Promise.all([
          storage.getApplier(userId).catch(() => null),
          storage.getTrainee(userId).catch(() => null),
        ]);
        if (!applier && !trainee) {
          return res.status(404).json({ error: "User not found" });
        }

        const weekParam = (req.body?.week as string) || req.query.week || "current";
        const which =
          weekParam === "previous" || weekParam === "last" ? "last" : "current";
        const { start: weekStart, end: weekEnd } = getWeekBoundaries(which);
        const weekStartDate = weekStart.toISOString().split("T")[0];
        const weekEndDate = weekEnd.toISOString().split("T")[0];

        const earning = await storage.createApplierEarning({
          applier_id: userId,
          earnings_type: "base_pay",
          amount,
          pay_period_start: weekStartDate,
          pay_period_end: weekEndDate,
          payment_status: "paid",
          paid_date: new Date().toISOString().split("T")[0],
          notes,
        });

        console.log(
          `[Payroll] Recorded payout of $${amount.toFixed(
            2,
          )} for user ${userId} for week starting ${weekStartDate}`,
        );

        res.status(201).json({ success: true, earning });
      } catch (error) {
        console.error("[Payroll] Error recording payout:", error);
        res.status(500).json({ error: "Failed to record payout" });
      }
    },
  );

  // Sync payouts from Wise (source of truth for actual payments sent)
  app.post(
    "/api/admin/payroll/wise-sync",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const token = process.env.WISE_API_KEY;
        const profileId = process.env.WISE_PROFILE_ID;
        if (!token || !profileId) {
          return res.status(400).json({
            error: "Wise not configured. Set WISE_API_KEY and WISE_PROFILE_ID.",
          });
        }
        const [appliers, trainees, recipients, transfers] = await Promise.all([
          storage.getAppliers(),
          storage.getTrainees(),
          fetchWiseRecipients({ profileId, token }).catch(() => [] as import("./wise").WiseRecipient[]),
          (async () => {
            const createdStart = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
            return fetchWiseTransfers({
              profileId,
              token,
              status: "outgoing_payment_sent",
              createdDateStart: createdStart.toISOString(),
              limit: 200,
            });
          })(),
        ]);
        const applierIds = new Set(appliers.map((a) => a.id));
        const activeAppliers = appliers.filter((a) => a.is_active);
        const traineeOnly = trainees.filter(
          (t) => !applierIds.has(t.id) && t.status !== "removed",
        );
        const handleToUserId = new Map<string, string>();
        const lastNameToUserId = new Map<string, string>();
        for (const a of activeAppliers) {
          const id = a.id;
          const h = (a as { wise_handle?: string | null }).wise_handle;
          if (h) handleToUserId.set(normalizeWiseHandle(h), id);
          const email = (a.email || "").toLowerCase().trim();
          if (email) handleToUserId.set(email, id);
          handleToUserId.set(id.toLowerCase(), id);
          const fullName = `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim().toLowerCase();
          if (fullName) handleToUserId.set(fullName, id);
          const ln = (a.last_name ?? "").toLowerCase().trim();
          if (ln) lastNameToUserId.set(ln, lastNameToUserId.has(ln) ? "" : id);
        }
        for (const t of traineeOnly) {
          const email = (t.email || "").toLowerCase().trim();
          if (email) handleToUserId.set(email, t.id);
          handleToUserId.set(t.id.toLowerCase(), t.id);
          const fullName = `${t.first_name ?? ""} ${t.last_name ?? ""}`.trim().toLowerCase();
          if (fullName) handleToUserId.set(fullName, t.id);
          const ln = (t.last_name ?? "").toLowerCase().trim();
          if (ln) lastNameToUserId.set(ln, lastNameToUserId.has(ln) ? "" : t.id);
        }
        for (const [ln, id] of lastNameToUserId) {
          if (id) handleToUserId.set(ln, id);
        }
        const recipientIdToKeys = new Map<number, string[]>();
        for (const r of recipients) {
          recipientIdToKeys.set(r.id, recipientMatchKeys(r));
        }
        let synced = 0;
        let skipped = 0;
        let unmatched = 0;
        const force = req.query.force === "1" || req.body?.force === true;
        for (const tr of transfers) {
          const keys = recipientIdToKeys.get(tr.targetAccount) ?? [];
          let userId: string | undefined;
          for (const key of keys) {
            if (handleToUserId.has(key)) {
              userId = handleToUserId.get(key);
              break;
            }
          }
          if (!userId && keys.length > 0) {
            const matches: string[] = [];
            const matcher = (first: string, last: string) =>
              recipientNameMatchesApplier(keys, first, last) ||
              recipientKeyContainsApplier(keys, first, last);
            for (const a of activeAppliers) {
              if (matcher(a.first_name ?? "", a.last_name ?? "")) matches.push(a.id);
            }
            for (const t of traineeOnly) {
              if (matcher(t.first_name ?? "", t.last_name ?? "")) matches.push(t.id);
            }
            if (matches.length === 1) userId = matches[0];
          }
          if (!userId) {
            const ref = (tr.details?.reference ?? (tr as any).reference ?? "").toString().trim();
            const refNorm = ref.toLowerCase();
            if (handleToUserId.has(refNorm)) userId = handleToUserId.get(refNorm);
            if (!userId && ref) {
              for (const [k, id] of handleToUserId) {
                if (refNorm.includes(k) || ref === id) {
                  userId = id;
                  break;
                }
              }
            }
          }
          if (!userId) {
            unmatched++;
            continue;
          }
          const existing = await storage.findEarningByWiseTransferId(String(tr.id));
          if (existing) {
            if (force) {
              await supabase
                .from("applier_earnings")
                .delete()
                .eq("wise_transfer_id", String(tr.id));
            } else {
              skipped++;
              continue;
            }
          }
          const created = tr.created ? new Date(tr.created) : new Date();
          const { start, end } = getPayPeriodForDate(created);
          const t = tr as Record<string, unknown>;
          const sourceCurrency = String(t.sourceCurrency ?? t.source_currency ?? "").toUpperCase();
          const sourceVal = Number(t.sourceValue ?? t.source_value ?? 0);
          const targetVal = Number(t.targetValue ?? t.target_value ?? 0);
          const amount = sourceCurrency === "USD" && sourceVal > 0 ? sourceVal : targetVal || sourceVal;
          if (!amount || amount <= 0) continue;
          await storage.createApplierEarning({
            applier_id: userId,
            earnings_type: "base_pay",
            amount,
            earned_date: start.toISOString().split("T")[0],
            pay_period_start: start.toISOString().split("T")[0],
            pay_period_end: end.toISOString().split("T")[0],
            payment_status: "paid",
            wise_transfer_id: String(tr.id),
            notes: `Synced from Wise transfer #${tr.id}`,
          });
          synced++;
        }
        console.log(
          `[Payroll] Wise sync: ${synced} new, ${skipped} already synced, ${unmatched} unmatched.`,
        );
        res.json({ synced, skipped, unmatched, total: transfers.length });
      } catch (error: any) {
        console.error("[Payroll] Wise sync error:", error);
        const message =
          error?.message ?? "Wise sync failed. Check WISE_API_KEY and WISE_PROFILE_ID.";
        res.status(500).json({ error: message });
      }
    },
  );

  // ========================================
  // APPLIER JOB SESSION ROUTES
  // ========================================

  // Get applier's sessions
  app.get(
    "/api/applier-sessions",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { applier_id } = req.query;

        if (!applier_id) {
          return res
            .status(400)
            .json({ error: "applier_id query parameter required" });
        }

        const sessions = await storage.getApplierSessions(applier_id as string);
        res.json(sessions);
      } catch (error) {
        console.error("Error fetching applier sessions:", error);
        res.status(500).json({ error: "Failed to fetch applier sessions" });
      }
    },
  );

  // Start review - creates session with in_progress status and records start time
  app.post(
    "/api/applier-sessions/start-review",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { job_id, applier_id } = req.body;

        if (!job_id || !applier_id) {
          return res
            .status(400)
            .json({ error: "job_id and applier_id are required" });
        }

        // Check if session already exists for this job/applier
        const existingSession = await storage.getApplierSessionByJob(
          job_id,
          applier_id,
        );

        if (existingSession) {
          // Update existing session to in_progress with new start time
          const updated = await storage.updateApplierSession(
            existingSession.id,
            {
              status: "in_progress",
              started_at: new Date().toISOString(),
            },
          );
          return res.json(updated);
        }

        // Create new session (job details come from jobs table via JOIN)
        const session = await storage.createApplierSession({
          job_id,
          applier_id,
          status: "in_progress",
        });

        // Update the session with started_at
        const updated = await storage.updateApplierSession(session.id, {
          started_at: new Date().toISOString(),
        });

        res.status(201).json(updated || session);
      } catch (error) {
        console.error("Error starting review session:", error);
        res.status(500).json({ error: "Failed to start review session" });
      }
    },
  );

  // Mark applied - updates session, creates application record
  app.post(
    "/api/applier-sessions/:sessionId/applied",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const session = await storage.getApplierSession(req.params.sessionId);

        if (!session) {
          return res.status(404).json({ error: "Session not found" });
        }

        if (session.status !== "in_progress") {
          return res
            .status(400)
            .json({ error: "Can only mark applied for in_progress sessions" });
        }

        const completedAt = new Date();
        const startedAt = session.started_at
          ? new Date(session.started_at)
          : completedAt;
        const durationSeconds = Math.floor(
          (completedAt.getTime() - startedAt.getTime()) / 1000,
        );

        // Update session to applied
        const updatedSession = await storage.updateApplierSession(
          req.params.sessionId,
          {
            status: "applied",
            completed_at: completedAt.toISOString(),
            duration_seconds: durationSeconds,
          },
        );

        // Create application record (client_id comes from joined job data)
        const clientId = session.job?.client_id;
        if (!clientId) {
          return res
            .status(400)
            .json({ error: "Job has no associated client" });
        }

        // Get job details from session for the application snapshot
        const job = session.job as any;

        const application = await storage.createApplication({
          job_id: session.job_id,
          applier_id: session.applier_id,
          client_id: clientId,
          status: "applied",
          applied_date: completedAt.toISOString(),
          duration_seconds: durationSeconds,
          // Job snapshot fields (NOT NULL in Supabase)
          job_title: job?.job_title || job?.title || "Unknown Position",
          company_name: job?.company_name || job?.company || "Unknown Company",
          job_url: job?.job_url || job?.url || "",
          feed_job_id: job?.feed_job_id || null,
          feed_source: job?.feed_source || "manual",
        });
        // Create base pay earning ($0.28 per application)
        try {
          await storage.createApplierEarning({
            applier_id: session.applier_id,
            client_id: clientId,
            earnings_type: "base_pay",
            amount: 0.28,
            earned_date: new Date().toISOString().split("T")[0],
            payment_status: "pending",
            notes: `Base pay for ${application.job_title} at ${application.company_name}`,
          });
          console.log(
            `[Earnings] Base pay $0.28 for ${application.company_name}`,
          );
        } catch (basePayError) {
          console.error("Error creating base pay:", basePayError);
          // Don't fail the application if base pay fails
        }
        // If this job came from the feed, notify the feed API
        if (job?.feed_job_id && job?.feed_source === "feed") {
          try {
            const { markJobAppliedInFeed } = await import("./jobFeedSync");
            await markJobAppliedInFeed(clientId, job.feed_job_id);
            console.log(
              `[Feed] Marked job ${job.feed_job_id} as applied in feed for client ${clientId}`,
            );
          } catch (feedError) {
            console.error(
              `[Feed] Failed to mark job as applied in feed:`,
              feedError,
            );
            // Don't fail the application if feed notification fails
          }
        }

        res.json({ session: updatedSession, application });
      } catch (error) {
        console.error("Error marking session as applied:", error);
        res.status(500).json({ error: "Failed to mark as applied" });
      }
    },
  );

  // Flag job - creates flagged application for admin review
  app.post(
    "/api/applier-sessions/:sessionId/flag",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { comment } = req.body;

        if (!comment?.trim()) {
          return res
            .status(400)
            .json({ error: "Comment is required when flagging a job" });
        }

        const session = await storage.getApplierSession(req.params.sessionId);

        if (!session) {
          return res.status(404).json({ error: "Session not found" });
        }

        if (session.status === "flagged") {
          return res.status(400).json({ error: "Job is already flagged" });
        }

        if (session.status === "applied") {
          return res
            .status(400)
            .json({ error: "Cannot flag an already applied job" });
        }

        // Update session to flagged
        const updatedSession = await storage.updateApplierSession(
          req.params.sessionId,
          {
            status: "flagged",
            flag_comment: comment.trim(),
          },
        );

        // Create flagged application for admin review (job details come from session → job JOIN)
        const flaggedApp = await storage.createFlaggedApplication({
          session_id: session.id,
          comment: comment.trim(),
          status: "open",
        });

        res.json({ session: updatedSession, flaggedApplication: flaggedApp });
      } catch (error) {
        console.error("Error flagging job:", error);
        res.status(500).json({ error: "Failed to flag job" });
      }
    },
  );

  // ========================================
  // FLAGGED APPLICATIONS ROUTES (Admin)
  // ========================================

  app.get(
    "/api/flagged-applications",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { status } = req.query;

        let flaggedApps;
        if (status === "open" || status === "resolved") {
          flaggedApps = await storage.getFlaggedApplicationsByStatus(status);
        } else {
          flaggedApps = await storage.getFlaggedApplications();
        }

        res.json(flaggedApps);
      } catch (error) {
        console.error("Error fetching flagged applications:", error);
        res.status(500).json({ error: "Failed to fetch flagged applications" });
      }
    },
  );

  app.patch(
    "/api/flagged-applications/:id",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const validatedData = updateFlaggedApplicationSchema.parse(req.body);

        // Auto-set resolved_at when status changes to resolved
        if (validatedData.status === "resolved" && !validatedData.resolved_at) {
          validatedData.resolved_at = new Date().toISOString();
        }

        const updated = await storage.updateFlaggedApplication(
          req.params.id,
          validatedData,
        );
        if (!updated) {
          return res
            .status(404)
            .json({ error: "Flagged application not found" });
        }
        res.json(updated);
      } catch (error) {
        console.error("Error updating flagged application:", error);
        res.status(400).json({ error: "Failed to update flagged application" });
      }
    },
  );

  // Get all clients with their job criteria (for search app)

  app.get("/api/external/clients", validateExternalApiKey, async (req, res) => {
    try {
      const clients = await storage.getClients();
      // Return only job criteria fields (no sensitive data)
      const clientCriteria = clients.map((c) => ({
        id: c.id,
        first_name: c.first_name,
        last_name: c.last_name,
        email: c.email,
        status: c.status,
        target_job_titles: c.target_job_titles || [],
        required_skills: c.required_skills || [],
        nice_to_have_skills: c.nice_to_have_skills || [],
        exclude_keywords: c.exclude_keywords || [],
        years_of_experience: c.years_of_experience,
        seniority_levels: c.seniority_levels || [],
        job_criteria_signoff: true,
      }));
      res.json(clientCriteria);
    } catch (error) {
      console.error("Error fetching clients for external API:", error);
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // Get single client job criteria (for search app)
  app.get(
    "/api/external/clients/:id/job-criteria",
    validateExternalApiKey,
    async (req, res) => {
      try {
        const client = await storage.getClient(req.params.id);
        if (!client) {
          return res.status(404).json({ error: "Client not found" });
        }
        // Return only job criteria fields (no sensitive data like Gmail credentials)
        res.json({
          id: client.id,
          first_name: client.first_name,
          last_name: client.last_name,
          email: client.email,
          status: client.status,
          target_job_titles: client.target_job_titles || [],
          required_skills: client.required_skills || [],
          nice_to_have_skills: client.nice_to_have_skills || [],
          exclude_keywords: client.exclude_keywords || [],
          years_of_experience: client.years_of_experience,
          seniority_levels: client.seniority_levels || [],
          job_criteria_signoff: true,
        });
      } catch (error) {
        console.error("Error fetching client for external API:", error);
        res.status(500).json({ error: "Failed to fetch client" });
      }
    },
  );

  // ========================================
  // APPLIER EARNINGS ROUTES
  // ========================================

  // Get earnings for an applier
  app.get(
    "/api/appliers/:applierId/earnings",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { start_date, end_date } = req.query;

        let earnings;
        if (start_date && end_date) {
          earnings = await storage.getApplierEarningsByDateRange(
            req.params.applierId,
            start_date as string,
            end_date as string,
          );
        } else {
          earnings = await storage.getApplierEarnings(req.params.applierId);
        }

        res.json(earnings);
      } catch (error) {
        console.error("Error fetching applier earnings:", error);
        res.status(500).json({ error: "Failed to fetch applier earnings" });
      }
    },
  );

  // Payout history from Wise only (source of truth for actual payments sent)
  app.get(
    "/api/appliers/:applierId/wise-payouts",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const payouts = await storage.getApplierWisePayouts(req.params.applierId);
        res.json(payouts);
      } catch (error) {
        console.error("Error fetching Wise payouts:", error);
        res.status(500).json({ error: "Failed to fetch payout history" });
      }
    },
  );

  // Get all earnings (admin view)
  app.get("/api/earnings", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { client_id } = req.query;

      let earnings;
      if (client_id) {
        earnings = await storage.getEarningsByClient(client_id as string);
      } else {
        earnings = await storage.getAllEarnings();
      }

      res.json(earnings);
    } catch (error) {
      console.error("Error fetching earnings:", error);
      res.status(500).json({ error: "Failed to fetch earnings" });
    }
  });

  // Create a new earning record
  app.post("/api/earnings", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { insertApplierEarningSchema } = await import("@shared/schema");
      const validatedData = insertApplierEarningSchema.parse(req.body);
      const earning = await storage.createApplierEarning(validatedData);
      res.status(201).json(earning);
    } catch (error) {
      console.error("Error creating earning:", error);
      res.status(400).json({ error: "Failed to create earning" });
    }
  });

  // Update earning (mark as approved/paid)
  app.patch("/api/earnings/:id", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { updateApplierEarningSchema } = await import("@shared/schema");
      const validatedData = updateApplierEarningSchema.parse(req.body);

      // Auto-set paid_date when status changes to paid
      if (validatedData.payment_status === "paid" && !validatedData.paid_date) {
        validatedData.paid_date = new Date().toISOString().split("T")[0];
      }

      const updated = await storage.updateApplierEarning(
        req.params.id,
        validatedData,
      );
      if (!updated) {
        return res.status(404).json({ error: "Earning not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating earning:", error);
      res.status(400).json({ error: "Failed to update earning" });
    }
  });

  // Admin client performance - real client stats
  app.get(
    "/api/admin/client-performance",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const [clients, allApplications, allInterviews, allEarnings] = await Promise.all([
          storage.getClients(),
          storage.getApplicationsSummary(),
          storage.getInterviews(),
          storage.getAllEarnings(),
        ]);

        const clientPerformance = clients.map((client) => {
          // Count applications for this client
          const clientApps = allApplications.filter(
            (a) => a.client_id === client.id,
          );
          const totalApps = clientApps.length;

          // Count interviews for this client
          const clientInterviews = allInterviews.filter(
            (i) => i.client_id === client.id,
          );
          const interviews = clientInterviews.length;

          // Offers = client is placed (status === 'placed')
          const offers = client.status === "done" ? 1 : 0;

          // Total spend = sum of earnings for this client
          const clientEarnings = allEarnings.filter(
            (e) => e.client_id === client.id,
          );
          const spend = clientEarnings.reduce(
            (sum, e) => sum + Number(e.amount),
            0,
          );

          // Calculate last activity
          let lastActivity = "Never";
          if (client.last_application_date) {
            const lastDate = new Date(client.last_application_date);
            const now = new Date();
            const diffMs = now.getTime() - lastDate.getTime();
            const diffMins = Math.floor(diffMs / 60000);

            if (diffMins < 60) lastActivity = `${diffMins}m ago`;
            else if (diffMins < 1440)
              lastActivity = `${Math.floor(diffMins / 60)}h ago`;
            else lastActivity = `${Math.floor(diffMins / 1440)}d ago`;
          }

          // Start date
          const startDate = client.first_application_date
            ? new Date(client.first_application_date).toLocaleDateString(
                "en-US",
                { month: "short", day: "numeric", year: "numeric" },
              )
            : client.created_at
              ? new Date(client.created_at).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "Not started";

          return {
            id: client.id,
            name: `${client.first_name} ${client.last_name}`,
            status: client.status,
            startDate,
            lastActivity,
            totalApps,
            interviews,
            offers,
            spend,
          };
        });

        res.json(clientPerformance);
      } catch (error) {
        console.error("Error fetching client performance:", error);
        res.status(500).json({ error: "Failed to fetch client performance" });
      }
    },
  );

  // Admin overview stats - real applier performance data
  app.get("/api/admin/overview", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { start: startOfWeek } = getWeekBoundaries("current");
      const now = new Date();
      const today = now.toISOString().split("T")[0];

      // Only fetch this week's apps (that's all the summary cards need)
      const [appliers, weekApplications] = await Promise.all([
        storage.getAppliers(),
        storage.getApplicationsSummary({ since: startOfWeek.toISOString() }),
      ]);

      // Today's apps
      const totalDailyApps = weekApplications.filter((a) => {
        const appDate = new Date(
          a.applied_at || a.applied_date || a.created_at || "",
        )
          .toISOString()
          .split("T")[0];
        return appDate === today;
      }).length;

      const activeReviewers = appliers.filter(
        (a) => a.status === "active",
      ).length;

      res.json({
        summary: {
          totalDailyApps,
          totalWeeklyApps: weekApplications.length,
          activeReviewers,
          totalAppliers: appliers.length,
          avgQaScore: 0,
        },
        appliers: [],
      });
    } catch (error) {
      console.error("Error fetching admin overview:", error);
      res.status(500).json({ error: "Failed to fetch admin overview" });
    }
  });

  // ========================================
  // ADMIN APPLIER TIMEFRAME STATS - USES SAME DATE LOGIC AS OVERVIEW
  // ========================================
  app.get(
    "/api/admin/applier-timeframe-stats",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { timeframe } = req.query;

        if (
          !timeframe ||
          !["this_week", "last_week", "last_month"].includes(
            timeframe as string,
          )
        ) {
          return res.status(400).json({ error: "Invalid timeframe parameter" });
        }

        // Use Sunday 10PM ET pay cycle boundaries
        let startDate: Date;
        let endDate: Date;

        if (timeframe === "this_week") {
          const boundaries = getWeekBoundaries("current");
          startDate = boundaries.start;
          endDate = new Date(); // Now
        } else if (timeframe === "last_week") {
          const boundaries = getWeekBoundaries("last");
          startDate = boundaries.start;
          endDate = boundaries.end;
        } else {
          // Last month: 30 days ago
          const now = new Date();
          startDate = new Date(now);
          startDate.setDate(startDate.getDate() - 30);
          startDate.setHours(0, 0, 0, 0);
          endDate = now;
        }

        console.log("[Timeframe Stats]", {
          timeframe,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        });

        // Fetch only apps in the date range + interviews in parallel
        const [appliers, dateApps, allInterviews] = await Promise.all([
          storage.getAppliers(),
          storage.getApplicationsSummary({ since: startDate.toISOString() }),
          storage.getInterviews(),
        ]);

        // Build a map of application_id → applier_id for interview lookups
        const appToApplier = new Map(dateApps.map((a) => [a.id, a.applier_id]));

        console.log(
          "[Timeframe Stats] Applications in range:",
          dateApps.length,
        );

        // Calculate stats for each applier
        const stats = await Promise.all(
          appliers.map(async (applier) => {
            // Filter applications in date range
            const applierApps = dateApps.filter((app) => {
              if (app.applier_id !== applier.id) return false;
              const appDate = new Date(
                app.applied_at || app.applied_date || app.created_at || "",
              );
              return appDate >= startDate && appDate <= endDate;
            });

            // Get interviews for this applier in date range
            const applierInterviews = allInterviews.filter((interview) => {
              if (appToApplier.get(interview.application_id) !== applier.id) {
                return false;
              }
              const interviewDate = new Date(interview.created_at || "");
              return interviewDate >= startDate && interviewDate <= endDate;
            });

            // Count offers
            const offers = applierInterviews.filter(
              (i) => i.outcome?.toLowerCase() === "offer",
            ).length;

            return {
              id: applier.id,
              name: `${applier.first_name} ${applier.last_name}`,
              email: applier.email,
              status:
                applier.status === "active"
                  ? "Active"
                  : applier.status === "idle"
                    ? "Idle"
                    : applier.status === "inactive"
                      ? "Inactive"
                      : "Offline",
              appsSent: applierApps.length,
              interviews: applierInterviews.length,
              offers,
              is_junior: applier.is_junior ?? false,
            };
          }),
        );

        // Sort by apps sent (descending)
        stats.sort((a, b) => b.appsSent - a.appsSent);

        console.log("[Timeframe Stats] Returning", stats.length, "appliers");

        res.json(stats);
      } catch (error) {
        console.error("[Timeframe Stats] Error:", error);
        res.status(500).json({ error: "Failed to fetch timeframe stats" });
      }
    },
  );

  // Get earnings summary per client (for admin cost tracking)
  app.get(
    "/api/admin/client-costs",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const clients = await storage.getClients();
        const allEarnings = await storage.getAllEarnings();

        const clientCosts = clients.map((client) => {
          const clientEarnings = allEarnings.filter(
            (e) => e.client_id === client.id,
          );
          const totalCost = clientEarnings.reduce(
            (sum, e) => sum + Number(e.amount),
            0,
          );
          const paidAmount = clientEarnings
            .filter((e) => e.payment_status === "paid")
            .reduce((sum, e) => sum + Number(e.amount), 0);
          const pendingAmount = clientEarnings
            .filter((e) => e.payment_status === "pending")
            .reduce((sum, e) => sum + Number(e.amount), 0);

          return {
            client_id: client.id,
            client_name: `${client.first_name} ${client.last_name}`,
            total_cost: totalCost,
            paid_amount: paidAmount,
            pending_amount: pendingAmount,
            earnings_breakdown: {
              application_milestone: clientEarnings
                .filter((e) => e.earnings_type === "application_milestone")
                .reduce((sum, e) => sum + Number(e.amount), 0),
              interview_bonus: clientEarnings
                .filter((e) => e.earnings_type === "interview_bonus")
                .reduce((sum, e) => sum + Number(e.amount), 0),
              placement_bonus: clientEarnings
                .filter((e) => e.earnings_type === "placement_bonus")
                .reduce((sum, e) => sum + Number(e.amount), 0),
            },
          };
        });

        res.json(clientCosts);
      } catch (error) {
        console.error("Error fetching client costs:", error);
        res.status(500).json({ error: "Failed to fetch client costs" });
      }
    },
  );

  // ClientGPT - proxy to Supabase edge function
  app.post("/api/client-chat", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { applier_id, question } = req.body;

      if (!applier_id || !question) {
        return res
          .status(400)
          .json({ error: "applier_id and question are required" });
      }

      const apiUrl = process.env.CLIENT_CHAT_API_URL;
      const apiKey = process.env.CLIENT_CHAT_API_KEY;

      if (!apiUrl || !apiKey) {
        return res.status(500).json({ error: "ClientGPT not configured" });
      }

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ applier_id, question }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("ClientGPT API error:", errorText);
        return res
          .status(response.status)
          .json({ error: "Failed to get answer" });
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("ClientGPT error:", error);
      res.status(500).json({ error: "Failed to process question" });
    }
  });

  // ClientGPT Answer - AI-powered answers for open-ended job application questions
  app.post(
    "/api/client-gpt-answer",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { client_id, job_description, question } = req.body;

        if (!client_id || !job_description || !question) {
          return res.status(400).json({
            error: "client_id, job_description, and question are required",
          });
        }

        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
          return res
            .status(500)
            .json({ error: "Anthropic API not configured" });
        }

        const client = await storage.getClient(client_id);
        if (!client) {
          return res.status(404).json({ error: "Client not found" });
        }

        const resumeText = (client as any).resume_text || "";
        const onboardingTranscript =
          (client as any).onboarding_transcript || "";

        if (!resumeText) {
          return res.status(400).json({
            error:
              "Client has no resume text. Please add resume_text to the client record.",
          });
        }

        // Build EEO data block from client fields
        const eeoFields = [
          client.gender_identity &&
            `Gender Identity: ${client.gender_identity}`,
          client.sexual_orientation &&
            `Sexual Orientation: ${client.sexual_orientation}`,
          client.transgender && `Transgender: ${client.transgender}`,
          client.race_ethnicity && `Race/Ethnicity: ${client.race_ethnicity}`,
          client.veteran_status && `Veteran Status: ${client.veteran_status}`,
          client.disability_status &&
            `Disability Status: ${client.disability_status}`,
        ].filter(Boolean);

        const eeoBlock =
          eeoFields.length > 0
            ? `<eeo_information>\nThe following are this person's EXACT EEO/demographic answers. For ANY question about gender, race, ethnicity, veteran status, disability, sexual orientation, or transgender status, use ONLY these values. Select the matching option or type the exact value. Do NOT guess or infer.\n${eeoFields.join("\n")}\n</eeo_information>`
            : "";

        const prompt = `You are typing a quick answer into a job application text box for a real person. You ARE this person.

ABSOLUTELY NO DASHES OF ANY KIND. Not em dashes. Not en dashes. Not hyphens used as dashes. No " - " or " -- " to connect thoughts. Use periods. Use commas. That's it. If you use a single dash to connect clauses I have failed.

SENTENCE LENGTH IS EVERYTHING:
- Keep sentences under 12 words. Seriously. Short sentences sound human.
- It's ok to have a 15 word sentence occasionally. But most should be 8-12 words.
- Bad: "I've spent the last decade building enterprise data platforms across multiple industries using tools like Snowflake and Azure."
- Good: "I've been building data platforms for 10 years. Mostly in Azure. Did a lot of work with Snowflake and Fabric at Geico."
- See the difference? Short. Punchy. Real.

SHOW PERSONALITY AND FEELING:
- When asked what you're proud of, don't just list what you did. Say WHY it mattered to you.
- Bad: "I built a zero-clone architecture using Apache Iceberg at Geico that reduced processing time by 40%."
- Good: "The Iceberg migration at Geico was a big one for me. Nobody thought it would work. We cut processing time almost in half."
- NEVER use filler openers like "I'd say", "for me it's", "I would say", "I think". Just state the thing directly. Nobody writes "I'd say LinkedIn" in a text box. They write "LinkedIn."
- Show opinion occasionally. "I really like this kind of work" is more human than listing accomplishments. But don't force it.

BANNED WORDS AND PATTERNS:
- NO dashes of any kind connecting clauses (use periods instead)
- NO "passionate about", "excited to", "thrilled", "eager"
- NO "leverage", "utilize", "spearhead", "facilitate", "synergy"
- NO "cross-functional", "stakeholder", "proven track record"
- NO "I believe", "I am confident", "I would love to", "I'd say", "I would say", "honestly"
- NO "this role combines", "this position aligns"
- NO "throughout my career", "in today's fast-paced environment"
- NO "particularly appeals", "well-suited", "well-positioned"
- NO parallel sentence structures like "At X I did A, while at Y I did B"
- NO bullet points or lists
- Do NOT start with "This role" or "This position" or "I am excited"

EEO/DEMOGRAPHIC QUESTIONS:
- For questions about gender, race, ethnicity, veteran status, disability, sexual orientation, or transgender status, respond with ONLY the exact value from the <eeo_information> section.
- Do NOT elaborate, explain, or add context. Just the value.
- If the question is a dropdown/radio selection, output the exact matching option text.

BREVITY:
- 1-2 sentences for simple questions. Max.
- 2-3 sentences for behavioral questions. That's the ceiling.
- NEVER more than 3 sentences. If you can say it in 1, do that.
- People filling out applications don't write paragraphs. They write quick answers.

USE THE RESUME BUT DON'T REGURGITATE IT:
- Pick ONE relevant thing. Not three.
- Say it like you'd say it out loud. Not like you're reading your resume back.

<resume>
${resumeText}
</resume>

${onboardingTranscript ? `<career_context>\n${onboardingTranscript}\n</career_context>` : ""}

${eeoBlock}

<job_description>
${job_description}
</job_description>

<question>
${question}
</question>

Write the answer now. No preamble, no "Here's my answer:", just the answer text.`;

        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 500,
            messages: [{ role: "user", content: prompt }],
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error("ClientGPT Answer API error:", errorText);
          return res
            .status(response.status)
            .json({ error: "Failed to generate answer" });
        }

        const data = await response.json();
        const answer = data.content?.[0]?.text || "";

        res.json({ answer });
      } catch (error) {
        console.error("ClientGPT Answer error:", error);
        res.status(500).json({ error: "Failed to generate answer" });
      }
    },
  );

  // ClientGPT Multi-Answer - answers multiple application questions at once, ensuring variety
  app.post(
    "/api/client-gpt-answers",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { client_id, job_description, questions } = req.body;

        if (
          !client_id ||
          !job_description ||
          !questions ||
          !Array.isArray(questions) ||
          questions.length === 0
        ) {
          return res.status(400).json({
            error: "client_id, job_description, and questions[] are required",
          });
        }

        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
          return res
            .status(500)
            .json({ error: "Anthropic API not configured" });
        }

        const client = await storage.getClient(client_id);
        if (!client) {
          return res.status(404).json({ error: "Client not found" });
        }

        const resumeText = (client as any).resume_text || "";
        const onboardingTranscript =
          (client as any).onboarding_transcript || "";

        if (!resumeText) {
          return res.status(400).json({
            error: "Client has no resume text.",
          });
        }

        // Build EEO data block from client fields
        const eeoFields = [
          client.gender_identity &&
            `Gender Identity: ${client.gender_identity}`,
          client.sexual_orientation &&
            `Sexual Orientation: ${client.sexual_orientation}`,
          client.transgender && `Transgender: ${client.transgender}`,
          client.race_ethnicity && `Race/Ethnicity: ${client.race_ethnicity}`,
          client.veteran_status && `Veteran Status: ${client.veteran_status}`,
          client.disability_status &&
            `Disability Status: ${client.disability_status}`,
        ].filter(Boolean);

        const eeoBlock =
          eeoFields.length > 0
            ? `<eeo_information>\nThe following are this person's EXACT EEO/demographic answers. For ANY question about gender, race, ethnicity, veteran status, disability, sexual orientation, or transgender status, use ONLY these values. Select the matching option or type the exact value. Do NOT guess or infer.\n${eeoFields.join("\n")}\n</eeo_information>`
            : "";

        const numberedQuestions = questions
          .map((q: string, i: number) => `${i + 1}. ${q}`)
          .join("\n");

        const prompt = `You are typing quick answers into a job application for a real person. You ARE this person. There are ${questions.length} questions on this application. Answer ALL of them.

CRITICAL: These answers will appear on the SAME application. You MUST:
- Use DIFFERENT examples from the resume for each answer. Never reference the same project or achievement twice.
- Use DIFFERENT opening words and sentence structures for each answer. If one starts with "I've", the next should start differently.
- NEVER use filler openers like "I'd say", "for me it's", "I would say", "I think", "honestly". Just state the thing directly.
- Vary your tone slightly between answers. Some can be more matter-of-fact, some a bit warmer.

ABSOLUTELY NO DASHES OF ANY KIND. Not em dashes. Not en dashes. Not hyphens used as dashes. No " - " or " -- " to connect thoughts. Use periods. Use commas. That's it.

SENTENCE LENGTH:
- Keep sentences under 12 words. Most should be 8-12 words.
- Short. Punchy. Like a real person typing fast.

PERSONALITY:
- Don't just regurgitate resume facts. Show why things mattered.
- Don't use filler openers. No "I'd say", "for me it's", "I would say", "I think". Just say the thing.
- It's ok to occasionally use a natural phrase like "the big one was" or "what got me into this was" but only when it genuinely fits. Never force it.

BANNED:
- NO dashes connecting clauses
- NO "passionate about", "excited to", "thrilled", "eager", "honestly" (overused)
- NO "leverage", "utilize", "spearhead", "cross-functional", "stakeholder"
- NO "I believe", "I am confident", "this role combines", "this position aligns"
- NO "throughout my career", "proven track record", "well-suited"
- NO parallel structures, bullet points, or lists
- Don't start any answer with "This role" or "This position" or "I am excited"

EEO/DEMOGRAPHIC QUESTIONS:
- For questions about gender, race, ethnicity, veteran status, disability, sexual orientation, or transgender status, respond with ONLY the exact value from the <eeo_information> section.
- Do NOT elaborate, explain, or add context. Just the value.
- If the question is a dropdown/radio selection, output the exact matching option text.

BREVITY:
- 1-2 sentences for simple questions.
- 2-3 sentences max for behavioral questions.
- NEVER more than 3 sentences per answer.

<resume>
${resumeText}
</resume>

${onboardingTranscript ? `<career_context>\n${onboardingTranscript}\n</career_context>` : ""}

${eeoBlock}

<job_description>
${job_description}
</job_description>

<questions>
${numberedQuestions}
</questions>

Return your answers as a JSON array of strings, one answer per question in the same order. Example format:
["Answer to question 1", "Answer to question 2", "Answer to question 3"]

Return ONLY the JSON array. No preamble, no explanation.`;

        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 300 * questions.length,
            messages: [{ role: "user", content: prompt }],
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error("ClientGPT Multi-Answer API error:", errorText);
          return res
            .status(response.status)
            .json({ error: "Failed to generate answers" });
        }

        const data = await response.json();
        const rawText = data.content?.[0]?.text || "[]";

        let answers: string[];
        try {
          answers = JSON.parse(rawText);
        } catch {
          // Try to extract JSON from the response if it has extra text
          const match = rawText.match(/\[[\s\S]*\]/);
          if (match) {
            answers = JSON.parse(match[0]);
          } else {
            return res.status(500).json({ error: "Failed to parse answers" });
          }
        }

        res.json({ answers });
      } catch (error) {
        console.error("ClientGPT Multi-Answer error:", error);
        res.status(500).json({ error: "Failed to generate answers" });
      }
    },
  );

  // Resume Tailor - AI-powered keyword gap analysis for appliers
  app.post("/api/resume-tailor", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { client_id, job_description } = req.body;

      if (!client_id || !job_description) {
        return res
          .status(400)
          .json({ error: "client_id and job_description are required" });
      }

      const client = await storage.getClient(client_id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const resumeText = client.resume_text || "";
      const onboardingTranscript = client.onboarding_transcript || "";

      if (!resumeText) {
        return res.status(400).json({
          error:
            "Client has no resume text. Please add resume_text to the client record.",
        });
      }

      const prompt = `You are a resume tailoring assistant. Your job is to analyze keyword coverage and suggest targeted edits to improve job match rate.

  ## Key Research Insights You Must Apply:
  - ATS systems are searchable databases, not gatekeepers. Recruiters make all decisions.
  - Recruiters spend 6-30 seconds on initial scan - top of resume matters most.
  - Target 60-80% keyword coverage (15-25 relevant terms). NOT 100% - that looks like stuffing.
  - Modern ATS uses semantic matching: "collaborated" matches "collaboration" - don't stress exact phrasing.

  ## Client's Resume:
  ${resumeText}

  ${
    onboardingTranscript
      ? `## Career Context:
  ${onboardingTranscript}`
      : ""
  }

  ## Job Description:
  ${job_description}

  ## Your Task:

  ### 1. Keyword Gap Analysis
  Extract 15-25 high-value keywords/phrases from the job description (technical skills, tools, methodologies, soft skills). Then assess which ones are:
  - ✓ Already covered (present in resume, even if phrased differently - remember semantic matching)
  - ✗ Missing (should be added if client can legitimately claim them)

  Show the approximate coverage percentage.

  ### 2. Prioritized Suggestions
  Focus ONLY on high-impact, quick changes:

  **Skills Section:** List specific keywords to add. But only list 4 MAX of the most relevant ones. We dont have that much room. If you are to add additional ones tell them which ones to remove to make room. 

  **Summary:** If the summary doesn't reflect the JD's emphasis, suggest a brief reframe. Keep the client's voice. But make sure that it is still readable dont just shoehorn in keywords that makes it jibberish. 

  **Title Alignment:** Only if there's an obvious mismatch between client's titles and JD language (e.g., "Software Developer" vs "Software Engineer").
  - Word swaps in bullets OK (e.g., "built pipelines" → "built ETL pipelines")

  ### 3. What NOT to Change
  - Don't suggest bullet point reordering or adding in new bullet points(diminishing returns)
  - Don't suggest changes just to hit 100% - 60-80% is the sweet spot
  - Never suggest adding skills the client can't legitimately claim
  - Don't rewrite content that's already working

  ## Output Format:

  **Keyword Coverage: ~X%** (X of Y key terms found)

  **Missing High-Value Keywords:**
  [List only the important ones worth adding]

  **Quick Wins:**
  [2-5 specific, actionable suggestions - be direct, skip fluff]

  Keep the entire response scannable and actionable. The applier should be able to execute these changes in 2-3 minutes.`;

      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Claude API not configured" });
      }

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1500,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Claude API error:", errorText);
        return res
          .status(500)
          .json({ error: "Failed to get suggestions from AI" });
      }

      const data = await response.json();
      const suggestions =
        data.content?.[0]?.text || "No suggestions generated.";

      res.json({
        suggestions,
        client_name: `${client.first_name} ${client.last_name}`,
      });
    } catch (error) {
      console.error("Resume tailor error:", error);
      res.status(500).json({ error: "Failed to generate suggestions" });
    }
  });

  // ========================================
  // Job Filter Endpoint
  // ========================================
  app.post("/api/job-filter", isSupabaseAuthenticated, async (req, res) => {
    try {
      const { job_description, client_id } = req.body;

      if (!job_description || !client_id) {
        return res
          .status(400)
          .json({ error: "Missing job_description or client_id" });
      }

      // Fetch client data
      const client = await storage.getClient(client_id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const resumeText = (client as any).resume_text || "";

      if (!resumeText) {
        return res.status(404).json({ error: "No resume found for client" });
      }

      // Get job criteria from client record fields
      let criteria: any = {};
      {
        const c = client as any;
        criteria = {
          target_job_titles: c.target_job_titles?.join(", ") || "",
          required_skills: c.required_skills?.join(", ") || "",
          nice_to_have_skills: c.nice_to_have_skills?.join(", ") || "",
          years_of_experience: c.years_of_experience || "",
          seniority_level: Array.isArray(c.seniority_levels)
            ? c.seniority_levels.join(", ")
            : c.seniority_levels || "",
          exclude_keywords: c.exclude_keywords?.join(", ") || "",
          min_salary: c.min_salary || "",
        };
      }

      // Build filter prompt
      const filterPrompt = `You are a job screening filter for a reverse recruiting service. You review job descriptions against candidate profiles to identify OBVIOUS mismatches that would waste everyone's time.

Your job is to filter garbage, not make close calls. When in doubt, say CONTINUE. The next stage will do deeper analysis.

IMPORTANT: If the JD is in a non-English language, mentally translate it first, then evaluate.
IMPORTANT: Always provide a reason for your decision, even for CONTINUE.

<client_criteria>
Target Job Titles: ${criteria.target_job_titles || "Data Engineer"}
Preferred Skills: ${criteria.required_skills || ""}
Nice-to-Have Skills: ${criteria.nice_to_have_skills || ""}
Years of Experience: ${criteria.years_of_experience || "5+"}
Seniority Levels: ${criteria.seniority_level || "Mid to Senior"}
Exclude Keywords: ${criteria.exclude_keywords || ""}
Minimum Acceptable Salary: ${criteria.min_salary ? `$${Number(criteria.min_salary).toLocaleString()}` : "Not specified"}
Work Arrangement: Remote required (occasional/light travel is OK)

NOTE: "Preferred Skills" are tools the candidate WANTS to work with, not hard requirements. If the JD is in the same field and the candidate's resume shows they can do the work, do NOT skip just because the JD lists different tools, platforms, or vendors. Tools within the same field are always learnable and transferable. "Expert in X" is aspirational — companies interview candidates with equivalent competing tools all the time.
</client_criteria>

<resume>
${resumeText}
</resume>

<hard_skip_criteria>
Return HARD_SKIP only when there is an OBVIOUS, OBJECTIVE mismatch.

1. EXCLUDE KEYWORD MATCH - If JD contains any exclude keywords → HARD_SKIP
2. NOT REMOTE - On-site only or hybrid-required → HARD_SKIP
3. COMPLETELY DIFFERENT PROFESSION
4. HARD REQUIREMENTS THEY CANNOT MEET (clearances, licenses, certifications)
5. EXPERIENCE MISMATCH — DO NOT SKIP FOR EXPERIENCE. The backend will handle experience comparison automatically using the jd_required_years you extract. Just extract the number and move on. Never use experience as a reason to HARD_SKIP.
   OVERQUALIFIED IS NEVER A SKIP: More experience than required is always fine unless title says Junior/Entry/Intern.
   SENIORITY IN TITLE: A role titled "Data Engineer" (without "Senior") is NOT a skip for someone targeting "Senior Data Engineer". Only skip if the title explicitly indicates junior/entry-level.
6. FUNDAMENTALLY DIFFERENT JOB FUNCTION
   ADJACENT FUNCTIONS: Roles in a closely related function (e.g. Data Analyst for a Data Engineer) should CONTINUE, but ONLY if the role is at an appropriate seniority level, is remote, and the candidate's core skills clearly apply. If the function is adjacent but everything else lines up, it is worth applying. However if the adjacent role is a step DOWN in seniority or responsibility, HARD_SKIP.
7. SPECIALIST ROLE VS GENERALIST EXPERIENCE — Only skip when the JOB FUNCTION is a completely different specialization (e.g. ML Engineer vs Data Engineer, Frontend vs Backend). NEVER skip because the JD uses different tools, platforms, or vendors than the candidate. Tools within the same field are always transferable. "Expert in X" in a JD is aspirational. Companies regularly interview candidates who know competing tools in the same category.
8. DOMAIN/INDUSTRY EXPERIENCE - Do NOT skip just because the JD is in a different industry. If the core daily work matches what the candidate does (e.g. building data pipelines, cloud infrastructure), the industry is learnable. Only skip if the JD requires specific domain credentials or deep specialized knowledge that takes years to acquire (e.g. medical licenses, telecom certifications like TM Forum).

CRITICAL: DEFAULT TO CONTINUE. Only HARD_SKIP for OBVIOUS mismatches. If a reasonable hiring manager would at least look at the resume, the answer is CONTINUE.
</hard_skip_criteria>

<decision_framework>
1. Exclude keywords? → HARD_SKIP
2. Remote or remote-eligible? → If on-site only, HARD_SKIP
3. Same FIELD? → If different profession, HARD_SKIP
4. Unmeetable requirement? → HARD_SKIP
5. Experience: DO NOT skip for experience. Extract jd_required_years and the backend handles the rest. (Overqualified is NOT a skip unless title says Junior/Entry/Intern)
6. CORE work different? → HARD_SKIP
7. Could hiring manager consider this? → If clearly NO, HARD_SKIP

BEFORE returning HARD_SKIP, you MUST perform this MANDATORY SALARY CHECK. Do not skip this step.

SALARY CHECK (do this math explicitly every time):
Step 1: Does the JD list a salary or salary range? If no, skip this check.
Step 2: What is the LOW end and HIGH end of the posted range?
Step 3: What is the candidate's Minimum Acceptable Salary from <client_criteria>?
Step 4: Does the candidate's minimum fall WITHIN or BELOW the posted range? If the candidate's minimum is less than or equal to the HIGH end of the range, the job pays enough. MUST CONTINUE.

The only time salary fails: the candidate's minimum is ABOVE the highest number in the range. That means even the top of the range can't meet their minimum.

Examples:
- JD range $60K-$95K, candidate minimum $60K → $60K is within the range → MUST CONTINUE
- JD range $60K-$95K, candidate minimum $80K → $80K is within the range → MUST CONTINUE
- JD range $79K-$132K, candidate minimum $115K → $115K is within the range → MUST CONTINUE
- JD range $60K-$95K, candidate minimum $100K → $100K is above the top of the range → salary does not override

NEVER skip a job because it pays too much. There is no such thing as "too much money."

If no HARD_SKIP triggers (or salary override applies) → CONTINUE
</decision_framework>

<output_format>
Return ONLY valid JSON:
{
  "decision": "HARD_SKIP" or "CONTINUE",
  "match_strength": "strong" | "moderate" | "weak" | "none",
  "company": "extracted company name",
  "job_title": "extracted job title",
  "reason": "1-2 sentences explaining the decision",
  "skip_category": "exclude_keyword | not_remote | profession | clearance | license | certification | experience | seniority | function | specialist | domain | none",
  "jd_required_years": number or null (extract the minimum years of experience required from the JD, e.g. "10+ years" → 10, "5-7 years" → 5. null if not mentioned)
}

MATCH STRENGTH (only for CONTINUE decisions):
- "strong": 80%+ match, target title, core skills align
- "moderate": 60-80% match, related title, most skills present
- "weak": 40-60% match, adjacent role, some transferable skills
- "none": Use for HARD_SKIP decisions
</output_format>

<job_description>
${job_description}
</job_description>`;

      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "API key not configured" });
      }

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1024,
          messages: [
            {
              role: "user",
              content: filterPrompt,
            },
          ],
        }),
      });

      const data = await response.json();
      const resultText = data.content?.[0]?.text || "{}";

      // Parse JSON response
      let filterResult;
      try {
        // Extract JSON from markdown code blocks if present
        const jsonMatch =
          resultText.match(/```json\s*([\s\S]*?)\s*```/) ||
          resultText.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : resultText;
        filterResult = JSON.parse(jsonStr);
      } catch {
        filterResult = {
          decision: "CONTINUE",
          match_strength: "moderate",
          company: "Unknown",
          job_title: "Unknown",
          reason: "Could not parse filter result",
          skip_category: "none",
        };
      }

      // EXPERIENCE CHECK IN CODE — model can't be trusted with math
      // If model skipped for experience, verify the gap is actually >= 4 years
      if (
        filterResult.decision === "HARD_SKIP" &&
        filterResult.skip_category === "experience"
      ) {
        const candidateYears = parseInt(criteria.years_of_experience) || 0;
        const jdYears = parseInt(filterResult.jd_required_years) || 0;

        if (candidateYears > 0 && jdYears > 0) {
          const gap = jdYears - candidateYears;
          if (gap < 4) {
            console.log(
              `[Filter] EXPERIENCE OVERRIDE: JD requires ${jdYears}yr, candidate has ${candidateYears}yr, gap=${gap} < 4. Overriding to CONTINUE.`,
            );
            filterResult.decision = "CONTINUE";
            filterResult.match_strength = gap <= 1 ? "strong" : "moderate";
            filterResult.reason = `${filterResult.reason} [OVERRIDE: Experience gap is only ${gap} year(s), under the 4-year threshold.]`;
            filterResult.skip_category = "none";
          }
        }
      }

      res.json(filterResult);
    } catch (error) {
      console.error("Job filter error:", error);
      res.status(500).json({ error: "Failed to filter job" });
    }
  });

  // ========================================
  // LEADERBOARD ROUTES
  // ========================================


  app.get("/api/leaderboard", isSupabaseAuthenticated, async (req, res) => {
    try {
      const lb0 = Date.now();
      const applierId = req.query.applier_id as string | undefined;
      const scope = req.query.scope as string | undefined;

      const currentBounds = getWeekBoundaries("current");
      const lastBounds = getWeekBoundaries("last");

      // When scope=week (used by dashboard), only fetch recent applications
      // instead of scanning the entire table.
      const summaryOpts = scope === "week"
        ? { since: lastBounds.start.toISOString() }
        : undefined;

      // Fetch all data ONCE (summary = lightweight columns only)
      const [appliers, allApplications] = await Promise.all([
        storage.getAppliers(),
        storage.getApplicationsSummary(summaryOpts),
      ]);
      const activeAppliers = appliers.filter(
        (a) => a.is_active && a.name !== "W.W.",
      );
      console.log(
        `[Leaderboard] fetched data: ${Date.now() - lb0}ms (${allApplications.length} apps, ${activeAppliers.length} active appliers, scope=${scope || "full"})`,
      );

      const allTimeStart = new Date("2020-01-01T00:00:00Z");
      const allTimeEnd = new Date();

      // Build leaderboards from the fetched data
      const currentEntries = buildLeaderboardEntries({
        start: currentBounds.start,
        end: currentBounds.end,
        currentUserId: applierId,
        activeAppliers,
        allApplications,
      });

      // For scope=week, skip all-time (data only covers recent weeks)
      const lastEntries = buildLeaderboardEntries({
        start: lastBounds.start,
        end: lastBounds.end,
        currentUserId: applierId,
        activeAppliers,
        allApplications,
      });
      const allTimeEntries = scope === "week" ? [] : buildLeaderboardEntries({
        start: allTimeStart,
        end: allTimeEnd,
        currentUserId: applierId,
        activeAppliers,
        allApplications,
      });

      const currentUserRank =
        currentEntries.find((e) => e.isCurrentUser)?.rank ?? null;

      // Team totals from same data
      const teamWeek = currentEntries.reduce(
        (sum, e) => sum + e.applicationCount,
        0,
      );
      const teamAllTime = allTimeEntries.reduce(
        (sum, e) => sum + e.applicationCount,
        0,
      );
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const teamMonth = allApplications.filter((a) => {
        const d = new Date(
          a.applied_at || a.applied_date || a.created_at || "",
        );
        return d >= monthStart && d <= now;
      }).length;

      console.log(`[Leaderboard] TOTAL: ${Date.now() - lb0}ms`);
      res.json({
        currentWeek: {
          startDate: currentBounds.start.toISOString(),
          endDate: currentBounds.end.toISOString(),
          entries: currentEntries,
        },
        lastWeek: {
          startDate: lastBounds.start.toISOString(),
          endDate: lastBounds.end.toISOString(),
          entries: lastEntries,
        },
        allTime: {
          entries: allTimeEntries,
        },
        teamTotal: {
          week: teamWeek,
          month: teamMonth,
          allTime: teamAllTime,
        },
        currentUserRank,
      });
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  app.get(
    "/api/my-leaderboard-rank",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const applierId = req.query.applier_id as string | undefined;
        if (!applierId) {
          return res.json({ rank: null, totalAppliers: 0 });
        }

        const [appliers, allApplications] = await Promise.all([
          storage.getAppliers(),
          storage.getApplicationsSummary(),
        ]);
        const activeAppliers = appliers.filter(
          (a) => a.is_active && a.name !== "W.W.",
        );

        const currentBounds = getWeekBoundaries("current");
        const entries = buildLeaderboardEntries({
          start: currentBounds.start,
          end: currentBounds.end,
          currentUserId: applierId,
          activeAppliers,
          allApplications,
        });

        const myEntry = entries.find((e) => e.isCurrentUser);

        res.json({
          rank: myEntry?.rank ?? null,
          totalAppliers: entries.length,
        });
      } catch (error) {
        console.error("Error fetching rank:", error);
        res.status(500).json({ error: "Failed to fetch rank" });
      }
    },
  );

  // ========================================
  // NOTIFICATION ROUTES
  // ========================================

  app.get(
    "/api/my-notifications",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const applierId = req.query.applier_id as string | undefined;
        if (!applierId) {
          return res.json([]);
        }

        const unreadOnly = req.query.unread === "true";
        const notifications = await storage.getApplierNotifications(
          applierId,
          unreadOnly,
        );
        res.json(notifications);
      } catch (error) {
        console.error("Error fetching notifications:", error);
        res.status(500).json({ error: "Failed to fetch notifications" });
      }
    },
  );

  app.post(
    "/api/notifications/:id/read",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        await storage.markNotificationRead(req.params.id);
        res.json({ success: true });
      } catch (error) {
        console.error("Error marking notification read:", error);
        res.status(500).json({ error: "Failed to mark notification read" });
      }
    },
  );

  // ========================================
  // TEST SUBMISSION ROUTES (admin)
  // ========================================

  // List test passers (paginated, sorted by score desc)
  app.get(
    "/api/admin/test-submissions",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const page = Math.max(1, parseInt(req.query.page as string) || 1);
        const limit = Math.min(
          10000,
          Math.max(1, parseInt(req.query.limit as string) || 50),
        );
        const search = (req.query.search as string)?.trim() || undefined;
        const result = await storage.getTestSubmissions(page, limit, search);
        res.json(result);
      } catch (error) {
        console.error("Error fetching test submissions:", error);
        res.status(500).json({ error: "Failed to fetch test submissions" });
      }
    },
  );

  // Onboard a test passer — creates a trainee from the test submission
  app.post(
    "/api/admin/onboard-test-passer",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { submissionId, assignedClientId } = req.body;
        if (!submissionId) {
          return res.status(400).json({ error: "submissionId is required" });
        }

        const submission = await storage.getTestSubmission(submissionId);
        if (!submission) {
          return res.status(404).json({ error: "Test submission not found" });
        }
        if (submission.invited_at) {
          return res
            .status(400)
            .json({ error: "This person has already been invited" });
        }

        // Split candidate_name into first/last
        const nameParts = submission.candidate_name.trim().split(/\s+/);
        const firstName = nameParts[0] || "Unknown";
        const lastName = nameParts.slice(1).join(" ") || "Unknown";

        // Generate a random password
        const generatedPassword = crypto
          .randomBytes(8)
          .toString("base64")
          .slice(0, 12);

        // Create Supabase auth user
        const { data: authData, error: authError } =
          await supabase.auth.admin.createUser({
            email: submission.candidate_email,
            password: generatedPassword,
            email_confirm: true,
            user_metadata: {
              first_name: firstName,
              last_name: lastName,
            },
          });

        if (authError) {
          console.error(
            `[onboard-test-passer] Failed to create Supabase user: ${authError.message}`,
          );
          return res.status(500).json({
            error: `Failed to create auth account: ${authError.message}`,
          });
        }

        // Create trainee record
        let trainee;
        try {
          trainee = await storage.createTrainee({
            first_name: firstName,
            last_name: lastName,
            email: submission.candidate_email,
            id: authData.user.id,
            assigned_client_id: assignedClientId || undefined,
          });
        } catch (dbError) {
          console.error(
            `[onboard-test-passer] DB insert failed, rolling back auth user`,
          );
          await supabase.auth.admin.deleteUser(authData.user.id);
          throw dbError;
        }

        // Mark the test submission as invited
        await storage.markTestSubmissionInvited(submissionId);

        console.log(
          `[onboard-test-passer] Onboarded ${submission.candidate_email} from test submission`,
        );

        res.status(201).json({ trainee, generatedPassword });
      } catch (error) {
        console.error("Error onboarding test passer:", error);
        res.status(500).json({ error: "Failed to onboard test passer" });
      }
    },
  );

  // Send welcome email to newly onboarded trainee
  app.post(
    "/api/admin/send-onboard-email",
    isSupabaseAuthenticated,
    async (req, res) => {
      try {
        const { email, password, firstName } = req.body;
        if (!email || !password || !firstName) {
          return res
            .status(400)
            .json({ error: "email, password, and firstName are required" });
        }

        const trainingAppUrl =
          process.env.VITE_TRAINING_APP_URL ||
          "https://jumpseat-training.replit.app";

        await sendEmail(
          email,
          "We need to talk.",
          `<p>We had 1,933 applications for the Applier role at Jumpseat (jumpseatapplier.com).</p>
<p>You scored in the top 0.4%.</p>
<p>That's not a typo. You crushed it.</p>
<p>Let that satisfying feeling sink in...</p>
<br>
<p>Now forget it. Because the hard part starts now.</p>
<p>We would love to have you on the team. Here's what happens next.</p>
<br>
<br>
<p><strong>Step 1: Training</strong></p>
<p>SOPs are great but this is better.</p>
<p>Once you finish, you'll know exactly how to crush it as an applier.</p>
<p>Login here: <a href="${trainingAppUrl}">Jumpseatacademy.com</a></p>
<p>Username: ${email}</p>
<p>Password: ${password}</p>
<br>
<p><strong>Step 2: Trial week</strong></p>
<p>Upon completing the training account within our hub will be generated.</p>
<p>A one week test period will start.</p>
<br>
<p>This will determine if we take you on officially.</p>
<br>
<p>You will be paid for this of course.</p>
<p>Login here: <a href="https://jumpseathub.com">Jumpseathub.com</a></p>
<p>Username: Same as above</p>
<p>Password: Same as above</p>
<p>You will have one week to get up to speed applying. By the 7th day we expect you to be at around 50 applications.</p>
<br>
<p><strong>Step 3: Join the team</strong></p>
<p>Do well. You're officially part of the team. No politics, no red tape.</p>
<br>
<p>Feel free to reach out with any questions.</p>
<br>
<br>
<p>I wish you the best of luck.</p>
<p>-W.W.</p>`,
        );

        console.log(`[send-onboard-email] Sent welcome email to ${email}`);
        res.json({ success: true });
      } catch (error) {
        console.error("[send-onboard-email] Failed to send email:", error);
        res.status(500).json({
          error: "Failed to send welcome email. Gmail may not be configured.",
        });
      }
    },
  );

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  return httpServer;
}
