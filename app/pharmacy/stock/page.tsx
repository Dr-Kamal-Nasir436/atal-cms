// app/pharmacy/stock/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  Package,
  AlertCircle,
  Calendar,
  TrendingDown,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface PopulatedMedicine {
  _id: string;
  name: string;
  genericName?: string;
  form: string;
  dosage: string;
  unit: string;
  medicineId: string;
  minimumStock?: number;
  reorderLevel?: number;
}
interface PopulatedSupplier {
  _id: string;
  name: string;
  phone?: string;
}
interface StockBatch {
  _id: string;
  medicine: PopulatedMedicine;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  unitCost: number;
  sellingPrice: number;
  supplier: PopulatedSupplier;
  status: string;
  location?: string;
  receivedDate: string;
  createdAt: string;
}

export default function PharmacyStockPage() {
  const router = useRouter();
  const { user, accessToken } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [batches, setBatches] = useState<StockBatch[]>([]);
  const [selected, setSelected] = useState<StockBatch | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    batchNumber: "",
    expiryDate: "",
    unitCost: "",
    sellingPrice: "",
    location: "",
  });

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  const fetchBatches = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `/api/pharmacy/stock?search=${encodeURIComponent(searchQuery)}&limit=200`,
        { headers: authHeaders },
      );
      const data = await res.json();
      if (data.success) setBatches(data.data || []);
    } catch (e) {
      toast.error("Failed to fetch stock");
    } finally {
      setLoading(false);
    }
  }, [accessToken, searchQuery]);

  useEffect(() => {
    if (user && ["admin", "pharmacist", "pharmacy_head"].includes(user.role) && accessToken) {
      fetchBatches();
    }
  }, [user, accessToken, fetchBatches]);

  const filtered = batches.filter((b) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "low") return b.availableQuantity > 0 && b.availableQuantity <= (b.medicine?.reorderLevel || 20);
    if (statusFilter === "out") return b.availableQuantity <= 0;
    if (statusFilter === "expired") return new Date(b.expiryDate) < new Date();
    if (statusFilter === "expiring") {
      const d = new Date(b.expiryDate).getTime() - Date.now();
      return d > 0 && d <= 30 * 24 * 60 * 60 * 1000;
    }
    return true;
  });

  const stats = {
    totalBatches: batches.length,
    totalValue: batches.reduce((s, b) => s + b.quantity * b.unitCost, 0),
    lowStock: batches.filter((b) => b.availableQuantity > 0 && b.availableQuantity <= (b.medicine?.reorderLevel || 20)).length,
    expired: batches.filter((b) => new Date(b.expiryDate) < new Date()).length,
  };

  const openEdit = (b: StockBatch) => {
    setSelected(b);
    setEditForm({
      batchNumber: b.batchNumber,
      expiryDate: format(new Date(b.expiryDate), "yyyy-MM-dd"),
      unitCost: String(b.unitCost),
      sellingPrice: String(b.sellingPrice),
      location: b.location || "",
    });
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/pharmacy/stock/${selected._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          batchNumber: editForm.batchNumber,
          expiryDate: editForm.expiryDate,
          unitCost: parseFloat(editForm.unitCost) || 0,
          sellingPrice: parseFloat(editForm.sellingPrice) || 0,
          location: editForm.location,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Update failed");
      toast.success("Batch updated");
      setEditOpen(false);
      fetchBatches();
    } catch (e: any) {
      toast.error(e.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/pharmacy/stock/${selected._id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Delete failed");
      toast.success("Batch voided");
      setDeleteOpen(false);
      setSelected(null);
      fetchBatches();
    } catch (e: any) {
      toast.error(e.message || "Delete failed");
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (n: number) =>
    `AFN ${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  if (!user || !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Unauthorized Access</h2>
          <p className="text-gray-600">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Pharmacy Stock — Batches</h1>
          <p className="text-gray-500 mt-1">Manage medicine stock batches and expiry</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={fetchBatches}>
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Button onClick={() => router.push("/pharmacy/quick-stock")}>
            <Plus className="h-4 w-4 mr-2" /> Quick Stock In
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-gray-600">Total Batches</p>
            <p className="text-2xl font-bold mt-1">{stats.totalBatches}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-gray-600">Stock Value (cost)</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(stats.totalValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-gray-600">Low Stock</p>
            <p className="text-2xl font-bold mt-1 text-orange-600">{stats.lowStock}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-gray-600">Expired</p>
            <p className="text-2xl font-bold mt-1 text-red-600">{stats.expired}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Search medicine name, batch, code…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Status Filter</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="low">Low Stock</option>
                <option value="out">Out of Stock</option>
                <option value="expiring">Expiring Soon</option>
                <option value="expired">Expired</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stock Batches</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No stock batches found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">On Hand</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Sell</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((b) => {
                    const daysToExpiry = Math.ceil(
                      (new Date(b.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
                    );
                    return (
                      <TableRow key={b._id}>
                        <TableCell>
                          <div className="font-medium">{b.medicine?.name || "—"}</div>
                          <div className="text-xs text-muted-foreground">
                            {b.medicine?.form} · {b.medicine?.dosage}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{b.batchNumber}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-gray-400" />
                            {format(new Date(b.expiryDate), "MMM d, yyyy")}
                          </div>
                          {daysToExpiry < 0 && (
                            <span className="text-xs text-red-600">Expired</span>
                          )}
                          {daysToExpiry >= 0 && daysToExpiry <= 30 && (
                            <span className="text-xs text-yellow-600">{daysToExpiry}d left</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">{b.availableQuantity}</TableCell>
                        <TableCell className="text-right">{b.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(b.unitCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(b.sellingPrice)}</TableCell>
                        <TableCell className="text-xs">{b.supplier?.name || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              b.status === "expired" || b.availableQuantity <= 0
                                ? "destructive"
                                : b.availableQuantity <= (b.medicine?.reorderLevel || 20)
                                  ? "secondary"
                                  : "default"
                            }
                          >
                            {b.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setSelected(b);
                                setDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Batch</DialogTitle>
            <DialogDescription>
              Update batch metadata. To change quantity, use the adjust endpoint.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Batch Number</Label>
              <Input
                value={editForm.batchNumber}
                onChange={(e) => setEditForm({ ...editForm, batchNumber: e.target.value })}
              />
            </div>
            <div>
              <Label>Expiry Date</Label>
              <Input
                type="date"
                value={editForm.expiryDate}
                onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Unit Cost</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editForm.unitCost}
                  onChange={(e) => setEditForm({ ...editForm, unitCost: e.target.value })}
                />
              </div>
              <div>
                <Label>Selling Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editForm.sellingPrice}
                  onChange={(e) => setEditForm({ ...editForm, sellingPrice: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Location</Label>
              <Input
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                placeholder="e.g. Shelf A1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void Stock Batch</AlertDialogTitle>
            <AlertDialogDescription>
              This will set the batch quantity to zero and mark it as damaged. This
              action is recorded in the stock movement ledger and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {selected && (
            <div className="border rounded-lg p-4 my-4 text-sm">
              <p><strong>Medicine:</strong> {selected.medicine?.name}</p>
              <p><strong>Batch:</strong> {selected.batchNumber}</p>
              <p><strong>Available:</strong> {selected.availableQuantity} units</p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={saving}
              className="bg-red-600 hover:bg-red-700"
            >
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Void Batch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}