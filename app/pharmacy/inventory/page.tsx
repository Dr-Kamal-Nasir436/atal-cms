// app/pharmacy/inventory/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Search,
  Filter,
  Package,
  AlertTriangle,
  Calendar,
  Truck,
  Plus,
  Edit,
  Eye,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { Progress } from "@/components/ui/progress";

interface MedicineStock {
  _id: string;
  medicine: {
    _id: string;
    name: string;
    form: string;
    dosage: string;
    sellingPrice: number;
  };
  batchNumber: string;
  lotNumber?: string;
  expiryDate: string;
  manufactureDate?: string;
  quantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  unitCost: number;
  sellingPrice: number;
  supplier: { _id: string; name: string } | string;
  location?: string;
  status: string;
  receivedDate: string;
  receivedBy: { name: string } | string;
}

export default function InventoryPage() {
  const router = useRouter();
  const { accessToken } = useAuthStore();
  const [stock, setStock] = useState<MedicineStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expiryFilter, setExpiryFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedBatch, setSelectedBatch] = useState<MedicineStock | null>(null);
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustType, setAdjustType] = useState<"add" | "remove" | "damage" | "expire">("add");

  const adjustForm = useForm<{
    quantity: number;
    reason: string;
    notes?: string;
  }>({
    resolver: zodResolver(
      z.object({
        quantity: z.number().min(1),
        reason: z.string().min(1),
        notes: z.string().optional(),
      })
    ),
    defaultValues: {
      quantity: 1,
      reason: "",
      notes: "",
    },
  });

  const fetchStock = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "50",
      });
      if (searchTerm) params.append("search", searchTerm);
      if (statusFilter) params.append("status", statusFilter);
      if (expiryFilter) params.append("expiry", expiryFilter);

      const res = await fetch(`/api/pharmacy/inventory?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) {
        setStock(data.data);
        setTotalPages(data.pagination.pages);
        setTotal(data.pagination.total);
      }
    } catch (error) {
      console.error("Error fetching stock:", error);
      toast.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, [page, searchTerm, statusFilter, expiryFilter]);

  const handleAdjustSubmit = async (data: { quantity: number; reason: string; notes?: string }) => {
    if (!selectedBatch) return;

    try {
      const res = await fetch(`/api/pharmacy/inventory/${selectedBatch._id}/adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          type: adjustType,
          quantity: data.quantity,
          reason: data.reason,
          notes: data.notes,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to adjust stock");

      toast.success("Stock adjusted successfully");
      setAdjustDialogOpen(false);
      adjustForm.reset();
      fetchStock();
    } catch (error: any) {
      toast.error(error.message || "Failed to adjust stock");
    }
  };

  const openAdjustDialog = (batch: MedicineStock, type: "add" | "remove" | "damage" | "expire") => {
    setSelectedBatch(batch);
    setAdjustType(type);
    adjustForm.reset({ quantity: 1, reason: "", notes: "" });
    setAdjustDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      available: "bg-green-100 text-green-800",
      partial: "bg-blue-100 text-blue-800",
      depleted: "bg-red-100 text-red-800",
      expired: "bg-red-100 text-red-800",
      damaged: "bg-orange-100 text-orange-800",
      returned: "bg-purple-100 text-purple-800",
      reserved: "bg-yellow-100 text-yellow-800",
    };
    return (
      <Badge variant="outline" className={variants[status] || "bg-gray-100 text-gray-800"}>
        {status}
      </Badge>
    );
  };

  const getExpiryStatus = (expiryDate: string) => {
    const now = new Date();
    const expiry = new Date(expiryDate);
    const daysDiff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (daysDiff < 0) return { label: "Expired", color: "bg-red-100 text-red-800", urgent: true };
    if (daysDiff <= 30) return { label: `${daysDiff} days left`, color: "bg-orange-100 text-orange-800", urgent: true };
    if (daysDiff <= 90) return { label: `${daysDiff} days left`, color: "bg-yellow-100 text-yellow-800", urgent: false };
    return { label: `${daysDiff} days left`, color: "bg-green-100 text-green-800", urgent: false };
  };

  // Summary stats
  const stats = useMemo(() => {
    const totalItems = stock.length;
    const totalQuantity = stock.reduce((sum, s) => sum + s.quantity, 0);
    const totalAvailable = stock.reduce((sum, s) => sum + s.availableQuantity, 0);
    const totalValue = stock.reduce((sum, s) => sum + s.quantity * s.unitCost, 0);
    const lowStock = stock.filter((s) => s.availableQuantity > 0 && s.availableQuantity <= 20).length;
    const expiringSoon = stock.filter((s) => {
      const days = Math.ceil((new Date(s.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return days > 0 && days <= 30;
    }).length;
    const expired = stock.filter((s) => new Date(s.expiryDate) < new Date()).length;

    return { totalItems, totalQuantity, totalAvailable, totalValue, lowStock, expiringSoon, expired };
  }, [stock]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Package className="h-8 w-8" />
            Inventory & Batches
          </h1>
          <p className="text-gray-500 mt-1">Manage stock batches, expiry dates, and quantities</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" asChild>
            <Link href="/pharmacy/purchase-orders">
              <Truck className="mr-2 h-4 w-4" />
              New Purchase
            </Link>
          </Button>
          <Button onClick={fetchStock} disabled={loading}>
            <Loader2 className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Batches</p>
                <p className="text-2xl font-bold">{stats.totalItems}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Quantity</p>
                <p className="text-2xl font-bold">{stats.totalQuantity.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <Package className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Available</p>
                <p className="text-2xl font-bold">{stats.totalAvailable.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-emerald-100 rounded-full">
                <CheckCircle className="h-6 w-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Stock Value</p>
                <p className="text-2xl font-bold">AFN {stats.totalValue.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-full">
                <DollarSign className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Stock</p>
                <p className="text-2xl font-bold text-yellow-600">{stats.lowStock}</p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-full">
                <AlertTriangle className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Expiring Soon</p>
                <p className="text-2xl font-bold text-orange-600">{stats.expiringSoon}</p>
              </div>
              <div className="p-3 bg-orange-100 rounded-full">
                <Calendar className="h-6 w-6 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Expired</p>
                <p className="text-2xl font-bold text-red-600">{stats.expired}</p>
              </div>
              <div className="p-3 bg-red-100 rounded-full">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by medicine name, batch number, supplier..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Status</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="depleted">Depleted</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="damaged">Damaged</SelectItem>
                <SelectItem value="returned">Returned</SelectItem>
              </SelectContent>
            </Select>
            <Select value={expiryFilter} onValueChange={(v) => { setExpiryFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Expiry Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Expiry</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="30">Expiring in 30 days</SelectItem>
                <SelectItem value="90">Expiring in 90 days</SelectItem>
                <SelectItem value="180">Expiring in 180 days</SelectItem>
                <SelectItem value="365">Expiring in 1 year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stock Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : stock.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Stock Records Found</h3>
              <p className="text-gray-500">Add stock through purchase orders</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medicine</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>Lot</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Cost</TableHead>
                      <TableHead>Selling</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Received</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stock.map((item) => {
                      const expiryStatus = getExpiryStatus(item.expiryDate);
                      const availablePct = item.quantity > 0 ? (item.availableQuantity / item.quantity) * 100 : 0;

                      return (
                        <TableRow
                          key={item._id}
                          className={expiryStatus.urgent ? "bg-red-50" : ""}
                        >
                          <TableCell>
                            <div>
                              <p className="font-medium">{item.medicine.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {item.medicine.form} • {item.medicine.dosage}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm">{item.batchNumber}</TableCell>
                          <TableCell className="text-sm">{item.lotNumber || "-"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={expiryStatus.color}>
                              {format(new Date(item.expiryDate), "MMM d, yyyy")}
                              <br />
                              <span className="text-xs">{expiryStatus.label}</span>
                            </Badge>
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className={item.availableQuantity <= 20 && item.availableQuantity > 0 ? "text-orange-600 font-bold" : item.availableQuantity === 0 ? "text-red-600 font-bold" : "font-medium"}>
                                {item.availableQuantity}
                              </span>
                              <Progress
                                value={availablePct}
                                className="h-1.5 w-20"
                                style={{
                                  "--progress-indicator-color":
                                    availablePct === 0
                                      ? "#ef4444"
                                      : availablePct < 20
                                      ? "#eab308"
                                      : "#22c55e",
                                } as React.CSSProperties}
                              />
                            </div>
                          </TableCell>
                          <TableCell>AFN {item.unitCost.toFixed(2)}</TableCell>
                          <TableCell>AFN {item.sellingPrice.toFixed(2)}</TableCell>
                          <TableCell className="text-sm">
                            {typeof item.supplier === "object" ? item.supplier.name : item.supplier}
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(item.receivedDate), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell>{getStatusBadge(item.status)}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" onClick={() => openAdjustDialog(item, "add")} title="Add Stock">
                              <Plus className="h-4 w-4 text-green-600" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openAdjustDialog(item, "remove")} title="Remove Stock">
                              <Minus className="h-4 w-4 text-red-600" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openAdjustDialog(item, "damage")} title="Mark Damaged">
                              <AlertTriangle className="h-4 w-4 text-orange-600" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => openAdjustDialog(item, "expire")} title="Mark Expired">
                              <Calendar className="h-4 w-4 text-red-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 border-t">
                <div className="text-sm text-muted-foreground">
                  Showing {((page - 1) * 50) + 1} to {Math.min(page * 50, total)} of {total} batches
                </div>
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious onClick={() => setPage(page - 1)} disabled={page === 1} />
                    </PaginationItem>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum = i + 1;
                      if (totalPages > 5) {
                        if (page > 3) pageNum = page - 2 + i;
                        if (pageNum > totalPages) pageNum = totalPages - (4 - i);
                      }
                      return (
                        <PaginationItem key={pageNum}>
                          <PaginationLink onClick={() => setPage(pageNum)} isActive={page === pageNum}>
                            {pageNum}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    })}
                    <PaginationItem>
                      <PaginationNext onClick={() => setPage(page + 1)} disabled={page === totalPages} />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Adjust Stock Dialog */}
      <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {adjustType === "add" && "Add Stock"}
              {adjustType === "remove" && "Remove Stock"}
              {adjustType === "damage" && "Mark Damaged"}
              {adjustType === "expire" && "Mark Expired"}
            </DialogTitle>
          </DialogHeader>
          <Form {...adjustForm}>
            <form onSubmit={adjustForm.handleSubmit(handleAdjustSubmit)} className="space-y-4 p-4">
              {selectedBatch && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="font-medium">{selectedBatch.medicine.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Batch: {selectedBatch.batchNumber} • Available: {selectedBatch.availableQuantity}
                  </p>
                </div>
              )}
              <FormField
                control={adjustForm.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max={selectedBatch?.availableQuantity || 999999}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={adjustForm.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason *</FormLabel>
                    <FormControl>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select reason" />
                        </SelectTrigger>
                        <SelectContent>
                          {adjustType === "add" && (
                            <>
                              <SelectItem value="purchase_receipt">Purchase Receipt</SelectItem>
                              <SelectItem value="return_from_customer">Return from Customer</SelectItem>
                              <SelectItem value="transfer_in">Transfer In</SelectItem>
                              <SelectItem value="adjustment">Stock Adjustment</SelectItem>
                              <SelectItem value="opening_stock">Opening Stock</SelectItem>
                            </>
                          )}
                          {adjustType === "remove" && (
                            <>
                              <SelectItem value="sale">Sale/Dispensing</SelectItem>
                              <SelectItem value="transfer_out">Transfer Out</SelectItem>
                              <SelectItem value="adjustment">Stock Adjustment</SelectItem>
                            </>
                          )}
                          {adjustType === "damage" && (
                            <>
                              <SelectItem value="physical_damage">Physical Damage</SelectItem>
                              <SelectItem value="contamination">Contamination</SelectItem>
                              <SelectItem value="packaging_damage">Packaging Damage</SelectItem>
                            </>
                          )}
                          {adjustType === "expire" && (
                            <>
                              <SelectItem value="natural_expiry">Natural Expiry</SelectItem>
                              <SelectItem value="early_expiry">Early Expiry</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={adjustForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <textarea
                        placeholder="Additional notes"
                        className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAdjustDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {adjustType === "add" ? "Add Stock" : adjustType === "remove" ? "Remove" : adjustType === "damage" ? "Mark Damaged" : "Mark Expired"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Import missing icons
import { CheckCircle, DollarSign, AlertCircle, Minus } from "lucide-react";