import type { Request, Response, NextFunction } from "express";
import { isAdminEmail } from "@shared/adminAccess";
import { supabase, isSupabaseConfigured } from "./supabase";

export type AdminRequest = Request & {
  adminEmail?: string;
  adminUserId?: string;
};

export async function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!isSupabaseConfigured || !supabase) {
      return res.status(503).json({ error: "Supabase not configured" });
    }
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const token = authHeader.slice(7);
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);
    if (error || !user?.email) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!isAdminEmail(user.email)) {
      return res.status(403).json({ error: "Admin access required" });
    }
    req.adminEmail = user.email;
    req.adminUserId = user.id;
    next();
  } catch (e) {
    console.error("[adminAuth]", e);
    res.status(500).json({ error: "Auth failed" });
  }
}
