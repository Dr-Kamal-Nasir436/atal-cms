// app/pharmacy/reports/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileText, Download, Loader2, TrendingUp, Package, ShoppingCart, RotateCcw, CreditCard } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { toast } from "sonner";

type ReportType =
  | "dashboard"
  | "sales"
  | "inventory"
  | "purchases"
  | "returns"
  | "cashier"
  | "profitability";

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: "dashboard", label: "Dashboard Summary" },
  { value: "sales", label: "Sales Report" },
  { value: "inventory", label: "Inventory Report" },
  { value: "purchases", label: "Purchase Report" },
  { value: "returns", label: "Returns Report" },
  { value: "cashier", label: "Cashier Performance" },
  { value: "profitability", label: "Profitability Analysis" },
];

function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? "");
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function StatCard({ title, value, icon: Icon }: { title: string; value: string; icon?: any }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-xl font-semibold mt-1">{value}</p>
        </div>
        {Icon && <Icon className="h-8 w-8 text-muted-foreground" />}
      </CardContent>
    </Card>
  );
}

export default function ReportsPage() {
  const { accessToken, user } = useAuthStore();
  const [reportType, setReportType] = useState<ReportType>("dashboard");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  const loadReport = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const params = new URLSearchParams({ type: reportType });
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      const res = await fetch(`/api/pharmacy/reports?${params.toString()}`, { headers: authHeaders });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        toast.error(json.error || "Failed to load report");
        setData(null);
      }
    } catch (e) {
      toast.error("Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [accessToken, reportType, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = () => {
    if (!data) return;
    const rows: (string | number)[][] = [];
    const t = reportType;

    if (t === "sales") {
      rows.push(["Sales Report", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      const s = data.summary || {};
      rows.push(["Total Revenue", s.totalRevenue || 0]);
      rows.push(["Total Cost", s.totalCost || 0]);
      rows.push(["Total Profit", s.totalProfit || 0]);
      rows.push(["Total Discounts", s.totalDiscounts || 0]);
      rows.push(["Total Tax", s.totalTax || 0]);
      rows.push(["Transactions", s.transactionCount || 0]);
      rows.push(["Avg Transaction", s.avgTransactionValue || 0]);
      rows.push([]);
      rows.push(["Payment Method", "Total", "Count"]);
      (data.byPaymentMethod || []).forEach((r: any) => rows.push([r._id, r.total, r.count]));
      rows.push([]);
      rows.push(["Top Medicines", "Qty", "Revenue", "Profit"]);
      (data.topMedicines || []).forEach((r: any) =>
        rows.push([r.name || r._id, r.totalQuantity, r.totalRevenue, r.totalProfit]),
      );
    } else if (t === "profitability") {
      rows.push(["Profitability", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      const o = data.overall || {};
      rows.push(["Total Revenue", o.totalRevenue || 0]);
      rows.push(["Total Cost", o.totalCost || 0]);
      rows.push(["Total Profit", o.totalProfit || 0]);
      rows.push(["Profit Margin %", o.profitMargin || 0]);
      rows.push([]);
      rows.push(["Medicine", "Qty", "Revenue", "Cost", "Profit"]);
      (data.byMedicine || []).forEach((r: any) =>
        rows.push([r.name || r._id, r.totalQuantity, r.totalRevenue, r.totalCost, r.totalProfit]),
      );
    } else if (t === "inventory") {
      rows.push(["Inventory Report", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      const s = data.summary || {};
      rows.push(["Total Items", s.totalItems || 0]);
      rows.push(["Total Quantity", s.totalQuantity || 0]);
      rows.push(["Total Available", s.totalAvailable || 0]);
      rows.push(["Total Value", s.totalValue || 0]);
      rows.push([]);
      rows.push(["Low Stock", "Batch", "Available"]);
      (data.lowStock || []).forEach((r: any) =>
        rows.push([r.medicine?.name || r._id, r.batchNumber, r.availableQuantity]),
      );
      rows.push([]);
      rows.push(["Expiring Soon", "Batch", "Expiry", "Qty"]);
      (data.expiringSoon || []).forEach((r: any) =>
        rows.push([r.medicine?.name || r._id, r.batchNumber, r.expiryDate, r.availableQuantity]),
      );
    } else if (t === "purchases") {
      rows.push(["Purchase Report", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      const s = data.summary || {};
      rows.push(["Total Orders", s.totalOrders || 0]);
      rows.push(["Total Amount", s.totalAmount || 0]);
      rows.push(["Total Paid", s.totalPaid || 0]);
      rows.push(["Total Balance", s.totalBalance || 0]);
      rows.push([]);
      rows.push(["Supplier", "Orders", "Amount", "Balance"]);
      (data.bySupplier || []).forEach((r: any) =>
        rows.push([r._id, r.totalOrders, r.totalAmount, r.totalBalance]),
      );
    } else if (t === "returns") {
      rows.push(["Returns Report", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      const s = data.summary || {};
      rows.push(["Total Returns", s.totalReturns || 0]);
      rows.push(["Total Refund", s.totalRefundAmount || 0]);
      rows.push(["Total Items Returned", s.totalItemsReturned || 0]);
      rows.push([]);
      rows.push(["Medicine", "Qty Returned", "Refund"]);
      (data.topReturnedMedicines || []).forEach((r: any) =>
        rows.push([r.name || r._id, r.totalReturned, r.totalRefund]),
      );
    } else if (t === "cashier") {
      rows.push(["Cashier Performance", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Cashier", "Sessions", "Sales", "Transactions", "Cash Diff"]);
      (data.byCashier || []).forEach((r: any) =>
        rows.push([r._id, r.sessions, r.totalSales, r.totalTransactions, r.totalCashDiff]),
      );
    } else {
      rows.push(["Dashboard", startDate || "all", endDate || "all"]);
      rows.push([]);
      rows.push(["Metric", "Value"]);
      rows.push(["Today Revenue", data.todayRevenue || 0]);
      rows.push(["Today Transactions", data.todayTransactions || 0]);
      rows.push(["Low Stock Items", data.lowStockItems || 0]);
      rows.push(["Expiring Soon", data.expiringSoonItems || 0]);
      rows.push(["Expired Items", data.expiredItems || 0]);
      rows.push(["Total Stock Value", data.totalStockValue || 0]);
      rows.push(["Pending Returns", data.pendingReturns || 0]);
    }

    downloadCSV(`pharmacy-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast.success("Report exported");
  };

  const isPharmacist = user?.role === "pharmacist";
  const visibleReportTypes = isPharmacist
    ? REPORT_TYPES.filter((rt) => ["dashboard", "inventory"].includes(rt.value))
    : REPORT_TYPES;

  if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Reports.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" /> Reports & Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Generate and export pharmacy reports.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label>Report Type</Label>
            <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
              <SelectTrigger className="w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {visibleReportTypes.map((rt) => (
                  <SelectItem key={rt.value} value={rt.value}>
                    {rt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Start Date</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-[160px]"
            />
          </div>
          <div className="space-y-1">
            <Label>End Date</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-[160px]"
            />
          </div>
          <Button variant="outline" onClick={loadReport} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Refresh
          </Button>
          <Button onClick={handleExport} disabled={!data}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : !data ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          No data available. Adjust filters and click Refresh.
        </div>
      ) : (
        <ReportContent type={reportType} data={data} hideFinancial={isPharmacist} />
      )}
    </div>
  );
}

function ReportContent({ type, data, hideFinancial = false }: { type: ReportType; data: any; hideFinancial?: boolean }) {
  if (type === "dashboard") {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {!hideFinancial && (
            <StatCard title="Today Revenue" value={formatMoney(data.todayRevenue || 0)} icon={TrendingUp} />
          )}
          <StatCard title="Today Transactions" value={String(data.todayTransactions || 0)} icon={ShoppingCart} />
          <StatCard title="Low Stock Items" value={String(data.lowStockItems || 0)} icon={Package} />
          <StatCard title="Pending Returns" value={String(data.pendingReturns || 0)} icon={RotateCcw} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Expiring Soon" value={String(data.expiringSoonItems || 0)} />
          <StatCard title="Expired Items" value={String(data.expiredItems || 0)} />
          {!hideFinancial && (
            <StatCard title="Total Stock Value" value={formatMoney(data.totalStockValue || 0)} />
          )}
        </div>
      </div>
    );
  }

  if (type === "sales") {
    const s = data.summary || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Revenue" value={formatMoney(s.totalRevenue || 0)} icon={TrendingUp} />
          <StatCard title="Total Profit" value={formatMoney(s.totalProfit || 0)} />
          <StatCard title="Transactions" value={String(s.transactionCount || 0)} icon={ShoppingCart} />
          <StatCard title="Avg Transaction" value={formatMoney(s.avgTransactionValue || 0)} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>By Payment Method</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Method</TableHead><TableHead>Total</TableHead><TableHead>Count</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {(data.byPaymentMethod || []).map((r: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="capitalize">{r._id}</TableCell>
                      <TableCell>{formatMoney(r.total)}</TableCell>
                      <TableCell>{r.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>By Sale Type</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Type</TableHead><TableHead>Total</TableHead><TableHead>Count</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {(data.bySaleType || []).map((r: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="capitalize">{r._id}</TableCell>
                      <TableCell>{formatMoney(r.total)}</TableCell>
                      <TableCell>{r.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader><CardTitle>Top Medicines</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Medicine</TableHead><TableHead>Qty</TableHead><TableHead>Revenue</TableHead><TableHead>Profit</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.topMedicines || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r.name || r.medicine?.name || r._id}</TableCell>
                    <TableCell>{r.totalQuantity}</TableCell>
                    <TableCell>{formatMoney(r.totalRevenue)}</TableCell>
                    <TableCell>{formatMoney(r.totalProfit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (type === "profitability") {
    const o = data.overall || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Revenue" value={formatMoney(o.totalRevenue || 0)} icon={TrendingUp} />
          <StatCard title="Total Cost" value={formatMoney(o.totalCost || 0)} />
          <StatCard title="Total Profit" value={formatMoney(o.totalProfit || 0)} />
          <StatCard title="Profit Margin" value={`${(o.profitMargin || 0).toFixed(1)}%`} />
        </div>
        <Card>
          <CardHeader><CardTitle>Profitability by Medicine</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Medicine</TableHead><TableHead>Qty</TableHead><TableHead>Revenue</TableHead><TableHead>Cost</TableHead><TableHead>Profit</TableHead><TableHead>Margin</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.byMedicine || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r.name || r._id}</TableCell>
                    <TableCell>{r.totalQuantity}</TableCell>
                    <TableCell>{formatMoney(r.totalRevenue)}</TableCell>
                    <TableCell>{formatMoney(r.totalCost)}</TableCell>
                    <TableCell>{formatMoney(r.totalProfit)}</TableCell>
                    <TableCell>{((r.avgMargin || 0) * 100).toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Profitability by Generic</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Generic</TableHead><TableHead>Revenue</TableHead><TableHead>Cost</TableHead><TableHead>Profit</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.byGeneric || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r._id || "Unknown"}</TableCell>
                    <TableCell>{formatMoney(r.totalRevenue)}</TableCell>
                    <TableCell>{formatMoney(r.totalCost)}</TableCell>
                    <TableCell>{formatMoney(r.totalProfit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (type === "inventory") {
    const s = data.summary || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Items" value={String(s.totalItems || 0)} icon={Package} />
          <StatCard title="Total Quantity" value={String(s.totalQuantity || 0)} />
          <StatCard title="Total Available" value={String(s.totalAvailable || 0)} />
          {!hideFinancial && (
            <StatCard title="Total Value" value={formatMoney(s.totalValue || 0)} />
          )}
        </div>
        <InventoryTable title="Low Stock" rows={data.lowStock} cols={["Medicine", "Batch", "Available"]} render={(r: any) => [r.medicine?.name || r._id, r.batchNumber, r.availableQuantity]} />
        <InventoryTable title="Expiring Soon" rows={data.expiringSoon} cols={["Medicine", "Batch", "Expiry", "Qty"]} render={(r: any) => [r.medicine?.name || r._id, r.batchNumber, r.expiryDate ? new Date(r.expiryDate).toLocaleDateString() : "", r.availableQuantity]} />
        <InventoryTable title="Expired" rows={data.expired} cols={["Medicine", "Batch", "Expiry"]} render={(r: any) => [r.medicine?.name || r._id, r.batchNumber, r.expiryDate ? new Date(r.expiryDate).toLocaleDateString() : ""]} />
        {!hideFinancial && (
          <InventoryTable title="Stock Value by Medicine" rows={data.stockValueByMedicine} cols={["Medicine", "Value", "Items"]} render={(r: any) => [r._id || "Unknown", formatMoney(r.totalValue), r.itemCount]} />
        )}
        <InventoryTable title="Slow Moving" rows={data.slowMoving} cols={["Medicine", "Batch", "Qty"]} render={(r: any) => [r.medicine?.name || r._id, r.batchNumber, r.quantity]} />
      </div>
    );
  }

  if (type === "purchases") {
    const s = data.summary || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Orders" value={String(s.totalOrders || 0)} icon={ShoppingCart} />
          <StatCard title="Total Amount" value={formatMoney(s.totalAmount || 0)} />
          <StatCard title="Total Paid" value={formatMoney(s.totalPaid || 0)} />
          <StatCard title="Total Balance" value={formatMoney(s.totalBalance || 0)} />
        </div>
        <Card>
          <CardHeader><CardTitle>By Supplier</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Supplier</TableHead><TableHead>Orders</TableHead><TableHead>Amount</TableHead><TableHead>Balance</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.bySupplier || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r._id}</TableCell>
                    <TableCell>{r.totalOrders}</TableCell>
                    <TableCell>{formatMoney(r.totalAmount)}</TableCell>
                    <TableCell>{formatMoney(r.totalBalance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <InventoryTable title="Pending Receipts" rows={data.pendingReceipts} cols={["Order", "Supplier", "Status"]} render={(r: any) => [r.orderNumber || r._id, r.supplier?.name || "", r.status]} />
      </div>
    );
  }

  if (type === "returns") {
    const s = data.summary || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard title="Total Returns" value={String(s.totalReturns || 0)} icon={RotateCcw} />
          <StatCard title="Total Refund" value={formatMoney(s.totalRefundAmount || 0)} />
          <StatCard title="Items Returned" value={String(s.totalItemsReturned || 0)} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>By Refund Status</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Status</TableHead><TableHead>Count</TableHead><TableHead>Total</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {(data.byRefundStatus || []).map((r: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="capitalize">{r._id}</TableCell>
                      <TableCell>{r.count}</TableCell>
                      <TableCell>{formatMoney(r.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>By Reason</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Reason</TableHead><TableHead>Count</TableHead><TableHead>Qty</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {(data.byReason || []).map((r: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="capitalize">{(r._id || "").replace(/_/g, " ")}</TableCell>
                      <TableCell>{r.count}</TableCell>
                      <TableCell>{r.quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader><CardTitle>Top Returned Medicines</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Medicine</TableHead><TableHead>Qty Returned</TableHead><TableHead>Refund</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.topReturnedMedicines || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r.name || r._id}</TableCell>
                    <TableCell>{r.totalReturned}</TableCell>
                    <TableCell>{formatMoney(r.totalRefund)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (type === "cashier") {
    const s = data.summary || {};
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Sessions" value={String(s.totalSessions || 0)} icon={CreditCard} />
          <StatCard title="Total Sales" value={formatMoney(s.totalSales || 0)} />
          <StatCard title="Total Cash" value={formatMoney(s.totalCash || 0)} />
          <StatCard title="Total Card" value={formatMoney(s.totalCard || 0)} />
        </div>
        <Card>
          <CardHeader><CardTitle>Cashier Performance</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Cashier</TableHead><TableHead>Sessions</TableHead><TableHead>Sales</TableHead><TableHead>Transactions</TableHead><TableHead>Cash Diff</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.byCashier || []).map((r: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{r._id}</TableCell>
                    <TableCell>{r.sessions}</TableCell>
                    <TableCell>{formatMoney(r.totalSales)}</TableCell>
                    <TableCell>{r.totalTransactions}</TableCell>
                    <TableCell className={r.totalCashDiff !== 0 ? "text-destructive font-medium" : ""}>{formatMoney(r.totalCashDiff)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Sessions</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Session</TableHead><TableHead>Cashier</TableHead><TableHead>Opened</TableHead><TableHead>Sales</TableHead><TableHead>Status</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(data.sessions || []).map((sess: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{sess.sessionId}</TableCell>
                    <TableCell>{sess.cashier?.name || ""}</TableCell>
                    <TableCell>{sess.openedAt ? new Date(sess.openedAt).toLocaleString() : ""}</TableCell>
                    <TableCell>{formatMoney(sess.totalSales || 0)}</TableCell>
                    <TableCell><Badge variant={sess.status === "open" ? "default" : "secondary"}>{sess.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}

function InventoryTable({
  title,
  rows,
  cols,
  render,
}: {
  title: string;
  rows: any[];
  cols: string[];
  render: (row: any) => (string | number)[];
}) {
  if (!rows || rows.length === 0) return null;
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              {cols.map((c, i) => <TableHead key={i}>{c}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r: any, i: number) => {
              const cells = render(r);
              return (
                <TableRow key={i}>
                  {cells.map((c, j) => <TableCell key={j}>{c}</TableCell>)}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}