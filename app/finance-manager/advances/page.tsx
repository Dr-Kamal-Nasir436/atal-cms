// app/finance-manager/advances/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { HandCoins, Plus, Loader2, Check, X } from "lucide-react";

interface Advance {
  _id: string;
  advanceId: string;
  employee: { name: string; employeeId?: string };
  amount: number;
  status: string;
  date: string;
  reason?: string;
}

interface Emp {
  _id: string;
  name: string;
}

export default function AdvancesPage() {
  const { accessToken, user } = useAuthStore();
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ employee: "", amount: 0, reason: "" });

  const headers = { Authorization: `Bearer ${accessToken}` };
  const fmt = (n: number) => `AFN ${n.toLocaleString()}`;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [aRes, eRes] = await Promise.all([
        fetch("/api/hr/advances", { headers }),
        fetch("/api/hr/employees", { headers }),
      ]);
      const a = await aRes.json();
      const e = await eRes.json();
      if (a.success) setAdvances(a.data || []);
      if (e.success) setEmployees(e.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    if (!form.employee) return toast.error("Select employee");
    if (form.amount <= 0) return toast.error("Amount must be > 0");
    setSaving(true);
    try {
      const res = await fetch("/api/hr/advances", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Advance requested (pending)");
      setOpen(false);
      setForm({ employee: "", amount: 0, reason: "" });
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const act = async (adv: Advance, action: string) => {
    try {
      const res = await fetch("/api/hr/advances", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ id: adv._id, action }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success(`Advance ${action}ed`);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    }
  };

  const statusColor = (s: string) =>
    s === "recovered" || s === "approved"
      ? "default"
      : s === "rejected"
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <HandCoins className="h-6 w-6" /> Salary Advances
        </h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Advance
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : advances.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No salary advances
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {advances.map((a) => (
                    <TableRow key={a._id}>
                      <TableCell className="font-mono text-xs">
                        {a.advanceId}
                      </TableCell>
                      <TableCell>{a.employee?.name}</TableCell>
                      <TableCell className="text-xs">
                        {new Date(a.date).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusColor(a.status)}>
                          {a.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {fmt(a.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {a.status === "pending" && (
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" onClick={() => act(a, "approve")}>
                              <Check className="h-3 w-3 mr-1" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => act(a, "reject")}
                            >
                              <X className="h-3 w-3 mr-1" /> Reject
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Salary Advance</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Employee</Label>
              <Select
                value={form.employee}
                onValueChange={(v) => setForm({ ...form, employee: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e._id} value={e._id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amount (AFN)</Label>
              <Input
                type="number"
                value={form.amount}
                onChange={(e) =>
                  setForm({ ...form, amount: parseFloat(e.target.value) || 0 })
                }
              />
            </div>
            <div>
              <Label>Reason</Label>
              <Input
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={create} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}