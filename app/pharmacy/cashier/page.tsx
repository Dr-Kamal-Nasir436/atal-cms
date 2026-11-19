// app/pharmacy/cashier/page.tsx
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
import { CreditCard, Lock, Unlock, Loader2, Plus, Minus, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function CashierPage() {
  const { accessToken, user } = useAuthStore();
  const [sessions, setSessions] = useState<any[]>([]);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [showTransaction, setShowTransaction] = useState(false);
  const [openingFloat, setOpeningFloat] = useState(0);
  const [actualCash, setActualCash] = useState(0);
  const [closeNotes, setCloseNotes] = useState("");
  const [txnType, setTxnType] = useState<"expense" | "addition" | "withdrawal">("expense");
  const [txnAmount, setTxnAmount] = useState(0);
  const [txnReason, setTxnReason] = useState("");
  const [saving, setSaving] = useState(false);

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/pharmacy/cashier/sessions?limit=50", { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setSessions(data.data || []);
        const open = (data.data || []).find((s: any) => s.status === "open");
        setActiveSession(open || null);
      }
    } catch (e) {
      toast.error("Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken) loadSessions();
  }, [accessToken, loadSessions]);

  const openSession = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/pharmacy/cashier/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ openingFloat }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to open session");
      toast.success("Session opened");
      setShowOpen(false);
      setOpeningFloat(0);
      loadSessions();
    } catch (e: any) {
      toast.error(e.message || "Failed to open session");
    } finally {
      setSaving(false);
    }
  };

  const closeSession = async () => {
    if (!activeSession) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/pharmacy/cashier/sessions/${activeSession._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ actualCash, notes: closeNotes }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to close session");
      toast.success("Session closed");
      setShowClose(false);
      setActiveSession(null);
      setActualCash(0);
      setCloseNotes("");
      loadSessions();
    } catch (e: any) {
      toast.error(e.message || "Failed to close session");
    } finally {
      setSaving(false);
    }
  };

  const addTransaction = async () => {
    if (!activeSession || !txnReason.trim() || txnAmount <= 0) {
      toast.error("Enter amount and reason");
      return;
    }
    setSaving(true);
    try {
      // Update the session's cashTransactions via the [id] PUT with a special action
      const res = await fetch(`/api/pharmacy/cashier/sessions/${activeSession._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          action: "add_transaction",
          type: txnType,
          amount: txnAmount,
          reason: txnReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to add transaction");
      toast.success("Transaction added");
      setShowTransaction(false);
      setTxnAmount(0);
      setTxnReason("");
      loadSessions();
    } catch (e: any) {
      toast.error(e.message || "Failed to add transaction");
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (n: number) =>
    `AFN ${n.toFixed(2)}`;

  if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Cashier Sessions.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CreditCard className="h-6 w-6" /> Cashier Sessions
          </h1>
          <p className="text-muted-foreground text-sm">Open, manage, and close cash register sessions</p>
        </div>
        <div className="flex gap-2">
          {!activeSession ? (
            <Button onClick={() => setShowOpen(true)}>
              <Unlock className="h-4 w-4 mr-2" /> Open Session
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setShowTransaction(true)}>
                <Plus className="h-4 w-4 mr-2" /> Add Transaction
              </Button>
              <Button variant="destructive" onClick={() => { setActualCash(activeSession.expectedCash || 0); setShowClose(true); }}>
                <Lock className="h-4 w-4 mr-2" /> Close Session
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Active session summary */}
      {activeSession && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
              Active Session: {activeSession.sessionId}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Opened</span>
                <p className="font-medium">{format(new Date(activeSession.openedAt), "MMM d, HH:mm")}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Total Sales</span>
                <p className="font-medium">{formatCurrency(activeSession.totalSales || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Cash Sales</span>
                <p className="font-medium">{formatCurrency(activeSession.totalCashSales || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Transactions</span>
                <p className="font-medium">{activeSession.transactionCount || 0}</p>
              </div>
            </div>
            <Separator className="my-3" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Opening Float (AFN)</span>
                <p className="font-medium">{formatCurrency(activeSession.openingFloat || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Expected Cash (AFN)</span>
                <p className="font-medium">{formatCurrency(activeSession.expectedCash || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Opening Float (AFN)</span>
                <p className="font-medium">{formatCurrency(activeSession.openingFloat || 0)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Expected Cash (AFN)</span>
                <p className="font-medium">{formatCurrency(activeSession.expectedCash || 0)}</p>
              </div>
            </div>
            {activeSession.cashTransactions?.length > 0 && (
              <div className="mt-3">
                <Label className="text-xs text-muted-foreground">Cash Transactions</Label>
                <div className="mt-1 space-y-1 max-h-40 overflow-y-auto">
                  {activeSession.cashTransactions.map((txn: any, i: number) => (
                    <div key={i} className="flex justify-between text-xs border-b py-1">
                      <span className="capitalize">{txn.txnType} · {txn.reason}</span>
                      <span className="font-medium">{txn.txnType === "addition" ? "+" : "-"}{formatCurrency(txn.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Session history */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Session History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session</TableHead>
                  <TableHead>Cashier</TableHead>
                  <TableHead>Opened</TableHead>
                  <TableHead>Closed</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">Cash Diff</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s._id}>
                    <TableCell className="font-mono text-xs">{s.sessionId}</TableCell>
                    <TableCell className="text-xs">{s.cashier?.name || "—"}</TableCell>
                    <TableCell className="text-xs">{format(new Date(s.openedAt), "MMM d, HH:mm")}</TableCell>
                    <TableCell className="text-xs">{s.closedAt ? format(new Date(s.closedAt), "MMM d, HH:mm") : "—"}</TableCell>
                    <TableCell className="text-right">{formatCurrency(s.totalSales || 0)}</TableCell>
                    <TableCell className={`text-right ${s.cashDifference ? "text-red-600" : ""}`}>
                      {formatCurrency(s.cashDifference || 0)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.status === "open" ? "default" : s.status === "closed" ? "secondary" : "outline"}>
                        {s.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Open session dialog */}
      <Dialog open={showOpen} onOpenChange={setShowOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Open Cashier Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Opening Float (AFN)</Label>
              <Input type="number" min={0} value={openingFloat} onChange={(e) => setOpeningFloat(parseFloat(e.target.value) || 0)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOpen(false)}>Cancel</Button>
            <Button onClick={openSession} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Open Session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close session dialog */}
      <Dialog open={showClose} onOpenChange={setShowClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Close Cashier Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-muted p-2 rounded text-sm space-y-1">
              <div className="flex justify-between"><span>Expected (AFN)</span><span className="font-medium">{formatCurrency(activeSession?.expectedCash || 0)}</span></div>
            </div>
            <div>
              <Label>Actual Cash (AFN)</Label>
              <Input type="number" min={0} value={actualCash} onChange={(e) => setActualCash(parseFloat(e.target.value) || 0)} />
            </div>
            {activeSession && (
              <div className="text-sm">
                <div className="flex justify-between"><span>Diff (AFN)</span><span className={actualCash - (activeSession.expectedCash || 0) < 0 ? "text-red-600" : "text-green-600"}>{formatCurrency(actualCash - (activeSession.expectedCash || 0))}</span></div>
              </div>
            )}
            <div>
              <Label>Notes</Label>
              <Input value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClose(false)}>Cancel</Button>
            <Button variant="destructive" onClick={closeSession} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Close Session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add transaction dialog */}
      <Dialog open={showTransaction} onOpenChange={setShowTransaction}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Cash Transaction</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Type</Label>
              <Select value={txnType} onValueChange={(v) => setTxnType(v as typeof txnType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="addition">Cash Addition</SelectItem>
                  <SelectItem value="withdrawal">Withdrawal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amount (AFN)</Label>
              <Input type="number" min={0} step="0.01" value={txnAmount} onChange={(e) => setTxnAmount(parseFloat(e.target.value) || 0)} />
            </div>
            <div>
              <Label>Reason</Label>
              <Input value={txnReason} onChange={(e) => setTxnReason(e.target.value)} placeholder="e.g. Office supplies" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTransaction(false)}>Cancel</Button>
            <Button onClick={addTransaction} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}