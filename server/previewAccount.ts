import type { Request } from "express";
import {
  PREVIEW_MEMBER_ID,
  PREVIEW_NEWBITE_ID,
  PREVIEW_QUEST_DONE_ID,
} from "./previewMockData";

const PREVIEW_MEMBER_IDS = new Set([
  PREVIEW_MEMBER_ID,
  PREVIEW_NEWBITE_ID,
  PREVIEW_QUEST_DONE_ID,
]);

export function getPreviewMemberId(req: Request): string {
  const header = req.headers["x-preview-member-id"];
  const id = typeof header === "string" ? header : PREVIEW_MEMBER_ID;
  if (PREVIEW_MEMBER_IDS.has(id)) return id;
  return PREVIEW_MEMBER_ID;
}
