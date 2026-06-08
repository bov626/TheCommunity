import type { Request, Response, NextFunction } from "express";
import { supabase, isSupabaseConfigured } from "./supabase";
import { memberStorage, type MemberRow } from "./memberStorage";

export type MemberRequest = Request & {
  member?: MemberRow;
  memberId?: string;
};

export async function requireMember(
  req: MemberRequest,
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

    let member = await memberStorage.getMemberByEmail(user.email);
    if (!member && user.id) {
      member = await memberStorage.getMember(user.id);
    }
    if (!member) {
      return res.status(403).json({
        error:
          "No community account found. Contact support to get access.",
      });
    }

    req.member = member;
    req.memberId = member.id;
    next();
  } catch (e) {
    console.error("[memberAuth]", e);
    res.status(500).json({ error: "Auth failed" });
  }
}

export function assertOwnResource(
  req: MemberRequest,
  resourceMemberId: string,
): boolean {
  return req.memberId === resourceMemberId;
}
