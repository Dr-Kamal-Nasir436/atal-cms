// app/finance-manager/payroll/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Receipt,
  Plus,
  CheckCircle2,
  Banknote,
  Eye,
  Loader2,
  Printer,
} from "lucide-react";
import { format } from "date-fns";

interface PayrollItem {
  employee: string;
  employeeId: string;
  employeeName: string;
  department?: string;
  designation?: string;
  salaryType: string;
  basicSalary: number;
  paidDays: number;
  workingDays: number;
  attendanceAdjustment: number;
  overtime: number;
  allowances: number;
  bonus: number;
  commission: number;
  advances: number;
  deductions: number;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  paidAmount: number;
  status: string;
  payslipNumber?: string;
}

interface PayrollRun {
  _id: string;
  period: string;
  status: string;
  items: PayrollItem[];
  totalGross: number;
  totalNet: number;
  totalCommission: number;
  totalAdvances: number;
  totalPaid: number;
  employeeCount: number;
  createdAt: string;
}

export default function PayrollPage() {
  const { accessToken, user } = useAuthStore();
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [generating, setGenerating] = useState(false);
  const [selected, setSelected] = useState<PayrollRun | null>(null);
  const [editItem, setEditItem] = useState<PayrollItem | null>(null);
  const [payslip, setPayslip] = useState<PayrollItem | null>(null);
  const [saving, setSaving] = useState(false);

  const headers = { Authorization: `Bearer ${accessToken}` };
  const fmt = (n: number) => `AFN ${n.toLocaleString()}`;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/hr/payroll", { headers });
      const d = await res.json();
      if (d.success) setRuns(d.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/hr/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ period }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success(d.message || "Payroll generated");
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setGenerating(false);
    }
  };

  const action = async (run: PayrollRun, act: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/hr/payroll/${run._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          action: act,
          idempotencyKey: act === "pay" ? `PAY-${run._id}` : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success(`Payroll ${act} done`);
      setSelected(null);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const saveItem = async () => {
    if (!selected || !editItem) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/hr/payroll/${selected._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          action: "update_item",
          employee: editItem.employee,
          overtime: editItem.overtime,
          bonus: editItem.bonus,
          deductions: editItem.deductions,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Item updated");
      setEditItem(null);
      // refresh selected
      const r2 = await fetch(`/api/hr/payroll/${selected._id}`, { headers });
      const d2 = await r2.json();
      if (d2.success) setSelected(d2.data);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const statusColor = (s: string) =>
    s === "paid"
      ? "default"
      : s === "approved"
      ? "secondary"
      : s === "cancelled"
      ? "destructive"
      : "outline";

  if (user && !["admin", "finance_manager"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Receipt className="h-6 w-6" /> Payroll
        </h1>
        <div className="flex gap-2 items-end">
          <div>
            <Label>Period</Label>
            <Input
              type="month"
              className="w-40"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
          </div>
          <Button onClick={generate} disabled={generating}>
            {generating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Generate / Calculate
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : runs.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No payroll runs. Pick a period and click Generate.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Employees</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((r) => (
                    <TableRow key={r._id}>
                      <TableCell className="font-medium">{r.period}</TableCell>
                      <TableCell>
                        <Badge variant={statusColor(r.status)}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {r.employeeCount}
                      </TableCell>
                      <TableCell className="text-right">
                        {fmt(r.totalGross)}
                      </TableCell>
                      <TableCell className="text-right">
                        {fmt(r.totalCommission)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {fmt(r.totalNet)}
                      </TableCell>
                      <TableCell className="text-right">
                        {fmt(r.totalPaid)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelected(r)}
                          >
                            <Eye className="h-3 w-3 mr-1" /> Review
                          </Button>
                          {r.status === "review" && (
                            <Button
                              size="sm"
                              onClick={() => action(r, "approve")}
                              disabled={saving}
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Approve
                            </Button>
                          )}
                          {r.status === "approved" && (
                            <Button
                              size="sm"
                              onClick={() => action(r, "pay")}
                              disabled={saving}
                            >
                              <Banknote className="h-3 w-3 mr-1" /> Pay
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Payroll {selected?.period} — {selected?.status}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                <div className="rounded bg-muted p-2">
                  Gross: {fmt(selected.totalGross)}
                </div>
                <div className="rounded bg-muted p-2">
                  Commission: {fmt(selected.totalCommission)}
                </div>
                <div className="rounded bg-muted p-2">
                  Advances: {fmt(selected.totalAdvances)}
                </div>
                <div className="rounded bg-muted p-2">
                  Net: {fmt(selected.totalNet)}
                </div>
              </div>
              <div className="overflow-x-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Basic</TableHead>
                      <TableHead className="text-right">OT</TableHead>
                      <TableHead className="text-right">Bonus</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                      <TableHead className="text-right">Advances</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                      {(selected.status === "review" ||
                        selected.status === "draft") && (
                        <TableHead />
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.items.map((it) => (
                      <TableRow key={it.employee}>
                        <TableCell>
                          <div className="font-medium">{it.employeeName}</div>
                          <div className="text-xs text-muted-foreground">
                            {it.designation || it.department}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          {it.salaryType}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(it.basicSalary)}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(it.overtime)}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(it.bonus)}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(it.commission)}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(it.advances)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {fmt(it.netSalary)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline">{it.status}</Badge>
                        </TableCell>
                        {(selected.status === "review" ||
                          selected.status === "draft") && (
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditItem(it)}
                            >
                              Edit
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <DialogFooter className="gap-2">
                {selected.status === "review" && (
                  <Button
                    onClick={() => action(selected, "approve")}
                    disabled={saving}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" /> Approve
                  </Button>
                )}
                {selected.status === "approved" && (
                  <Button onClick={() => action(selected, "pay")} disabled={saving}>
                    <Banknote className="h-4 w-4 mr-2" /> Pay All
                  </Button>
                )}
                {selected.status !== "cancelled" &&
                  selected.status !== "paid" && (
                    <Button
                      variant="outline"
                      onClick={() => action(selected, "cancel")}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                  )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit item dialog */}
      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit — {editItem?.employeeName}</DialogTitle>
          </DialogHeader>
          {editItem && (
            <div className="space-y-3">
              <div>
                <Label>Overtime (AFN)</Label>
                <Input
                  type="number"
                  value={editItem.overtime}
                  onChange={(e) =>
                    setEditItem({
                      ...editItem,
                      overtime: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label>Bonus (AFN)</Label>
                <Input
                  type="number"
                  value={editItem.bonus}
                  onChange={(e) =>
                    setEditItem({
                      ...editItem,
                      bonus: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label>Deductions (AFN)</Label>
                <Input
                  type="number"
                  value={editItem.deductions}
                  onChange={(e) =>
                    setEditItem({
                      ...editItem,
                      deductions: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditItem(null)}>
                  Cancel
                </Button>
                <Button onClick={saveItem} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payslip dialog */}
      <Dialog open={!!payslip} onOpenChange={(o) => !o && setPayslip(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Payslip</DialogTitle>
          </DialogHeader>
          {payslip && (
            <div className="space-y-2 text-sm">
              <div className="text-center font-semibold">
                {payslip.employeeName}
              </div>
              <div className="text-center text-xs text-muted-foreground">
                {payslip.payslipNumber}
              </div>
              <div className="flex justify-between">
                <span>Basic</span>
                <span>{fmt(payslip.basicSalary)}</span>
              </div>
              <div className="flex justify-between">
                <span>Allowances</span>
                <span>{fmt(payslip.allowances)}</span>
              </div>
              <div className="flex justify-between">
                <span>Overtime</span>
                <span>{fmt(payslip.overtime)}</span>
              </div>
              <div className="flex justify-between">
                <span>Commission</span>
                <span>{fmt(payslip.commission)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Advances/Deductions</span>
                <span>-{fmt(payslip.totalDeductions)}</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t pt-1">
                <span>Net Salary</span>
                <span>{fmt(payslip.netSalary)}</span>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4 mr-2" /> Print
                </Button>
                <Button onClick={() => setPayslip(null)}>Close</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}