# Design: "My Clients" Page for Appliers

**Date:** 2026-03-06
**Route:** `/clients`
**Audience:** All appliers (including juniors)

## Goal

Give appliers a dedicated page to view all clients they are assigned to, with expandable detail panels per client.

## Component Extraction

The client context block in `queue.tsx` (lines 461–571) is currently inline JSX. It will be extracted into a new shared component:

**`client/src/components/ClientCard.tsx`**

Props:
- `client: Client` — the client to display
- `documents: ClientDocument[]` — for download buttons (Resume, CL Narrative, CL Exact Match)
- `onClientGPT?: () => void` — optional; only passed by queue (requires active job context)
- `clientGPTDisabled?: boolean` — optional; disables the button when no active job
- `allClients?: Client[]` — optional; only passed by queue for multi-client selector
- `selectedClientId?: string` — optional; current selection in queue
- `onClientChange?: (id: string) => void` — optional; only passed by queue

The download logic (`downloadDocument`) moves into the component since it only needs `client.id` + `documents`.

The expand/collapse of `ClientDetailsPanel` (currently in queue.tsx via AnimatePresence) also moves into the component.

## Consumers

**`queue.tsx`** — replaces inline client context JSX with `<ClientCard>`, passing all props including ClientGPT and multi-client selector. Zero behavior change.

**`my-clients.tsx`** — renders `<ClientCard>` for each assigned client. No ClientGPT prop, no multi-client selector prop.

## New Page: `client/src/pages/applier/my-clients.tsx`

- Fetches assigned clients: `fetchApplier(currentUser.id)` → `fetchClients()` → filter
- Fetches documents for each client in parallel
- Renders a list of `<ClientCard>` components
- Page header: "My Clients" with `{n} clients assigned` subtitle
- Empty state: dashed card with Users icon (consistent with queue empty state)

## Routing & Navigation

- **Route:** `/clients` added to `App.tsx`
- **Nav item:** `{ icon: Users, label: "My Clients", href: "/clients" }` added to `applierNavItems` in `layout.tsx`
- Visible to all appliers (no junior block)

## Files Changed

1. `client/src/components/ClientCard.tsx` — new shared component (extracted from queue)
2. `client/src/pages/queue.tsx` — replace inline client context with `<ClientCard>`
3. `client/src/pages/applier/my-clients.tsx` — new page
4. `client/src/App.tsx` — add route
5. `client/src/components/layout.tsx` — add nav item
