import type { Express } from "express";
import crypto from "crypto";
import { requireAdmin } from "./adminAuth";
import { memberStorage } from "./memberStorage";
import { supabase } from "./supabase";
import { buildAdminMemberSummaries, buildAdminMemberDetail, deleteAdminMember, AdminMemberNotFoundError } from "./adminMemberService";

export function registerAdminMemberRoutes(app: Express) {
  app.get("/api/admin/members", requireAdmin, async (_req, res) => {
    try {
      const members = await buildAdminMemberSummaries();
      res.json(members);
    } catch (e) {
      console.error("[admin/members]", e);
      res.status(500).json({ error: "Failed to fetch members" });
    }
  });

  app.get("/api/admin/members/:id", requireAdmin, async (req, res) => {
    try {
      const member = await buildAdminMemberDetail(req.params.id);
      if (!member) {
        return res.status(404).json({ error: "Member not found" });
      }
      res.json(member);
    } catch (e) {
      console.error("[admin/members] detail", e);
      res.status(500).json({ error: "Failed to fetch member" });
    }
  });

  app.post("/api/admin/members", requireAdmin, async (req, res) => {
    try {
      const first_name = String(req.body?.first_name ?? "").trim();
      const last_name = String(req.body?.last_name ?? "").trim();
      const email = String(req.body?.email ?? "").trim().toLowerCase();

      if (!first_name || !last_name || !email) {
        return res.status(400).json({
          error: "first_name, last_name, and email are required",
        });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Invalid email address" });
      }

      const existing = await memberStorage.getMemberByEmail(email);
      if (existing) {
        return res
          .status(400)
          .json({ error: "A member with this email already exists" });
      }

      const generatedPassword = crypto
        .randomBytes(8)
        .toString("base64")
        .slice(0, 12);

      const { data: authData, error: authError } =
        await supabase.auth.admin.createUser({
          email,
          password: generatedPassword,
          email_confirm: true,
          user_metadata: {
            first_name,
            last_name,
          },
        });

      if (authError || !authData.user) {
        console.error("[admin/members] auth create failed:", authError?.message);
        return res.status(500).json({
          error: authError?.message || "Failed to create auth account",
        });
      }

      try {
        const member = await memberStorage.createMember({
          id: authData.user.id,
          email,
          first_name,
          last_name,
        });
        res.status(201).json({ member, generatedPassword });
      } catch (dbError) {
        console.error("[admin/members] DB insert failed, rolling back auth user");
        await supabase.auth.admin.deleteUser(authData.user.id);
        throw dbError;
      }
    } catch (e) {
      console.error("[admin/members] create", e);
      res.status(500).json({ error: "Failed to create member" });
    }
  });

  app.delete("/api/admin/members/:id", requireAdmin, async (req, res) => {
    try {
      await deleteAdminMember(req.params.id);
      res.status(204).send();
    } catch (e) {
      if (e instanceof AdminMemberNotFoundError) {
        return res.status(404).json({ error: "Member not found" });
      }
      console.error("[admin/members] delete", e);
      res.status(500).json({ error: "Failed to delete member" });
    }
  });
}
