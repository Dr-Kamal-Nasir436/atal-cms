// app/laboratory/inventory/purchase-orders/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { Loader2, Truck } from "lucide-react";
import { format } from "date-fns";

interface Order {
  _id: string;
  orderId: string;
  supplier: { name: string };
  status: string;
  orderDate: string;
  totalAmount: number;
  paymentStatus: string;
}

export default function LabPurchaseOrdersPage() {
  const { accessToken, user } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(
        "/api/laboratory/inventory/purchase-orders?limit=100",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const d = await res.json();
      if (d.success) setOrders(d.data || []);
      else toast.error(d.error);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  if (user && !["admin", "lab_technician"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Truck className="h-6 w-6" /> Lab Purchase Orders
      </h1>
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No purchase orders. Create stock via Quick Stock In to auto-generate.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((o) => (
                    <TableRow key={o._id}>
                      <TableCell className="font-mono font-medium">
                        {o.orderId}
                      </TableCell>
                      <TableCell>{o.supplier?.name}</TableCell>
                      <TableCell className="text-xs">
                        {format(new Date(o.orderDate), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{o.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{o.paymentStatus}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        AFN {o.totalAmount.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}