import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

type PreviewType = "first" | "recurring";

export default function AdminCaptainsLogPreviewPage() {
  const [firstHtml, setFirstHtml] = useState<string>("");
  const [recurringHtml, setRecurringHtml] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<PreviewType>("first");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    apiFetch("/api/admin/captains-log-preview")
      .then((res) => res.json())
      .then((data: { first: string; recurring: string }) => {
        setFirstHtml(data.first ?? "");
        setRecurringHtml(data.recurring ?? "");
      })
      .catch((e) => setError(e?.message ?? "Failed to load preview"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 text-white">
        <p>Loading preview…</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-6 text-white">
        <p className="text-red-400">{error}</p>
      </div>
    );
  }

  const html = tab === "first" ? firstHtml : recurringHtml;

  async function sendSampleToInbox() {
    setSending(true);
    try {
      const res = await apiFetch("/api/admin/captains-log-send-test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to send");
      toast.success(`Sample emails sent to ${data.sentTo}. Check your inbox.`);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to send sample emails");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-white mb-2">Captain's Log – Email Preview</h1>
      <p className="text-gray-400 text-sm mb-4">
        How the email will look in the inbox. Toggle to see first-time vs recurring.
      </p>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab("first")}
          className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
            tab === "first"
              ? "bg-red-600 text-white"
              : "bg-zinc-800 text-gray-300 hover:bg-zinc-700"
          }`}
        >
          First email
        </button>
        <button
          type="button"
          onClick={() => setTab("recurring")}
          className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
            tab === "recurring"
              ? "bg-red-600 text-white"
              : "bg-zinc-800 text-gray-300 hover:bg-zinc-700"
          }`}
        >
          Recurring
        </button>
        <button
          type="button"
          onClick={sendSampleToInbox}
          disabled={sending}
          className="ml-auto px-4 py-1.5 rounded text-sm font-medium bg-zinc-700 text-white hover:bg-zinc-600 disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send sample to my inbox"}
        </button>
      </div>
      <div className="border border-zinc-700 rounded-lg overflow-hidden bg-zinc-900/50">
        <iframe
          title="Captain's Log email preview"
          srcDoc={html}
          className="w-full min-h-[640px] border-0 bg-transparent"
          sandbox="allow-same-origin"
          style={{ maxWidth: 640 }}
        />
      </div>
    </div>
  );
}
