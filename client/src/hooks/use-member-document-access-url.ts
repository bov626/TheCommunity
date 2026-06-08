import { useEffect, useState } from "react";
import { resolveMemberDocumentAccessUrl } from "@/lib/memberDocumentStorage";

export function useMemberDocumentAccessUrl(
  storedPathOrUrl: string | null | undefined,
) {
  const [accessUrl, setAccessUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!storedPathOrUrl) {
      setAccessUrl(null);
      return;
    }
    if (
      storedPathOrUrl.startsWith("data:") ||
      storedPathOrUrl.startsWith("http")
    ) {
      setAccessUrl(storedPathOrUrl);
      return;
    }

    let cancelled = false;
    setLoading(true);
    resolveMemberDocumentAccessUrl(storedPathOrUrl)
      .then((url) => {
        if (!cancelled) setAccessUrl(url);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storedPathOrUrl]);

  return { accessUrl, loading };
}
