// app/pharmacy/purchase-orders/page.tsx
"use client";

import { useState, useEffect } from "react";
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
  Plus,
  Search,
  Filter,
  Truck,
  Eye,
  Edit,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Package,
  DollarSign,
  Calendar,
  Trash2,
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

const purchaseOrderSchema = z.object({
  supplier: z.string().min(1, "Supplier is required"),
  expectedDeliveryDate: z.string().optional(),
  notes: z.string().optional(),
});

type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>;

interface Supplier {
  _id: string;
  supplierId: string;
  name: string;
  contactPerson?: string;
  phone: string;
}

interface MedicineOption {
  _id: string;
  name: string;
  form: string;
  dosage: string;
  purchasePrice: number;
  sellingPrice: number;
}

interface PurchaseOrderItemLine {
  medicine: string;
  quantity: number;
  unitCost: number;
}

interface PurchaseOrderItem {
  medicine: {
    _id: string;
    name: string;
    form: string;
    dosage: string;
  };
  quantity: number;
  unitCost: number;
  totalCost: number;
  receivedQuantity: number;
  status: string;
}

interface PurchaseOrder {
  _id: string;
  orderId: string;
  supplier: Supplier | string;
  status: "draft" | "ordered" | "partial" | "received" | "cancelled";
  orderDate: string;
  expectedDeliveryDate?: string;
  receivedDate?: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  paymentStatus: string;
  items: PurchaseOrderItem[];
  notes?: string;
  createdBy: { name: string } | string;
  receivedBy?: { name: string } | string;
}

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const { accessToken } = useAuthStore();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [viewOrder, setViewOrder] = useState<PurchaseOrder | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [medicines, setMedicines] = useState<MedicineOption[]>([]);
  const [items, setItems] = useState<PurchaseOrderItemLine[]>([]);

  const form = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: {
      supplier: "",
      expectedDeliveryDate: "",
      notes: "",
    },
  });

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (searchTerm) params.append("search", searchTerm);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`/api/pharmacy/purchase-orders?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) {
        setOrders(data.data);
        setTotalPages(data.pagination.pages);
        setTotal(data.pagination.total);
      }
    } catch (error) {
      console.error("Error fetching purchase orders:", error);
      toast.error("Failed to load purchase orders");
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const res = await fetch("/api/pharmacy/suppliers?limit=100", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) setSuppliers(data.data);
    } catch (error) {
      console.error("Error fetching suppliers:", error);
    }
  };

  const fetchMedicines = async () => {
    try {
      const res = await fetch("/api/pharmacy/medicines?limit=200", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (data.success) setMedicines(data.data);
    } catch (error) {
      console.error("Error fetching medicines:", error);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchSuppliers();
    fetchMedicines();
  }, [page, searchTerm, statusFilter]);

  const handleSubmit = async (data: PurchaseOrderFormData) => {
    const cleanItems = items.filter((i) => i.medicine);
    if (cleanItems.length === 0) {
      toast.error("Add at least one order item");
      return;
    }
    setIsSubmitting(true);
    try {
      const url = editingOrder
        ? `/api/pharmacy/purchase-orders/${editingOrder._id}`
        : "/api/pharmacy/purchase-orders";
      const method = editingOrder ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ ...data, items: cleanItems }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to save purchase order");

      toast.success(editingOrder ? "Purchase order updated" : "Purchase order created");
      setDialogOpen(false);
      setEditingOrder(null);
      setItems([]);
      form.reset();
      fetchOrders();
    } catch (error: any) {
      toast.error(error.message || "Failed to save purchase order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleView = (order: PurchaseOrder) => {
    setViewOrder(order);
    setViewDialogOpen(true);
  };

  const handleEdit = (order: PurchaseOrder) => {
    setEditingOrder(order);
    form.reset({
      supplier: typeof order.supplier === "object" ? order.supplier._id : order.supplier,
      expectedDeliveryDate: order.expectedDeliveryDate ? order.expectedDeliveryDate.split("T")[0] : "",
      notes: order.notes || "",
    });
    setItems(
      (order.items || []).map((it) => ({
        medicine: typeof it.medicine === "object" ? it.medicine._id : String(it.medicine),
        quantity: it.quantity,
        unitCost: it.unitCost,
      })),
    );
    setDialogOpen(true);
  };

  const openAddDialog = () => {
    setEditingOrder(null);
    form.reset();
    setItems([{ medicine: "", quantity: 1, unitCost: 0 }]);
    setDialogOpen(true);
  };

  const addItemRow = () => setItems((prev) => [...prev, { medicine: "", quantity: 1, unitCost: 0 }]);
  const removeItemRow = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateItemRow = (idx: number, patch: Partial<PurchaseOrderItemLine>) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      draft: "bg-gray-100 text-gray-800",
      ordered: "bg-blue-100 text-blue-800",
      partial: "bg-yellow-100 text-yellow-800",
      received: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    };
    return (
      <Badge variant="outline" className={variants[status] || "bg-gray-100 text-gray-800"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const getPaymentStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      unpaid: "bg-red-100 text-red-800",
      partial: "bg-yellow-100 text-yellow-800",
      paid: "bg-green-100 text-green-800",
    };
    return (
      <Badge variant="outline" className={variants[status] || "bg-gray-100 text-gray-800"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Truck className="h-8 w-8" />
            Purchase Orders
          </h1>
          <p className="text-gray-500 mt-1">Manage medicine purchase orders and supplier receipts</p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="mr-2 h-4 w-4" />
          New Purchase Order
        </Button>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by order ID, supplier, notes..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="ordered">Ordered</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="received">Received</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12">
              <Truck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Purchase Orders</h3>
              <p className="text-gray-500 mb-6">Create your first purchase order</p>
              <Button onClick={openAddDialog}>
                <Plus className="mr-2 h-4 w-4" />
                New Purchase Order
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Order Date</TableHead>
                      <TableHead>Expected Delivery</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Paid</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order._id}>
                        <TableCell className="font-mono font-medium">{order.orderId}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {typeof order.supplier === "object" ? order.supplier.name : order.supplier}
                            </p>
                            {typeof order.supplier === "object" && order.supplier.contactPerson && (
                              <p className="text-xs text-muted-foreground">{order.supplier.contactPerson}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(new Date(order.orderDate), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-sm">
                          {order.expectedDeliveryDate
                            ? format(new Date(order.expectedDeliveryDate), "MMM d, yyyy")
                            : "Not set"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{order.items.length} items</Badge>
                        </TableCell>
                        <TableCell className="font-medium">AFN {order.totalAmount.toLocaleString()}</TableCell>
                        <TableCell>AFN {order.paidAmount.toLocaleString()}</TableCell>
                        <TableCell className={order.balance > 0 ? "text-red-600 font-medium" : "text-green-600"}>
                          AFN {order.balance.toLocaleString()}
                        </TableCell>
                        <TableCell>{getStatusBadge(order.status)}</TableCell>
                        <TableCell>{getPaymentStatusBadge(order.paymentStatus)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleView(order)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          {(order.status === "draft" || order.status === "ordered") && (
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(order)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 border-t">
                <div className="text-sm text-muted-foreground">
                  Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} orders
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

      {/* View Order Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Purchase Order: {viewOrder?.orderId}
            </DialogTitle>
          </DialogHeader>
          {viewOrder && (
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-muted-foreground">Supplier</Label>
                  <p className="font-medium">
                    {typeof viewOrder.supplier === "object" ? viewOrder.supplier.name : viewOrder.supplier}
                  </p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Order Date</Label>
                  <p>{format(new Date(viewOrder.orderDate), "MMM d, yyyy")}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Expected Delivery</Label>
                  <p>
                    {viewOrder.expectedDeliveryDate
                      ? format(new Date(viewOrder.expectedDeliveryDate), "MMM d, yyyy")
                      : "Not set"}
                  </p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Status</Label>
                  <p>{getStatusBadge(viewOrder.status)}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Total Amount</Label>
                  <p className="font-medium">AFN {viewOrder.totalAmount.toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Paid</Label>
                  <p>AFN {viewOrder.paidAmount.toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Balance</Label>
                  <p className={viewOrder.balance > 0 ? "text-red-600 font-medium" : "text-green-600"}>
                    AFN {viewOrder.balance.toLocaleString()}
                  </p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Payment Status</Label>
                  <p>{getPaymentStatusBadge(viewOrder.paymentStatus)}</p>
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-sm font-medium mb-2">Items</Label>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Medicine</TableHead>
                        <TableHead>Form</TableHead>
                        <TableHead>Dosage</TableHead>
                        <TableHead>Ordered</TableHead>
                        <TableHead>Received</TableHead>
                        <TableHead>Unit Cost</TableHead>
                        <TableHead>Total Cost</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {viewOrder.items.map((item, index) => (
                        <TableRow key={index}>
                          <TableCell>{item.medicine.name}</TableCell>
                          <TableCell>{item.medicine.form}</TableCell>
                          <TableCell>{item.medicine.dosage}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.receivedQuantity}</TableCell>
                          <TableCell>AFN {item.unitCost.toFixed(2)}</TableCell>
                          <TableCell>AFN {item.totalCost.toFixed(2)}</TableCell>
                          <TableCell>{getStatusBadge(item.status)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {viewOrder.notes && (
                <div>
                  <Label className="text-sm text-muted-foreground">Notes</Label>
                  <p className="text-sm">{viewOrder.notes}</p>
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                  Close
                </Button>
                {(viewOrder.status === "ordered" || viewOrder.status === "partial") && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setViewDialogOpen(false);
                      const supplierId =
                        typeof viewOrder.supplier === "object"
                          ? viewOrder.supplier._id
                          : viewOrder.supplier;
                      router.push(
                        `/pharmacy/quick-stock${supplierId ? `?supplier=${supplierId}` : ""}`,
                      );
                    }}
                  >
                    <Truck className="mr-2 h-4 w-4" />
                    Receive Stock
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Order Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingOrder ? "Edit Purchase Order" : "New Purchase Order"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4 p-4">
              <FormField
                control={form.control}
                name="supplier"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier *</FormLabel>
                    <FormControl>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select supplier" />
                        </SelectTrigger>
                        <SelectContent>
                          {suppliers.map((supplier) => (
                            <SelectItem key={supplier._id} value={supplier._id}>
                              {supplier.name} {supplier.contactPerson && `(${supplier.contactPerson})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expectedDeliveryDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expected Delivery Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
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

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <FormLabel>Order Items *</FormLabel>
                  <Button type="button" variant="outline" size="sm" onClick={addItemRow}>
                    <Plus className="mr-1 h-4 w-4" /> Add item
                  </Button>
                </div>
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-6">
                        <Select
                          value={it.medicine}
                          onValueChange={(v) => {
                            const med = medicines.find((m) => m._id === v);
                            updateItemRow(idx, {
                              medicine: v,
                              unitCost: med ? med.purchasePrice : it.unitCost,
                            });
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select medicine" />
                          </SelectTrigger>
                          <SelectContent>
                            {medicines.map((m) => (
                              <SelectItem key={m._id} value={m._id}>
                                {m.name}{m.dosage ? ` (${m.dosage})` : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-2">
                        <Input
                          type="number"
                          min={1}
                          value={it.quantity}
                          onChange={(e) =>
                            updateItemRow(idx, { quantity: parseInt(e.target.value) || 1 })
                          }
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.unitCost}
                          onChange={(e) =>
                            updateItemRow(idx, { unitCost: parseFloat(e.target.value) || 0 })
                          }
                          placeholder="Unit cost"
                        />
                      </div>
                      <div className="col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItemRow(idx)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <p className="text-sm text-muted-foreground">No items. Click "Add item".</p>
                  )}
                </div>
                {items.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Estimated total: AFN{" "}
                    {items
                      .reduce((sum, it) => sum + it.quantity * it.unitCost, 0)
                      .toFixed(2)}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : editingOrder ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}