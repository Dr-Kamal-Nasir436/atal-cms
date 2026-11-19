// app/pharmacy/stock-alerts/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertTriangle, Loader2, PackageX, Clock, AlertOctagon, Boxes, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

type AlertFilter = "all" | "low" | "out" | "near-expiry" | "expired" | "negative";

const FILTERS: { value: AlertFilter; label: string; icon: any }[] = [
  { value: "all", label: "All Alerts", icon: AlertTriangle },
  { value: "low", label: "Low Stock", icon: Boxes },
  { value: "out", label: "Out of Stock", icon: PackageX },
  { value: "near-expiry", label: "Near Expiry", icon: Clock },
  { value: "expired", label: "Expired", icon: AlertOctagon },
  { value: "negative", label: "Negative Stock", icon: AlertOctagon },
];

function severityBadge(alertType: string) {
  switch (alertType) {
    case "out_of_stock":
      return <Badge variant="destructive">Out of Stock</Badge>;
    case "expired":
      return <Badge variant="destructive">Expired</Badge>;
    case "low_stock":
      return <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 dark:text-amber-400">Low Stock</Badge>;
    default:
      return <Badge variant="outline">OK</Badge>;
  }
}

export default function StockAlertsPage() {
  const { accessToken, user } = useAuthStore();
  const [filter, setFilter] = useState<AlertFilter>("all");
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  const loadAlerts = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filter !== "all") params.set("type", filter);
      const res = await fetch(`/api/pharmacy/inventory/low-stock?${params.toString()}`, {
        headers: authHeaders,
      });
      const json = await res.json();
      if (json.success) {
        setRows(json.data || []);
        setCounts(json.counts || {});
      } else {
        toast.error(json.error || "Failed to load stock alerts");
      }
    } catch (e) {
      toast.error("Failed to load stock alerts");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, filter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Stock Alerts.
      </div>
    );
  }

  const statCards: { key: AlertFilter; label: string; value: number; icon: any }[] = [
    { key: "low", label: "Low Stock", value: counts.low || 0, icon: Boxes },
    { key: "out", label: "Out of Stock", value: counts.out || 0, icon: PackageX },
    { key: "near-expiry", label: "Near Expiry", value: counts.nearExpiry || 0, icon: Clock },
    { key: "expired", label: "Expired", value: counts.expired || 0, icon: AlertOctagon },
    { key: "all", label: "Total Alerts", value: counts.total || 0, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6" /> Stock Alerts
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Batch-level alerts for low stock, out of stock, near expiry and expired medicines.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={loadAlerts} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((s) => {
          const active = filter === s.key;
          const Icon = s.icon;
          return (
            <button
              key={s.key}
              onClick={() => setFilter(s.key)}
              className={`text-left transition-all ${active ? "ring-2 ring-primary" : ""}`}
            >
              <Card>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                    <p className="text-xl font-semibold mt-1">{s.value}</p>
                  </div>
                  <Icon className={`h-8 w-8 ${s.value > 0 ? "text-destructive" : "text-muted-foreground"}`} />
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="p-0">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-2">
              <Boxes className="h-10 w-10" />
              <p>No stock alerts for the selected filter.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">On Hand</TableHead>
                  <TableHead className="text-right">Reorder</TableHead>
                  <TableHead>Earliest Expiry</TableHead>
                  <TableHead>Batches</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => {
                  const expired =
                    r.earliestExpiry && new Date(r.earliestExpiry) < new Date();
                  return (
                    <TableRow key={i}>
                      <TableCell className="font-medium">
                        {r.name}
                        {r.dosage ? (
                          <span className="block text-xs text-muted-foreground">
                            {r.dosage} {r.form ? `· ${r.form}` : ""}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className={`text-right font-medium ${r.available <= 0 ? "text-destructive" : ""}`}>
                        {r.available}
                      </TableCell>
                      <TableCell className="text-right">{r.onHand}</TableCell>
                      <TableCell className="text-right">{r.reorderLevel}</TableCell>
                      <TableCell className={expired ? "text-destructive" : ""}>
                        {r.earliestExpiry
                          ? new Date(r.earliestExpiry).toLocaleDateString()
                          : "—"}
                      </TableCell>
                      <TableCell>{r.batchCount}</TableCell>
                      <TableCell>{severityBadge(r.alertType)}</TableCell>
                      <TableCell>
                        <Link href="/pharmacy/stock">
                          <Button variant="ghost" size="icon">
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}