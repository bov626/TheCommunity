import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { Trio } from "ldrs/react";
import "ldrs/react/Trio.css";
import { AnnotatedLoader, ldrsAnimDefaults } from "@/components/AnnotatedLoader";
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
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentUser || currentUser.role !== "Applier") {
      setIsLoading(false);
      return;
    }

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
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [currentUser]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <AnnotatedLoader text="Loading clients...">
          <Trio {...ldrsAnimDefaults} speed={1.1} />
        </AnnotatedLoader>
      </div>
    );
  }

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
