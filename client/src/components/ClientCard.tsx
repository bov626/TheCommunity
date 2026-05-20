import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  MessageSquare,
  User,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { ClientDetailsPanel } from "@/pages/applier/client-details-preview";
import type { Client, ClientDocument } from "@shared/schema";

interface CoverLetterButton {
  type: "cover_letter_A" | "cover_letter_B";
  label: string;
}

const DEFAULT_COVER_LETTERS: CoverLetterButton[] = [
  { type: "cover_letter_A", label: "CL (Narrative)" },
  { type: "cover_letter_B", label: "CL (Exact Match)" },
];

interface ClientCardProps {
  client: Client;
  documents: ClientDocument[];
  coverLetters?: CoverLetterButton[];
  // Queue-specific: ClientGPT button
  onClientGPT?: () => void;
  clientGPTDisabled?: boolean;
  // Queue-specific: multi-client selector
  allClients?: Client[];
  selectedClientId?: string;
  onClientChange?: (id: string) => void;
}

export function ClientCard({
  client,
  documents,
  coverLetters = DEFAULT_COVER_LETTERS,
  onClientGPT,
  clientGPTDisabled,
  allClients,
  selectedClientId,
  onClientChange,
}: ClientCardProps) {
  const [showClientDetails, setShowClientDetails] = useState(false);

  const downloadDocument = async (
    type: "resume_improved" | "cover_letter_A" | "cover_letter_B",
  ) => {
    const doc = documents.find((d) => d.document_type === type);
    if (!doc) {
      toast.error("No document uploaded for this client");
      return;
    }

    const url = `/api/clients/${client.id}/documents/${doc.document_type}/download`;

    try {
      const res = await apiFetch(url);
      if (!res.ok) throw new Error("Download failed");

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = doc.file_name;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download document");
    }
  };

  return (
    <div className="bg-muted/40 border border-border rounded-lg p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
            {client.first_name?.[0]}
            {client.last_name?.[0]}
          </div>
          <div>
            <div
              className="text-sm font-medium"
              data-testid="text-client-name"
            >
              {client.first_name} {client.last_name}
            </div>
          </div>
          {allClients && allClients.length > 1 && onClientChange && (
            <Select
              value={selectedClientId || undefined}
              onValueChange={onClientChange}
            >
              <SelectTrigger className="w-[180px] bg-[#111] border-white/10">
                <User className="w-4 h-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Select client" />
              </SelectTrigger>
              <SelectContent>
                {allClients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.first_name} {c.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadDocument("resume_improved")}
            data-testid="button-download-resume"
          >
            <FileText className="w-4 h-4 mr-2" />
            Resume
          </Button>
          {coverLetters.map((cl) => (
            <Button
              key={cl.type}
              variant="outline"
              size="sm"
              onClick={() => downloadDocument(cl.type)}
              data-testid={`button-download-${cl.type}`}
            >
              <FileText className="w-4 h-4 mr-2" />
              {cl.label}
            </Button>
          ))}
          {onClientGPT && (
            <Button
              variant="outline"
              size="sm"
              disabled={clientGPTDisabled}
              title={clientGPTDisabled ? "Start reviewing a job first" : undefined}
              onClick={onClientGPT}
              data-testid="button-client-gpt"
            >
              <MessageSquare className="w-4 h-4 mr-2" />
              ClientGPT
            </Button>
          )}
        </div>
      </div>
      {/* Client Details toggle */}
      <button
        onClick={() => setShowClientDetails(!showClientDetails)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors"
        data-testid="button-client-details"
      >
        <User className="w-3.5 h-3.5" />
        <span>Client Details</span>
        <ChevronDown
          className={`w-3 h-3 transition-transform ${showClientDetails ? "rotate-180" : ""}`}
        />
      </button>
      {/* Expandable Client Details */}
      <AnimatePresence>
        {showClientDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-1">
              <ClientDetailsPanel client={client} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
