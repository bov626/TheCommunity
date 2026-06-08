import {
  MEMBER_DOCUMENTS_BUCKET,
  isMemberDocumentStoragePath,
} from "@shared/memberDocumentStorage";
import { supabase, isSupabaseConfigured } from "./supabase";

function assertStorage() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase storage is not configured");
  }
  return supabase;
}

export async function createSignedMemberDocumentUploadUrl(objectPath: string) {
  const client = assertStorage();
  const { data, error } = await client.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .createSignedUploadUrl(objectPath);
  if (error) throw error;
  return {
    uploadURL: data.signedUrl,
    objectPath,
    token: data.token,
  };
}

export async function createSignedMemberDocumentDownloadUrl(
  objectPath: string,
  expiresInSeconds = 3600,
) {
  const client = assertStorage();
  const { data, error } = await client.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .createSignedUrl(objectPath, expiresInSeconds);
  if (error) throw error;
  if (!data?.signedUrl) {
    throw new Error("Failed to create download URL");
  }
  return data.signedUrl;
}

export async function deleteMemberStorageObject(
  objectPath: string | null | undefined,
): Promise<void> {
  if (!objectPath || !isMemberDocumentStoragePath(objectPath)) return;
  const client = assertStorage();
  const { error } = await client.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .remove([objectPath]);
  if (error) throw error;
}
