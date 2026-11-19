// app/laboratory/inventory/batches/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Search, Loader2, Wrench } from "lucide-react";
import { format } from "date-fns";

interface Batch {
  _id: string;
  batchNumber: string;
  product: { _id: string; name: string; productCode: string };
  expiryDate: string;
  availableQuantity: number;
  quantity: number;
  status: string;
  location?: string;
}

export default function LabBatchesPage() {
  const { accessToken, user } = useAuthStore();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [adjustBatch, setAdjustBatch] = useState<Batch | null>(null);
  const [adjustType, setAdjustType] = useState("add");
  const [adjustQty, setAdjustQty] = useState(0);
  const [reason, setReason] = useState("");
  const [targetLoc, setTargetLoc] = useState("");
  const [saving, setSaving] = useState(false);

  const headers = { Authorization: `Bearer ${accessToken}` };

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.set("filter", filter);
      params.set("limit", "200");
      const res = await fetch(
        `/api/laboratory/inventory/batches?${params.toString()}`,
        { headers },
      );
      const d = await res.json();
      if (d.success) setBatches(d.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = batches.filter((b) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      b.product?.name?.toLowerCase().includes(s) ||
      b.batchNumber.toLowerCase().includes(s) ||
      b.product?.productCode?.toLowerCase().includes(s)
    );
  });

  const submitAdjust = async () => {
    if (!adjustBatch) return;
    if (!reason.trim()) return toast.error("Reason required");
    setSaving(true);
    try {
      const body: any = { type: adjustType, reason };
      if (["add", "remove", "damage", "expire"].includes(adjustType))
        body.quantity = adjustQty;
      if (adjustType === "transfer") body.targetLocation = targetLoc;
      const res = await fetch(
        `/api/laboratory/inventory/batches/${adjustBatch._id}/adjust`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify(body),
        },
      );
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Adjusted");
      setAdjustBatch(null);
      setReason("");
      setAdjustQty(0);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const statusColor = (s: string) =>
    s === "expired" || s === "damaged"
      ? "destructive"
      : s === "quarantine"
      ? "secondary"
      : "default";

  if (user && !["admin", "lab_technician"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Lab Batches & Stock</h1>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 w-64"
              placeholder="Search product or batch"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All batches</SelectItem>
              <SelectItem value="low">Low stock</SelectItem>
              <SelectItem value="expiring">Expiring (30d)</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No batches found
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((b) => {
                    const exp = new Date(b.expiryDate);
                    const expired = exp.getTime() < Date.now();
                    return (
                      <TableRow key={b._id}>
                        <TableCell className="font-medium">
                          {b.product?.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {b.product?.productCode}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {b.batchNumber}
                        </TableCell>
                        <TableCell
                          className={`text-xs ${expired ? "text-red-600" : ""}`}
                        >
                          {format(exp, "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          {b.availableQuantity}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusColor(b.status)}>
                            {b.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {b.location || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAdjustBatch(b);
                              setAdjustType("add");
                              setReason("");
                              setAdjustQty(0);
                              setTargetLoc("");
                            }}
                          >
                            <Wrench className="h-3 w-3 mr-1" /> Adjust
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!adjustBatch}
        onOpenChange={(o) => !o && setAdjustBatch(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Adjust — {adjustBatch?.product?.name} ({adjustBatch?.batchNumber})
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Adjustment Type</Label>
              <Select value={adjustType} onValueChange={setAdjustType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="add">Add stock</SelectItem>
                  <SelectItem value="remove">Remove stock</SelectItem>
                  <SelectItem value="damage">Mark damaged</SelectItem>
                  <SelectItem value="expire">Mark expired</SelectItem>
                  <SelectItem value="quarantine">Quarantine</SelectItem>
                  <SelectItem value="release">Release quarantine</SelectItem>
                  <SelectItem value="transfer">Transfer location</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {["add", "remove", "damage", "expire"].includes(adjustType) && (
              <div>
                <Label>Quantity</Label>
                <Input
                  type="number"
                  min={0}
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(parseInt(e.target.value) || 0)}
                />
              </div>
            )}
            {adjustType === "transfer" && (
              <div>
                <Label>Target Location</Label>
                <Input
                  value={targetLoc}
                  onChange={(e) => setTargetLoc(e.target.value)}
                  placeholder="e.g. Cold Room A"
                />
              </div>
            )}
            <div>
              <Label>Reason *</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for adjustment"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setAdjustBatch(null)}
              >
                Cancel
              </Button>
              <Button onClick={submitAdjust} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Apply
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}