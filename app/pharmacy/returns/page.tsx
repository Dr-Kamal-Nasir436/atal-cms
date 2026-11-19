// app/pharmacy/returns/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Search, RotateCcw, Loader2, CheckCircle2, AlertTriangle, Receipt } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface SaleItem {
  medicine: string;
  name: string;
  batchNumber: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}
interface Sale {
  _id: string;
  saleId: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  totalAmount: number;
  saleDate: string;
  status: string;
}
interface ReturnItem {
  medicine: string;
  medicineStock: string;
  name: string;
  batchNumber: string;
  expiryDate: string;
  originalQuantity: number;
  returnQuantity: number;
  unitPrice: number;
  discount: number;
  taxAmount: number;
  reason: string;
  condition: string;
  restock: boolean;
}

const REASONS = ["damaged", "expired", "wrong_item", "patient_return", "over_dispensed", "other"];
const CONDITIONS = ["good", "damaged", "expired", "opened"];
const REFUND_METHODS = ["cash", "card", "credit_note", "original"];

export default function ReturnsPage() {
  const { accessToken, user } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [searching, setSearching] = useState(false);
  const [items, setItems] = useState<ReturnItem[]>([]);
  const [refundMethod, setRefundMethod] = useState("original");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [recentReturns, setRecentReturns] = useState<any[]>([]);

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  const searchSale = useCallback(async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `/api/pharmacy/pos/sales?search=${encodeURIComponent(searchTerm.trim())}&limit=5`,
        { headers: authHeaders },
      );
      const data = await res.json();
      if (data.success && data.data?.length > 0) {
        const found = data.data[0];
        if (found.status !== "completed" && found.status !== "refunded") {
          toast.error("Can only return completed sales");
          return;
        }
        setSale(found);
        // Build return items from sale items
        setItems(
          found.items.map((it: any) => ({
            medicine: it.medicine,
            medicineStock: it.medicineStock,
            name: it.name,
            batchNumber: it.batchNumber,
            expiryDate: it.expiryDate,
            originalQuantity: it.quantity,
            returnQuantity: 0,
            unitPrice: it.unitPrice,
            discount: it.discount || 0,
            taxAmount: it.taxAmount || 0,
            reason: "patient_return",
            condition: "good",
            restock: true,
          })),
        );
      } else {
        toast.error("Sale not found");
      }
    } catch (e: any) {
      toast.error(e.message || "Search failed");
    } finally {
      setSearching(false);
    }
  }, [searchTerm, accessToken]);

  const loadRecentReturns = useCallback(async () => {
    try {
      const res = await fetch("/api/pharmacy/returns?limit=10", { headers: authHeaders });
      const data = await res.json();
      if (data.success) setRecentReturns(data.data || []);
    } catch (e) {
      console.error(e);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken) loadRecentReturns();
  }, [accessToken, loadRecentReturns]);

  const updateItem = (idx: number, patch: Partial<ReturnItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const selectedItems = items.filter((it) => it.returnQuantity > 0);
  const totalRefund = selectedItems.reduce((sum, it) => {
    const discountAmount = (it.unitPrice * it.returnQuantity * it.discount) / 100;
    const taxable = it.unitPrice * it.returnQuantity - discountAmount;
    return sum + taxable + it.taxAmount;
  }, 0);

  const handleSubmit = () => {
    if (!sale) { toast.error("Search for a sale first"); return; }
    if (selectedItems.length === 0) { toast.error("Select at least one item to return"); return; }
    if (!reason) { toast.error("Enter a return reason"); return; }
    // Validate return quantities
    for (const it of selectedItems) {
      if (it.returnQuantity > it.originalQuantity) {
        toast.error(`Return qty exceeds sold qty for ${it.name}`);
        return;
      }
      if (!it.condition) { toast.error(`Condition required for ${it.name}`); return; }
    }
    setShowConfirm(true);
  };

  const confirmReturn = async () => {
    setShowConfirm(false);
    setSubmitting(true);
    try {
      const res = await fetch("/api/pharmacy/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          originalSale: sale!._id,
          returnType: selectedItems.length === items.length ? "full" : "partial",
          items: selectedItems.map((it) => ({
            medicine: it.medicine,
            medicineStock: it.medicineStock,
            name: it.name,
            batchNumber: it.batchNumber,
            expiryDate: it.expiryDate,
            originalQuantity: it.originalQuantity,
            returnQuantity: it.returnQuantity,
            unitPrice: it.unitPrice,
            discount: it.discount,
            taxAmount: it.taxAmount,
            reason: it.reason,
            condition: it.condition,
            restock: it.condition === "good" && it.restock,
          })),
          refundMethod,
          customerName: sale!.customerName,
          customerPhone: sale!.customerPhone,
          reason,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Return failed");
      toast.success(`Return ${data.data.returnId} processed. Refund: ${data.data.totalRefund.toFixed(2)}`);
      setSale(null);
      setItems([]);
      setSearchTerm("");
      setReason("");
      setNotes("");
      loadRecentReturns();
    } catch (e: any) {
      toast.error(e.message || "Return failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Returns.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <RotateCcw className="h-6 w-6" /> Returns & Refunds
        </h1>
        <p className="text-muted-foreground text-sm">Process returns and refunds for pharmacy sales</p>
      </div>

      {/* Search original sale */}
      <Card>
        <CardContent className="pt-4">
          <Label>Search Original Sale</Label>
          <div className="flex gap-2 mt-1">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Invoice number, sale ID, customer name or phone"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") searchSale(); }}
              />
            </div>
            <Button onClick={searchSale} disabled={searching}>
              {searching && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sale found */}
      {sale && (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Sale {sale.saleId} / {sale.invoiceNumber}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer</span>
                <span>{sale.customerName} · {sale.customerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span>{format(new Date(sale.saleDate), "MMM d, yyyy HH:mm")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="font-bold">{sale.totalAmount.toFixed(2)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medicine</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead className="text-right">Sold</TableHead>
                      <TableHead className="text-right">Return Qty</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Condition</TableHead>
                      <TableHead>Restock?</TableHead>
                      <TableHead className="text-right">Refund</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((it, idx) => {
                      const refund = (it.unitPrice * it.returnQuantity * (1 - it.discount / 100)) + it.taxAmount;
                      return (
                        <TableRow key={idx}>
                          <TableCell>
                            <div className="font-medium">{it.name}</div>
                          </TableCell>
                          <TableCell className="font-mono text-xs">{it.batchNumber}</TableCell>
                          <TableCell className="text-right">{it.originalQuantity}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={0}
                              max={it.originalQuantity}
                              className="w-20"
                              value={it.returnQuantity || ""}
                              onChange={(e) => updateItem(idx, { returnQuantity: parseInt(e.target.value) || 0 })}
                            />
                          </TableCell>
                          <TableCell>
                            <Select value={it.reason} onValueChange={(v) => updateItem(idx, { reason: v })}>
                              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {REASONS.map((r) => (
                                  <SelectItem key={r} value={r}>{r.replace(/_/g, " ")}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Select value={it.condition} onValueChange={(v) => updateItem(idx, { condition: v, restock: v === "good" })}>
                              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {CONDITIONS.map((c) => (
                                  <SelectItem key={c} value={c}>{c}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={it.restock && it.condition === "good"}
                              disabled={it.condition !== "good"}
                              onChange={(e) => updateItem(idx, { restock: e.target.checked })}
                            />
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {refund.toFixed(2)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label>Refund Method</Label>
                  <Select value={refundMethod} onValueChange={setRefundMethod}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {REFUND_METHODS.map((m) => (
                        <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Reason *</Label>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Return reason" />
                </div>
                <div>
                  <Label>Notes</Label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
                </div>
              </div>
              <div className="flex justify-between items-center border-t pt-3">
                <div>
                  <span className="text-muted-foreground">Items selected: </span>
                  <span className="font-medium">{selectedItems.length}</span>
                </div>
                <div className="text-lg font-bold">
                  Total Refund: {totalRefund.toFixed(2)}
                </div>
              </div>
              <Button onClick={handleSubmit} disabled={submitting || selectedItems.length === 0}>
                {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RotateCcw className="h-4 w-4 mr-2" />}
                Process Return
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {/* Recent returns */}
      {recentReturns.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Recent Returns</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Return ID</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Refund</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentReturns.map((r) => (
                  <TableRow key={r._id}>
                    <TableCell className="font-mono text-xs">{r.returnId}</TableCell>
                    <TableCell className="font-mono text-xs">{r.originalInvoiceNumber}</TableCell>
                    <TableCell>{r.customerName}</TableCell>
                    <TableCell className="text-right font-medium">{r.totalRefund?.toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={r.refundStatus === "completed" ? "default" : "secondary"}>
                        {r.refundStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {format(new Date(r.createdAt), "MMM d, HH:mm")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Confirmation dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Return</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Sale</span>
              <span className="font-medium">{sale?.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Customer</span>
              <span className="font-medium">{sale?.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Items</span>
              <span className="font-medium">{selectedItems.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Refund Method</span>
              <span className="font-medium">{refundMethod}</span>
            </div>
            <div className="flex justify-between text-base font-bold border-t pt-1">
              <span>Total Refund</span>
              <span>{totalRefund.toFixed(2)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button onClick={confirmReturn} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}