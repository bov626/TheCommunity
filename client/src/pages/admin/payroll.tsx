import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Loader2, Crown, DollarSign, Calendar as CalendarIcon, Users as UsersIcon, History } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";

type PayrollRow = {
  userId: string;
  name: string;
  role: "applier" | "trainee";
  email: string;
  wiseHandle?: string | null;
  appsThisWeek: number;
  /** Applications per day of week: [Sun, Mon, Tue, Wed, Thu, Fri, Sat] */
  appsByDay?: number[];
  interviewsThisWeek: number;
  offersThisWeek: number;
  hoursThisWeek: number;
  basePaySuggested: number;
  interviewBonusSuggested: number;
  offerBonusSuggested: number;
  leaderboardBonusSuggested: number;
  suggestedTotal: number;
  alreadyPaidThisWeek: number;
  isLeaderboardTop1: boolean;
};

type PayrollSummaryResponse = {
  weekStart: string;
  weekEnd: string;
  rows: PayrollRow[];
};

export default function AdminPayrollPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedRow, setSelectedRow] = useState<PayrollRow | null>(null);
  const [payAmount, setPayAmount] = useState<string>("");
  const [payNotes, setPayNotes] = useState<string>("");
  const [isPaying, setIsPaying] = useState(false);
  const [historyRow, setHistoryRow] = useState<PayrollRow | null>(null);
  const [wiseSyncing, setWiseSyncing] = useState(false);
  const [wiseForce, setWiseForce] = useState(false);
  const [weekFilter, setWeekFilter] = useState<"current" | "previous">("current");

  const { data, isLoading, error, refetch } = useQuery<PayrollSummaryResponse>({
    queryKey: ["admin-payroll", weekFilter],
    queryFn: async ({ queryKey }) => {
      const week = queryKey[1] as "current" | "previous";
      const res = await apiFetch(
        `/api/admin/payroll?week=${encodeURIComponent(week)}`,
      );
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to load payroll summary");
      }
      return res.json();
    },
    staleTime: 0,
  });

  // Payout history: Wise is the source of truth (only synced transfers from Wise)
  const { data: wisePayouts = [] } = useQuery({
    queryKey: ["applier-wise-payouts", historyRow?.userId],
    queryFn: async () => {
      if (!historyRow?.userId) return [];
      const res = await apiFetch(`/api/appliers/${historyRow.userId}/wise-payouts`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!historyRow?.userId,
  });

  const currentWeekStartKey = data?.weekStart
    ? String(data.weekStart).slice(0, 10)
    : null;
  const payoutHistoryByWeek = (() => {
    const byWeek: Record<string, number> = {};
    const payouts = wisePayouts as {
      pay_period_start?: string;
      earned_date?: string;
      amount: number;
    }[];
    for (const e of payouts) {
      const weekKey = e.pay_period_start?.slice(0, 10) ?? (e.earned_date?.slice(0, 10) ?? "");
      if (!weekKey) continue;
      byWeek[weekKey] = (byWeek[weekKey] || 0) + Number(e.amount);
    }
    return Object.entries(byWeek)
      .map(([weekKey, amount]) => ({ weekKey, amount }))
      .sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  })();

  useEffect(() => {
    if (!selectedRow && data?.rows?.length) {
      // Reset pay fields when closing modal
      setPayAmount("");
      setPayNotes("");
    }
  }, [selectedRow, data?.rows]);

  const handleOpenPayModal = (row: PayrollRow) => {
    setSelectedRow(row);
    const remaining = Math.max(0, row.suggestedTotal - row.alreadyPaidThisWeek);
    setPayAmount(remaining.toFixed(2));
    setPayNotes("");
  };

  const handleConfirmPay = async () => {
    if (!selectedRow) return;
    const amountNumber = Number(payAmount);
    if (!amountNumber || amountNumber <= 0 || Number.isNaN(amountNumber)) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }

    setIsPaying(true);
    try {
      const res = await apiFetch(`/api/admin/payroll/${selectedRow.userId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountNumber,
          notes: payNotes || undefined,
          week: weekFilter,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to record payout");
      }
      toast({ title: "Payout recorded" });
      const paidUserId = selectedRow.userId;
      setSelectedRow(null);
      setPayAmount("");
      setPayNotes("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["applier-wise-payouts", paidUserId] });
    } catch (err: any) {
      toast({
        title: "Failed to record payout",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsPaying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p>Loading payroll summary...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center text-red-400">
          <p className="font-semibold mb-2">Failed to load payroll</p>
          <p className="text-sm text-muted-foreground">
            {(error as any)?.message || "Please refresh the page and try again."}
          </p>
        </div>
      </div>
    );
  }

  const { weekStart, weekEnd, rows } = data;
  // Sort by apps descending (backend also sorts; ensure consistency)
  const sortedRows = [...(rows ?? [])].sort(
    (a, b) => (b.appsThisWeek ?? 0) - (a.appsThisWeek ?? 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Payroll</h1>
          <p className="text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
            <CalendarIcon className="w-4 h-4" />
            <span>
              {weekFilter === "previous" ? "Previous" : "Current"} pay period:{" "}
              <span className="font-medium text-white">
                {new Date(weekStart).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}{" "}
                –{" "}
                {new Date(weekEnd).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </span>
            <div className="flex gap-1">
              <Button
                variant={weekFilter === "current" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setWeekFilter("current")}
              >
                This week
              </Button>
              <Button
                variant={weekFilter === "previous" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setWeekFilter("previous")}
              >
                Previous week
              </Button>
            </div>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-white/15 text-muted-foreground hover:text-white"
            disabled={wiseSyncing}
            onClick={async () => {
              setWiseSyncing(true);
              try {
                const params = new URLSearchParams();
                if (wiseForce) params.set("force", "1");
                const url = params.toString()
                  ? `/api/admin/payroll/wise-sync?${params}`
                  : "/api/admin/payroll/wise-sync";
                const res = await apiFetch(url, { method: "POST" });
                if (!res.ok) {
                  const err = await res.json().catch(() => ({}));
                  throw new Error((err as { error?: string }).error ?? "Sync failed");
                }
                const result = await res.json();
                const desc = `${result.synced} new, ${result.skipped} already synced${result.unmatched > 0 ? `, ${result.unmatched} unmatched` : ""}. Payout history is from Wise.`;
                toast({ title: "Wise sync complete", description: desc });
                queryClient.invalidateQueries({ queryKey: ["admin-payroll"] });
                queryClient.invalidateQueries({ queryKey: ["applier-wise-payouts"] });
              } catch (e: any) {
                toast({
                  title: "Wise sync failed",
                  description: e?.message ?? "Check WISE_API_KEY and WISE_PROFILE_ID.",
                  variant: "destructive",
                });
              } finally {
                setWiseSyncing(false);
              }
            }}
          >
            {wiseSyncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : null}
            Sync from Wise
          </Button>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer" title="Delete existing Wise-synced records and re-match">
            <input
              type="checkbox"
              checked={wiseForce}
              onChange={(e) => setWiseForce(e.target.checked)}
              className="rounded border-white/20"
            />
            Force re-sync
          </label>
          <Badge variant="outline" className="bg-white/5 border-white/10 text-xs flex items-center gap-1">
            <UsersIcon className="w-3 h-3" /> {sortedRows.length} people
          </Badge>
        </div>
      </div>

      <Card className="bg-[#111] border-white/10 overflow-hidden">
        <CardHeader className="border-b border-white/10">
          <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
            <DollarSign className="w-4 h-4 text-primary" />
            Weekly payout recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-0">
              <thead className="bg-black/40 border-b border-white/10">
                <tr>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Person
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Apps
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <div className="flex gap-0.5 w-[188px]" title="Sun–Sat">
                      {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                        <div key={i} className="w-6 flex-shrink-0 flex items-center justify-center text-[10px] font-semibold text-muted-foreground">
                          {d}
                        </div>
                      ))}
                    </div>
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Int
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Off
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Hrs
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Base
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Bonus
                  </th>
                  <th className="px-2 py-2 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Suggested
                  </th>
                  <th className="px-2 py-2 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider sticky right-0 bg-[#111] shadow-[-4px_0_8px_rgba(0,0,0,0.3)] z-10">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-4 py-6 text-center text-muted-foreground text-sm"
                    >
                      No activity this week yet.
                    </td>
                  </tr>
                ) : (
                  sortedRows.map((row) => {
                    const bonusTotal =
                      row.interviewBonusSuggested +
                      row.offerBonusSuggested +
                      row.leaderboardBonusSuggested;
                    const remaining = Math.max(
                      0,
                      row.suggestedTotal - row.alreadyPaidThisWeek,
                    );
                    return (
                      <tr
                        key={row.userId}
                        className="border-b border-white/5 hover:bg-white/[0.03]"
                      >
                        <td className="px-2 py-3 align-middle">
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {row.isLeaderboardTop1 && (
                                <Crown className="w-3 h-3 flex-shrink-0 text-yellow-400" />
                              )}
                              <span className="font-medium text-white truncate">
                                {row.name}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "h-4 text-[10px] px-1.5 flex-shrink-0",
                                  row.role === "trainee"
                                    ? "border-amber-500/30 text-amber-400/90"
                                    : "border-white/15 text-muted-foreground",
                                )}
                              >
                                {row.role === "applier" ? "Applier" : "Trainee"}
                              </Badge>
                            </div>
                            <span className="text-xs text-muted-foreground truncate mt-0.5 block">
                              {row.email}
                            </span>
                            {row.wiseHandle && (
                              <span className="text-[11px] text-primary mt-0.5 truncate block">
                                Wise: {row.wiseHandle}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          {row.appsThisWeek}
                        </td>
                        <td className="px-2 py-3 align-middle">
                          <div className="flex gap-0.5 w-[188px]" title="Applications by day (Sun–Sat)">
                            {(row.appsByDay ?? [0,0,0,0,0,0,0]).map((count, i) => (
                              <div
                                key={i}
                                className={cn(
                                  "w-6 h-6 rounded flex flex-col items-center justify-center text-[10px] font-medium flex-shrink-0",
                                  count === 0
                                    ? "bg-white/5 text-muted-foreground"
                                    : "bg-primary/15 text-primary",
                                )}
                              >
                                {count}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          {row.interviewsThisWeek}
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          {row.offersThisWeek}
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          {row.hoursThisWeek.toFixed(1)}
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          ${row.basePaySuggested.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 align-middle text-sm text-muted-foreground">
                          ${bonusTotal.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 align-middle text-sm font-medium text-white">
                          ${row.suggestedTotal.toFixed(2)}
                        </td>
                        <td className="px-2 py-3 align-middle text-right sticky right-0 bg-[#0a0a0a] shadow-[-4px_0_8px_rgba(0,0,0,0.4)] z-10">
                          <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs text-muted-foreground hover:text-white"
                            onClick={() => setHistoryRow(row)}
                            title="Payout history"
                          >
                            <History className="w-3.5 h-3.5 mr-1" />
                            History
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs border-white/15"
                            onClick={() => handleOpenPayModal(row)}
                          >
                            Pay
                          </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {sortedRows.length > 0 && (
                <tfoot className="bg-black/40 border-t-2 border-white/10">
                  <tr className="text-sm font-semibold">
                    <td className="px-2 py-3 text-muted-foreground">Total</td>
                    <td className="px-2 py-3 text-white">
                      {sortedRows.reduce((s, r) => s + (r.appsThisWeek ?? 0), 0)}
                    </td>
                    <td className="px-2 py-3" />
                    <td className="px-2 py-3 text-white">
                      {sortedRows.reduce((s, r) => s + (r.interviewsThisWeek ?? 0), 0)}
                    </td>
                    <td className="px-2 py-3 text-white">
                      {sortedRows.reduce((s, r) => s + (r.offersThisWeek ?? 0), 0)}
                    </td>
                    <td className="px-2 py-3 text-white">
                      {sortedRows
                        .reduce((s, r) => s + (r.hoursThisWeek ?? 0), 0)
                        .toFixed(1)}
                    </td>
                    <td className="px-2 py-3 text-white">
                      $
                      {sortedRows
                        .reduce((s, r) => s + (r.basePaySuggested ?? 0), 0)
                        .toFixed(2)}
                    </td>
                    <td className="px-2 py-3 text-white">
                      $
                      {sortedRows
                        .reduce(
                          (s, r) =>
                            s +
                            (r.interviewBonusSuggested ?? 0) +
                            (r.offerBonusSuggested ?? 0) +
                            (r.leaderboardBonusSuggested ?? 0),
                          0,
                        )
                        .toFixed(2)}
                    </td>
                    <td className="px-2 py-3 text-primary font-medium">
                      $
                      {sortedRows
                        .reduce((s, r) => s + (r.suggestedTotal ?? 0), 0)
                        .toFixed(2)}
                    </td>
                    <td className="px-2 py-3 sticky right-0 bg-black/60 z-10" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedRow}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedRow(null);
            setPayAmount("");
            setPayNotes("");
          }
        }}
      >
        <DialogContent className="bg-[#0a0a0a] border-white/10 text-white sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              {selectedRow
                ? `Pay ${selectedRow.name}`
                : "Pay Applier"}
            </DialogTitle>
          </DialogHeader>
          {selectedRow && (
            <div className="space-y-4 py-2">
              <div className="text-sm text-muted-foreground space-y-1">
                <p>
                  Suggested total:{" "}
                  <span className="font-semibold text-white">
                    ${selectedRow.suggestedTotal.toFixed(2)}
                  </span>
                </p>
                <p>
                  Already recorded this week:{" "}
                  <span className="font-semibold text-white">
                    ${selectedRow.alreadyPaidThisWeek.toFixed(2)}
                  </span>
                </p>
                <p>
                  Remaining (suggested):{" "}
                  <span className="font-semibold text-white">
                    $
                    {Math.max(
                      0,
                      selectedRow.suggestedTotal -
                        selectedRow.alreadyPaidThisWeek,
                    ).toFixed(2)}
                  </span>
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">
                  Amount to record
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="bg-white/5 border-white/10"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">
                  Notes (optional)
                </label>
                <Input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Week of May 5, manual adjustment, Wise ref..."
                  className="bg-white/5 border-white/10"
                />
              </div>

              {selectedRow.wiseHandle && (
                <div className="text-xs text-muted-foreground border border-white/10 rounded-md p-2 bg-white/5">
                  <p className="font-semibold text-white mb-1">
                    Wise payment hint
                  </p>
                  <p>
                    Send to Wise handle:{" "}
                    <span className="font-mono text-primary">
                      {selectedRow.wiseHandle}
                    </span>
                    . After completing the transfer, this amount will be
                    recorded here for history and math.
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRow(null);
                setPayAmount("");
                setPayNotes("");
              }}
              className="border-white/10 hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmPay}
              disabled={isPaying}
              className="bg-primary hover:bg-primary/90"
            >
              {isPaying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Record Payout"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payout history sheet — only when clicking into a specific applier */}
      <Sheet open={!!historyRow} onOpenChange={(open) => !open && setHistoryRow(null)}>
        <SheetContent className="bg-[#0a0a0a] border-white/10 text-white w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-white">
              {historyRow ? `${historyRow.name} — Payout history` : "Payout history"}
            </SheetTitle>
          </SheetHeader>
          <p className="text-xs text-muted-foreground mt-2">
            From Wise only. Use &quot;Sync from Wise&quot; on the Payroll page to pull sent payments.
          </p>
          <div className="mt-6">
            {payoutHistoryByWeek.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payouts from Wise yet. Sync from Wise after sending payments.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-xs text-muted-foreground uppercase">
                    <th className="pb-2 pr-4">Week</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutHistoryByWeek.map(({ weekKey, amount }) => {
                    const start = new Date(weekKey + "T12:00:00");
                    const end = new Date(start);
                    end.setDate(end.getDate() + 7);
                    const weekLabel =
                      start.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
                      " – " +
                      end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    return (
                      <tr key={weekKey} className="border-b border-white/5">
                        <td className="py-2 pr-4 text-muted-foreground">{weekLabel}</td>
                        <td className="py-2 text-right font-medium text-white">
                          ${amount.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-white/10">
                  <tr className="text-sm font-semibold">
                    <td className="pt-3 pr-4 text-muted-foreground">Total</td>
                    <td className="pt-3 text-right text-white">
                      $
                      {payoutHistoryByWeek
                        .reduce((s, { amount }) => s + amount, 0)
                        .toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

