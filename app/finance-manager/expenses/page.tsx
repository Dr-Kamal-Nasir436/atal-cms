// app/finance-manager/expenses/page.tsx (extended: full clinic expenses)
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
import { FileText, Plus, Loader2, CheckCircle2, Banknote } from "lucide-react";
import { format } from "date-fns";

const CATEGORIES = [
  "rent",
  "electricity",
  "water",
  "internet",
  "telephone",
  "salaries",
  "medical_supplies",
  "pharmacy_purchases",
  "laboratory_supplies",
  "equipment",
  "maintenance",
  "cleaning",
  "transportation",
  "marketing",
  "other",
];

interface Expense {
  _id: string;
  expenseId: string;
  category: string;
  amount: number;
  date: string;
  status: string;
  description: string;
  recipient?: string;
  paymentMethod: string;
}

export default function ExpensesPage() {
  const { accessToken, user } = useAuthStore();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category: "rent",
    amount: 0,
    date: new Date().toISOString().split("T")[0],
    paymentMethod: "cash",
    recipient: "",
    description: "",
    invoiceNumber: "",
    isRecurring: false,
  });

  const headers = { Authorization: `Bearer ${accessToken}` };
  const fmt = (n: number) => `AFN ${n.toLocaleString()}`;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/hr/expenses", { headers });
      const d = await res.json();
      if (d.success) setExpenses(d.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    if (!form.description.trim()) return toast.error("Description required");
    if (form.amount <= 0) return toast.error("Amount must be > 0");
    setSaving(true);
    try {
      const res = await fetch("/api/hr/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Expense created (pending approval)");
      setOpen(false);
      setForm({
        category: "rent",
        amount: 0,
        date: new Date().toISOString().split("T")[0],
        paymentMethod: "cash",
        recipient: "",
        description: "",
        invoiceNumber: "",
        isRecurring: false,
      });
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const act = async (exp: Expense, action: string) => {
    try {
      const res = await fetch("/api/hr/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ id: exp._id, action }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success(`Expense ${action}ed`);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    }
  };

  const statusColor = (s: string) =>
    s === "paid"
      ? "default"
      : s === "approved"
      ? "secondary"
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
          <FileText className="h-6 w-6" /> Clinic Expenses
        </h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> New Expense
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : expenses.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No expenses
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((e) => (
                    <TableRow key={e._id}>
                      <TableCell className="font-mono text-xs">
                        {e.expenseId}
                      </TableCell>
                      <TableCell className="capitalize">
                        {e.category.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {e.description}
                      </TableCell>
                      <TableCell className="text-xs">
                        {format(new Date(e.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusColor(e.status)}>
                          {e.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {fmt(e.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          {e.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => act(e, "approve")}
                              >
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => act(e, "reject")}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {e.status === "approved" && (
                            <Button size="sm" onClick={() => act(e, "pay")}>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Expense</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Category</Label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm({ ...form, category: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Amount (AFN)</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      amount: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label>Date</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select
                value={form.paymentMethod}
                onValueChange={(v) => setForm({ ...form, paymentMethod: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">
                    Bank transfer
                  </SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Recipient / Supplier</Label>
              <Input
                value={form.recipient}
                onChange={(e) =>
                  setForm({ ...form, recipient: e.target.value })
                }
              />
            </div>
            <div>
              <Label>Description *</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
            <div>
              <Label>Invoice Number</Label>
              <Input
                value={form.invoiceNumber}
                onChange={(e) =>
                  setForm({ ...form, invoiceNumber: e.target.value })
                }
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