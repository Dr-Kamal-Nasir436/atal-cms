// app/laboratory/inventory/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Package,
  Boxes,
  AlertTriangle,
  XCircle,
  CalendarClock,
  DollarSign,
  Beaker,
  ClipboardList,
  Plus,
  Loader2,
} from "lucide-react";

interface DashboardData {
  totalProducts: number;
  availableStock: number;
  lowStockItems: number;
  outOfStockItems: number;
  expiredItems: number;
  nearExpiryItems: number;
  totalInventoryValue: number;
  todayConsumption: number;
  todayConsumptionCost: number;
  pendingPurchaseOrders: number;
  recentMovements: any[];
}

export default function LabInventoryPage() {
  const { accessToken, user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/laboratory/inventory/dashboard", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (json.success) setData(json.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  if (user && !["admin", "lab_technician"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access lab inventory.
      </div>
    );
  }

  const fmt = (n: number) => `AFN ${n.toLocaleString()}`;

  const stats = [
    { label: "Total Products", value: data?.totalProducts ?? 0, icon: Package, color: "text-blue-600" },
    { label: "Available Stock", value: data?.availableStock ?? 0, icon: Boxes, color: "text-green-600" },
    { label: "Low Stock", value: data?.lowStockItems ?? 0, icon: AlertTriangle, color: "text-amber-600" },
    { label: "Out of Stock", value: data?.outOfStockItems ?? 0, icon: XCircle, color: "text-red-600" },
    { label: "Expired", value: data?.expiredItems ?? 0, icon: XCircle, color: "text-red-600" },
    { label: "Near Expiry (30d)", value: data?.nearExpiryItems ?? 0, icon: CalendarClock, color: "text-orange-600" },
    { label: "Inventory Value", value: fmt(data?.totalInventoryValue ?? 0), icon: DollarSign, color: "text-purple-600" },
    { label: "Today's Consumption", value: data?.todayConsumption ?? 0, icon: Beaker, color: "text-teal-600" },
    { label: "Pending POs", value: data?.pendingPurchaseOrders ?? 0, icon: ClipboardList, color: "text-indigo-600" },
  ];

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Beaker className="h-6 w-6" /> Laboratory Inventory
        </h1>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/laboratory/inventory/quick-stock">
              <Plus className="h-4 w-4 mr-2" /> Quick Stock In
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/laboratory/inventory/batches">Batches</Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {stats.map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className="text-xl font-bold mt-1">{s.value}</p>
                  </div>
                  <s.icon className={`h-7 w-7 ${s.color}`} />
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base">Recent Stock Movements</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/laboratory/inventory/batches">View batches</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {(data?.recentMovements?.length || 0) === 0 ? (
                <p className="text-muted-foreground text-sm py-6 text-center">
                  No movements yet
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Batch</TableHead>
                        <TableHead>By</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data!.recentMovements.map((m: any) => (
                        <TableRow key={m._id}>
                          <TableCell className="font-medium">
                            {m.product?.name || "-"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{m.type}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {m.quantity > 0 ? "+" : ""}
                            {m.quantity}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {m.batchNumber}
                          </TableCell>
                          <TableCell>
                            {m.performedBy?.name || "-"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {new Date(m.createdAt).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}