# My Clients Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a `/clients` page for appliers listing all their assigned clients, each in an expandable card, by extracting the existing client context block from queue.tsx into a shared `ClientCard` component.

**Architecture:** Extract the inline client context JSX from `queue.tsx` (lines 461–571) plus `downloadDocument` into a new `ClientCard` component. Queue.tsx uses it with full props (ClientGPT, multi-client selector). The new `/clients` page uses it with only `client` + `documents` props.

**Tech Stack:** React, TypeScript, shadcn/ui, Framer Motion, Lucide icons, Wouter routing.

---

### Task 1: Create `ClientCard` shared component

**Files:**
- Create: `client/src/components/ClientCard.tsx`

**Step 1: Create the file with this exact content**

```tsx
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

interface ClientCardProps {
  client: Client;
  documents: ClientDocument[];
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadDocument("cover_letter_A")}
            data-testid="button-download-cover-letter-narrative"
          >
            <FileText className="w-4 h-4 mr-2" />
            CL (Narrative)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadDocument("cover_letter_B")}
            data-testid="button-download-cover-letter-exact-match"
          >
            <FileText className="w-4 h-4 mr-2" />
            CL (Exact Match)
          </Button>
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
```

**Step 2: Type-check**

```bash
npm run check
```

Expected: No new errors from this file.

**Step 3: Commit**

```bash
git add client/src/components/ClientCard.tsx
git commit -m "feat: extract ClientCard shared component from queue"
```

---

### Task 2: Refactor `queue.tsx` to use `ClientCard`

**Files:**
- Modify: `client/src/pages/queue.tsx`

**Step 1: Add the import at the top of queue.tsx (after the existing imports)**

After the line:
```tsx
import { ClientDetailsPanel } from "./applier/client-details-preview";
```

Replace it with:
```tsx
import { ClientCard } from "@/components/ClientCard";
```

(The `ClientDetailsPanel` import is no longer needed directly in queue.tsx since `ClientCard` uses it internally.)

**Step 2: Remove state and logic that moved into `ClientCard`**

In `queue.tsx`, remove these two items that are now inside `ClientCard`:

1. The `showClientDetails` state (line 98):
```tsx
// DELETE this line:
const [showClientDetails, setShowClientDetails] = useState(false);
```

2. The `downloadDocument` function (lines 202–231) — delete the entire function.

**Step 3: Replace the inline client context JSX with `<ClientCard>`**

Find the block starting at (approximately):
```tsx
{assignedClient && (
  <div className="bg-muted/40 border border-border rounded-lg p-4 space-y-2">
```
...and ending at the closing `</div>` before the ClientGPT floating panel comment (line ~572).

Replace the entire block with:
```tsx
{assignedClient && (
  <ClientCard
    client={assignedClient}
    documents={clientDocuments}
    onClientGPT={() => {
      setShowClientGPT(!showClientGPT);
      if (showClientGPT) {
        handleClearGPT();
      }
    }}
    clientGPTDisabled={!activeJob}
    allClients={assignedClients.length > 1 ? assignedClients : undefined}
    selectedClientId={selectedClientId ?? undefined}
    onClientChange={setSelectedClientId}
  />
)}
```

**Step 4: Remove now-unused imports from queue.tsx**

Remove from the lucide-react import block any icons that are only used in the extracted block and nowhere else. Check if these are still used elsewhere in queue.tsx:
- `ChevronDown` — still used? Search the file. If not, remove.

Also remove `AnimatePresence` and `motion` imports if they are no longer used in queue.tsx (they may still be used for the ClientGPT floating panel — keep them if so).

**Step 5: Type-check**

```bash
npm run check
```

Fix any type errors before continuing.

**Step 6: Manual smoke test**

Run `npm run dev` and navigate to `/queue`. Verify:
- Client name still shows
- Download buttons still work
- ClientGPT button still works (enable after starting a review)
- "Client Details" toggle still expands/collapses
- Multi-client selector still works (if you have a test applier with 2+ clients)

**Step 7: Commit**

```bash
git add client/src/pages/queue.tsx
git commit -m "refactor: queue uses shared ClientCard component"
```

---

### Task 3: Create the `/clients` page

**Files:**
- Create: `client/src/pages/applier/my-clients.tsx`

**Step 1: Create the file with this exact content**

```tsx
import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { fetchApplier, fetchClients, fetchClientDocuments } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { ClientCard } from "@/components/ClientCard";
import type { Client, ClientDocument } from "@shared/schema";

export default function MyClientsPage() {
  const { currentUser } = useUser();
  const [clients, setClients] = useState<Client[]>([]);
  const [documentsByClient, setDocumentsByClient] = useState<
    Record<string, ClientDocument[]>
  >({});

  useEffect(() => {
    if (!currentUser || currentUser.role !== "Applier") return;

    fetchApplier(currentUser.id)
      .then((applier) => {
        const assignedIds = applier.assigned_client_ids || [];
        if (assignedIds.length === 0) return;

        return fetchClients().then((allClients) => {
          const assigned = allClients.filter((c) => assignedIds.includes(c.id));
          setClients(assigned);

          // Fetch documents for all assigned clients in parallel
          return Promise.all(
            assigned.map((c) =>
              fetchClientDocuments(c.id).then((docs) => ({ id: c.id, docs })),
            ),
          ).then((results) => {
            const byClient: Record<string, ClientDocument[]> = {};
            for (const { id, docs } of results) {
              byClient[id] = docs;
            }
            setDocumentsByClient(byClient);
          });
        });
      })
      .catch(console.error);
  }, [currentUser]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Clients</h1>
        <p className="text-muted-foreground">
          {clients.length === 0
            ? "No clients assigned yet"
            : `${clients.length} client${clients.length === 1 ? "" : "s"} assigned`}
        </p>
      </div>

      <div className="space-y-4">
        {clients.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="p-12 text-center">
              <div className="text-muted-foreground space-y-2">
                <Users className="w-12 h-12 mx-auto opacity-30" />
                <h3 className="text-lg font-medium">No clients assigned</h3>
                <p className="text-sm">
                  Clients will appear here once an admin assigns them to you.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          clients.map((client) => (
            <ClientCard
              key={client.id}
              client={client}
              documents={documentsByClient[client.id] ?? []}
            />
          ))
        )}
      </div>
    </div>
  );
}
```

**Step 2: Type-check**

```bash
npm run check
```

Fix any errors before continuing.

**Step 3: Commit**

```bash
git add client/src/pages/applier/my-clients.tsx
git commit -m "feat: add My Clients page for appliers"
```

---

### Task 4: Register route in `App.tsx`

**Files:**
- Modify: `client/src/App.tsx`

**Step 1: Add the import**

After this line:
```tsx
import AppliedPage from "@/pages/applier/applied";
```

Add:
```tsx
import MyClientsPage from "@/pages/applier/my-clients";
```

**Step 2: Add the route**

Inside the `<Switch>` block, after:
```tsx
<Route path="/applied" component={AppliedPage} />
```

Add:
```tsx
<Route path="/clients" component={MyClientsPage} />
```

**Step 3: Type-check**

```bash
npm run check
```

**Step 4: Commit**

```bash
git add client/src/App.tsx
git commit -m "feat: register /clients route"
```

---

### Task 5: Add nav item in `layout.tsx`

**Files:**
- Modify: `client/src/components/layout.tsx`

**Step 1: Add the nav item**

Find `applierNavItems` (around line 100):
```tsx
const applierNavItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: Briefcase, label: "Review Queue", href: "/queue" },
  { icon: Send, label: "Applied", href: "/applied" },
  { icon: Trophy, label: "Leaderboard", href: "/leaderboard" },
];
```

Replace with:
```tsx
const applierNavItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: Briefcase, label: "Review Queue", href: "/queue" },
  { icon: Send, label: "Applied", href: "/applied" },
  { icon: Users, label: "My Clients", href: "/clients" },
  { icon: Trophy, label: "Leaderboard", href: "/leaderboard" },
];
```

Note: `Users` is already imported at the top of `layout.tsx` (line 12).

**Step 2: Type-check**

```bash
npm run check
```

**Step 3: Manual end-to-end test**

Run `npm run dev` as an applier and verify:
- "My Clients" appears in the sidebar between "Applied" and "Leaderboard"
- Clicking it navigates to `/clients`
- Each assigned client renders as a card
- "Client Details" expands inline with the full `ClientDetailsPanel`
- Download buttons work
- No ClientGPT button appears (correct — no active job context here)

**Step 4: Commit**

```bash
git add client/src/components/layout.tsx
git commit -m "feat: add My Clients nav item for appliers"
```
