// app/pharmacy/pos/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
} from "@/components/ui/dialog";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  DollarSign,
  Printer,
  X,
  Check,
  User,
  Smartphone,
  Shield,
  Loader2,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Banknote,
  Receipt,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface MedicineStock {
  _id: string;
  batchNumber: string;
  expiryDate: string;
  availableQuantity: number;
  unitCost: number;
  sellingPrice: number;
  supplier: string;
}

interface Medicine {
  _id: string;
  medicineId: string;
  name: string;
  genericName?: string;
  form: string;
  dosage: string;
  sellingPrice: number;
  barcode?: string;
  taxRate: number;
  discountAllowed: boolean;
  maxDiscountPercent: number;
  requiresPrescription: boolean;
  stock: MedicineStock[];
}

interface CartItem {
  medicine: Medicine;
  stock: MedicineStock;
  quantity: number;
  discount: number;
  lineTotal: number;
}

interface Customer {
  _id?: string;
  name: string;
  phone: string;
  email?: string;
}

interface HeldSale {
  _id: string;
  holdNumber: string;
  customerName: string;
  totals: { total: number };
  createdAt: string;
}

type PaymentMethod = "cash" | "card" | "mobile" | "credit" | "mixed";

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  mobile: "Mobile",
  credit: "Credit",
  mixed: "Mixed",
};

export default function POSPage() {
  const { user, accessToken } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Medicine[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<Customer>({
    name: "Walk-in Customer",
    phone: "",
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [paymentDetails, setPaymentDetails] = useState({
    cash: 0,
    card: 0,
    mobile: 0,
    credit: 0,
  });
  const [amountReceived, setAmountReceived] = useState(0);
  const [overallDiscountPercent, setOverallDiscountPercent] = useState(0);
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showHeldDialog, setShowHeldDialog] = useState(false);
  const [heldSales, setHeldSales] = useState<HeldSale[]>([]);
  const [cashierSession, setCashierSession] = useState<any>(null);
  const [showOpenSession, setShowOpenSession] = useState(false);
  const [openingFloat, setOpeningFloat] = useState(0);
  const [lastSale, setLastSale] = useState<any>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  const searchTimeoutRef = useRef<any>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const qtyInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const idempotencyKeyRef = useRef<string>("");

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (accessToken) h.Authorization = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  const refreshSession = useCallback(async () => {
    if (!accessToken) return;
    // Cashier reconciliation is restricted for pharmacists. POS still works
    // without a register session.
    if (user?.role === "pharmacist") {
      setCashierSession(null);
      return;
    }
    try {
      const res = await fetch("/api/pharmacy/cashier/sessions", {
        headers: authHeaders,
      });
      const data = await res.json();
      if (data.success && data.data?.length) {
        const open = data.data.find((s: any) => s.status === "open");
        setCashierSession(open || null);
      }
    } catch (e) {
      console.error(e);
    }
  }, [accessToken, authHeaders, user?.role]);

  useEffect(() => {
    refreshSession();
    searchInputRef.current?.focus();
  }, [refreshSession]);

  const searchMedicines = useCallback(
    async (term: string) => {
      if (!term.trim() || term.length < 2) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/pharmacy/medicines/search?q=${encodeURIComponent(
            term,
          )}&limit=20&includeStock=true`,
          { headers: authHeaders },
        );
        const data = await res.json();
        if (data.success) setSearchResults(data.data || []);
      } catch (e) {
        console.error(e);
      }
    },
    [authHeaders],
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => searchMedicines(value), 250);
  };

  // Totals
  const subtotal = cart.reduce(
    (sum, item) => sum + item.quantity * item.medicine.sellingPrice,
    0,
  );
  const itemDiscountAmount = cart.reduce(
    (sum, item) =>
      sum + (item.quantity * item.medicine.sellingPrice * item.discount) / 100,
    0,
  );
  const overallDiscountAmount = (subtotal - itemDiscountAmount) *
    (overallDiscountPercent / 100);
  const discountAmount = itemDiscountAmount + overallDiscountAmount;
  const taxAmount = cart.reduce((sum, item) => {
    const taxable =
      item.quantity *
      item.medicine.sellingPrice *
      (1 - item.discount / 100);
    return sum + (taxable * item.medicine.taxRate) / 100;
  }, 0);
  const total = Math.max(0, subtotal - discountAmount + taxAmount);

  const paidTotal =
    paymentMethod === "mixed"
      ? paymentDetails.cash +
        paymentDetails.card +
        paymentDetails.mobile +
        paymentDetails.credit
      : amountReceived;
  const change = paidTotal - total;

  // Add to cart with FEFO batch selection
  const addToCart = useCallback(
    (medicine: Medicine) => {
      const availableStock = (medicine.stock || [])
        .filter(
          (s) => s.availableQuantity > 0 && new Date(s.expiryDate) > new Date(),
        )
        .sort(
          (a, b) =>
            new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
        );
      if (availableStock.length === 0) {
        toast.error(`${medicine.name} is out of stock`);
        return;
      }
      const stock = availableStock[0];
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.medicine._id === medicine._id && i.stock._id === stock._id,
        );
        if (idx >= 0) {
          if (prev[idx].quantity + 1 > stock.availableQuantity) {
            toast.error(
              `Only ${stock.availableQuantity} units available for this batch`,
            );
            return prev;
          }
          return prev.map((it, i) =>
            i === idx
              ? {
                  ...it,
                  quantity: it.quantity + 1,
                  lineTotal:
                    (it.quantity + 1) *
                    it.medicine.sellingPrice *
                    (1 - it.discount / 100),
                }
              : it,
          );
        }
        return [
          ...prev,
          {
            medicine,
            stock,
            quantity: 1,
            discount: 0,
            lineTotal: medicine.sellingPrice,
          },
        ];
      });
      setSearchTerm("");
      setSearchResults([]);
      toast.success(`Added ${medicine.name}`);
      searchInputRef.current?.focus();
    },
    [],
  );

  // Barcode scan on Enter
  const handleSearchKeyDown = async (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const term = searchInputRef.current?.value?.trim();
      if (!term) return;
      try {
        const res = await fetch(
          `/api/pharmacy/medicines/search?q=${encodeURIComponent(
            term,
          )}&limit=5&includeStock=true`,
          { headers: authHeaders },
        );
        const data = await res.json();
        if (data.success && data.data?.length) {
          const exact = data.data.find(
            (m: Medicine) => m.barcode === term || m.medicineId === term,
          );
          addToCart(exact || data.data[0]);
        } else {
          toast.error("Medicine not found");
        }
      } catch (e) {
        toast.error("Scan failed");
      }
    }
  };

  const updateQuantity = (index: number, delta: number) => {
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const newQty = item.quantity + delta;
        if (newQty < 1) return item;
        if (newQty > item.stock.availableQuantity) {
          toast.error(`Only ${item.stock.availableQuantity} units available`);
          return item;
        }
        return {
          ...item,
          quantity: newQty,
          lineTotal:
            newQty * item.medicine.sellingPrice * (1 - item.discount / 100),
        };
      }),
    );
  };

  const setDirectQuantity = (index: number, qty: number) => {
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        if (qty < 1) return item;
        if (qty > item.stock.availableQuantity) {
          toast.error(`Only ${item.stock.availableQuantity} units available`);
          return item;
        }
        return {
          ...item,
          quantity: qty,
          lineTotal:
            qty * item.medicine.sellingPrice * (1 - item.discount / 100),
        };
      }),
    );
  };

  const updateDiscount = (index: number, discount: number) => {
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const max = item.medicine.discountAllowed
          ? item.medicine.maxDiscountPercent
          : 0;
        const d = Math.max(0, Math.min(max, discount));
        return {
          ...item,
          discount: d,
          lineTotal:
            item.quantity * item.medicine.sellingPrice * (1 - d / 100),
        };
      }),
    );
  };

  const removeFromCart = (index: number) =>
    setCart((prev) => prev.filter((_, i) => i !== index));

  const clearCart = () => {
    setCart([]);
    setCustomer({ name: "Walk-in Customer", phone: "" });
    setOverallDiscountPercent(0);
    setNotes("");
    setAmountReceived(0);
    setPaymentDetails({ cash: 0, card: 0, mobile: 0, credit: 0 });
    idempotencyKeyRef.current = "";
  };

  // Keyboard shortcuts F2-F9
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F3") {
        e.preventDefault();
        setCustomer({ name: "Walk-in Customer", phone: "" });
        toast.info("New customer");
      } else if (e.key === "F4") {
        e.preventDefault();
        // permission gate for discount
        if (user && ["admin", "pharmacy_head"].includes(user.role)) {
          const v = prompt("Overall discount percent:");
          const n = parseFloat(v || "0");
          if (!isNaN(n)) setOverallDiscountPercent(Math.max(0, Math.min(100, n)));
        } else {
          toast.warning("Discount requires manager permission");
        }
      } else if (e.key === "F5") {
        e.preventDefault();
        if (cart.length) setShowPaymentDialog(true);
      } else if (e.key === "F6") {
        e.preventDefault();
        handleHoldSale();
      } else if (e.key === "F7") {
        e.preventDefault();
        loadHeldSales();
        setShowHeldDialog(true);
      } else if (e.key === "F8") {
        e.preventDefault();
        if (cart.length) handlePayment();
      } else if (e.key === "F9") {
        e.preventDefault();
        if (lastSale) {
          setShowReceipt(true);
        } else {
          toast.info("No recent sale to print");
        }
      } else if (e.key === "Escape") {
        if (showPaymentDialog) setShowPaymentDialog(false);
        else if (showHeldDialog) setShowHeldDialog(false);
        else if (showReceipt) setShowReceipt(false);
        else {
          setSearchTerm("");
          setSearchResults([]);
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  const handleHoldSale = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    try {
      const items = cart.map((item) => ({
        medicine: item.medicine._id,
        medicineStock: item.stock._id,
        name: item.medicine.name,
        batchNumber: item.stock.batchNumber,
        expiryDate: item.stock.expiryDate,
        quantity: item.quantity,
        unitPrice: item.medicine.sellingPrice,
        discount: item.discount,
        taxRate: item.medicine.taxRate,
      }));
      const res = await fetch("/api/pharmacy/pos/held-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          cart: items,
          customerName: customer.name,
          customerPhone: customer.phone,
          customerEmail: customer.email,
          totals: { subtotal, discountAmount, taxAmount, total },
          notes,
          cashierSession: cashierSession?._id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.error || "Failed to hold sale");
      toast.success(`Sale held: ${data.data.holdNumber}`);
      clearCart();
    } catch (e: any) {
      toast.error(e.message || "Hold failed");
    }
  };

  const loadHeldSales = async () => {
    try {
      const res = await fetch("/api/pharmacy/pos/held-sales", {
        headers: authHeaders,
      });
      const data = await res.json();
      if (data.success) setHeldSales(data.data || []);
    } catch (e) {
      toast.error("Failed to load held sales");
    }
  };

  const retrieveHeldSale = async (held: HeldSale) => {
    try {
      const res = await fetch(
        `/api/pharmacy/pos/held-sales/${held._id}`,
        { headers: authHeaders },
      );
      const data = await res.json();
      if (!data.success) throw new Error("Not found");
      const h = data.data;
      setCart(
        h.cart.map((c: any) => {
          const stock = {
            _id: c.medicineStock,
            batchNumber: c.batchNumber,
            expiryDate: c.expiryDate,
            availableQuantity: c.quantity,
            unitCost: 0,
            sellingPrice: c.unitPrice,
            supplier: "",
          };
          const med: Medicine = {
            _id: c.medicine,
            medicineId: "",
            name: c.name,
            form: "",
            dosage: "",
            sellingPrice: c.unitPrice,
            taxRate: c.taxRate,
            discountAllowed: true,
            maxDiscountPercent: 100,
            requiresPrescription: false,
            stock: [stock],
          };
          return {
            medicine: med,
            stock,
            quantity: c.quantity,
            discount: c.discount,
            lineTotal: c.quantity * c.unitPrice * (1 - c.discount / 100),
          };
        }),
      );
      setCustomer({
        name: h.customerName || "Walk-in Customer",
        phone: h.customerPhone || "",
        email: h.customerEmail,
      });
      setNotes(h.notes || "");
      await fetch(`/api/pharmacy/pos/held-sales/${h._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action: "retrieved" }),
      });
      setShowHeldDialog(false);
      toast.success(`Retrieved ${h.holdNumber}`);
      searchInputRef.current?.focus();
    } catch (e: any) {
      toast.error(e.message || "Retrieve failed");
    }
  };

  const openCashierSession = async () => {
    try {
      const res = await fetch("/api/pharmacy/cashier/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ openingFloat }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.error || "Failed to open session");
      toast.success("Register opened");
      setShowOpenSession(false);
      refreshSession();
    } catch (e: any) {
      toast.error(e.message || "Failed to open session");
    }
  };

  const handlePayment = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    if (paymentMethod !== "mixed" && amountReceived < total) {
      toast.error("Amount received is less than total");
      return;
    }
    if (paymentMethod === "mixed" && paidTotal < total) {
      toast.error("Split payment total is less than total");
      return;
    }
    setProcessing(true);
    try {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = `POS-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;
      }
      const items = cart.map((item) => ({
        medicine: item.medicine._id,
        medicineStock: item.stock._id,
        name: item.medicine.name,
        batchNumber: item.stock.batchNumber,
        expiryDate: item.stock.expiryDate,
        quantity: item.quantity,
        unitPrice: item.medicine.sellingPrice,
        discount: item.discount,
        taxRate: item.medicine.taxRate,
      }));
      const res = await fetch("/api/pharmacy/pos/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          saleType: "pos",
          customerName: customer.name,
          customerPhone: customer.phone || "N/A",
          customerEmail: customer.email,
          customer: customer._id,
          items,
          discountAmount,
          taxAmount,
          amountPaid: paidTotal,
          paymentMethod,
          paymentDetails: paymentMethod === "mixed" ? paymentDetails : undefined,
          cashierSession: cashierSession?._id,
          notes,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.error || "Failed to process sale");
      setLastSale(data.data);
      setShowPaymentDialog(false);
      setShowReceipt(true);
      toast.success("Sale completed");
      clearCart();
      refreshSession();
    } catch (e: any) {
      toast.error(e.message || "Payment failed");
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amount: number) =>
    `AFN ${amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  if (user && !["admin", "pharmacist", "pharmacy_head", "receptionist"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access POS.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShoppingCart className="h-6 w-6" /> Point of Sale
        </h1>
        <div className="flex items-center gap-2">
          {cashierSession ? (
            <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> Register:{" "}
              {cashierSession.sessionId}
            </Badge>
          ) : user?.role !== "pharmacist" ? (
            <Button variant="outline" size="sm" onClick={() => setShowOpenSession(true)}>
              <CreditCard className="h-4 w-4 mr-2" /> Open Register
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => { loadHeldSales(); setShowHeldDialog(true); }}>
            <PauseCircle className="h-4 w-4 mr-2" /> Held Sales (F7)
          </Button>
        </div>
      </div>

      {/* Shortcut bar */}
      <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
        {[
          ["F2", "Search"],
          ["F3", "New Customer"],
          ["F4", "Discount"],
          ["F5", "Checkout"],
          ["F6", "Hold"],
          ["F7", "Retrieve"],
          ["F8", "Pay"],
          ["F9", "Print"],
          ["Esc", "Clear"],
        ].map(([k, l]) => (
          <Badge key={k} variant="outline" className="gap-1">
            <span className="font-mono font-semibold">{k}</span> {l}
          </Badge>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Left: search + cart */}
        <div className="flex-1 min-w-0 space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  className="pl-9"
                  placeholder="Scan barcode or search medicine (F2)"
                  value={searchTerm}
                  onChange={handleSearchChange}
                  onKeyDown={handleSearchKeyDown}
                  autoComplete="off"
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-3 border rounded-md max-h-64 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Medicine</TableHead>
                        <TableHead>Form</TableHead>
                        <TableHead className="text-right">Price</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right">Exp</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {searchResults.map((med) => {
                        const totalStock = (med.stock || []).reduce(
                          (s, b) => s + b.availableQuantity,
                          0,
                        );
                        const soonest = (med.stock || [])
                          .filter((b) => b.availableQuantity > 0)
                          .sort(
                            (a, b) =>
                              new Date(a.expiryDate).getTime() -
                              new Date(b.expiryDate).getTime(),
                          )[0];
                        return (
                          <TableRow
                            key={med._id}
                            className="cursor-pointer"
                            onClick={() => addToCart(med)}
                          >
                            <TableCell>
                              <div className="font-medium">{med.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {med.genericName}
                              </div>
                            </TableCell>
                            <TableCell>{med.form}</TableCell>
                            <TableCell className="text-right">
                              {formatCurrency(med.sellingPrice)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant={
                                  totalStock > 0 ? "default" : "destructive"
                                }
                              >
                                {totalStock}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-xs">
                              {soonest
                                ? format(
                                    new Date(soonest.expiryDate),
                                    "MMM yy",
                                  )
                                : "-"}
                            </TableCell>
                            <TableCell>
                              <Button
                                size="sm"
                                disabled={totalStock === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToCart(med);
                                }}
                              >
                                <Plus className="h-4 w-4" />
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

          <Card className="min-h-[300px]">
            <CardHeader className="pb-2 flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" /> Cart ({cart.length})
              </CardTitle>
              {cart.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={clearCart}>
                    <X className="h-4 w-4 mr-1" /> Clear
                  </Button>
                  <Button size="sm" onClick={() => setShowPaymentDialog(true)}>
                    Checkout (F5)
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-56 text-muted-foreground">
                  <ShoppingCart className="h-12 w-12 mb-2 opacity-50" />
                  <p>Scan or search to add medicines</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead className="w-28">Qty</TableHead>
                        <TableHead className="w-20">Disc%</TableHead>
                        <TableHead className="w-28 text-right">Price</TableHead>
                        <TableHead className="w-28 text-right">Total</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cart.map((item, index) => (
                        <TableRow key={index}>
                          <TableCell>
                            <div className="font-medium">
                              {item.medicine.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {item.stock.batchNumber} ·{" "}
                              {format(
                                new Date(item.stock.expiryDate),
                                "MMM d, yyyy",
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(index, -1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                ref={(el) => {
                                  qtyInputRefs.current[index] = el;
                                }}
                                type="number"
                                className="w-14 text-center h-7"
                                value={item.quantity}
                                onChange={(e) =>
                                  setDirectQuantity(
                                    index,
                                    parseInt(e.target.value) || 1,
                                  )
                                }
                              />
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => updateQuantity(index, 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={0}
                              max={
                                item.medicine.discountAllowed
                                  ? item.medicine.maxDiscountPercent
                                  : 0
                              }
                              className="w-16 text-center h-7"
                              value={item.discount}
                              onChange={(e) =>
                                updateDiscount(
                                  index,
                                  parseFloat(e.target.value) || 0,
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(item.medicine.sellingPrice)}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(item.lineTotal)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => removeFromCart(index)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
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

        {/* Right: totals */}
        <div className="w-full lg:w-80 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="h-4 w-4" /> Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{formatCurrency(taxAmount)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Label className="text-xs whitespace-nowrap">
                  Overall Disc %
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  className="w-20 h-8"
                  value={overallDiscountPercent}
                  onChange={(e) => {
                    if (
                      user &&
                      ["admin", "pharmacy_head"].includes(user.role)
                    ) {
                      setOverallDiscountPercent(
                        parseFloat(e.target.value) || 0,
                      );
                    } else {
                      toast.warning("Requires manager permission");
                    }
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" /> Customer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Input
                value={customer.name}
                onChange={(e) =>
                  setCustomer({ ...customer, name: e.target.value })
                }
                placeholder="Walk-in Customer"
              />
              <Input
                type="tel"
                value={customer.phone}
                onChange={(e) =>
                  setCustomer({ ...customer, phone: e.target.value })
                }
                placeholder="Phone"
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Payment dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg bg-muted p-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="font-semibold">{formatCurrency(total)}</span>
              </div>
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">
                    <span className="flex items-center gap-2">
                      <Banknote className="h-4 w-4" /> Cash
                    </span>
                  </SelectItem>
                  <SelectItem value="card">
                    <span className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4" /> Card
                    </span>
                  </SelectItem>
                  <SelectItem value="mobile">
                    <span className="flex items-center gap-2">
                      <Smartphone className="h-4 w-4" /> Mobile
                    </span>
                  </SelectItem>
                  <SelectItem value="credit">
                    <span className="flex items-center gap-2">
                      <Shield className="h-4 w-4" /> Credit
                    </span>
                  </SelectItem>
                  <SelectItem value="mixed">
                    <span className="flex items-center gap-2">
                      <Plus className="h-4 w-4" /> Split / Mixed
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {paymentMethod !== "mixed" ? (
              <div>
                <Label>Amount Received</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="number"
                    step="0.01"
                    className="pl-9"
                    value={amountReceived || ""}
                    onChange={(e) =>
                      setAmountReceived(parseFloat(e.target.value) || 0)
                    }
                    placeholder={formatCurrency(total)}
                  />
                </div>
                {amountReceived > 0 && (
                  <p
                    className={`text-sm mt-1 ${
                      change >= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {change >= 0 ? "Change: " : "Remaining: "}
                    {formatCurrency(Math.abs(change))}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {(
                  ["cash", "card", "mobile", "credit"] as const
                ).map((m) => (
                  <div key={m}>
                    <Label className="capitalize text-xs">{m}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={paymentDetails[m] || ""}
                      onChange={(e) =>
                        setPaymentDetails({
                          ...paymentDetails,
                          [m]: parseFloat(e.target.value) || 0,
                        })
                      }
                      placeholder="0"
                    />
                  </div>
                ))}
                <div className="col-span-2 text-sm">
                  Paid: {formatCurrency(paidTotal)} ·{" "}
                  <span
                    className={
                      paidTotal >= total ? "text-green-600" : "text-red-600"
                    }
                  >
                    {paidTotal >= total ? "Change" : "Remaining"}:{" "}
                    {formatCurrency(Math.abs(change))}
                  </span>
                </div>
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                onClick={() => setShowPaymentDialog(false)}
                disabled={processing}
              >
                Cancel
              </Button>
              <Button onClick={handlePayment} disabled={processing}>
                {processing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 mr-2" />
                )}
                Complete (F8)
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Held sales dialog */}
      <Dialog open={showHeldDialog} onOpenChange={setShowHeldDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Held Sales</DialogTitle>
          </DialogHeader>
          {heldSales.length === 0 ? (
            <p className="text-muted-foreground text-sm py-6 text-center">
              No held sales
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {heldSales.map((h) => (
                <div
                  key={h._id}
                  className="flex items-center justify-between border rounded-md p-3"
                >
                  <div>
                    <div className="font-medium">{h.holdNumber}</div>
                    <div className="text-xs text-muted-foreground">
                      {h.customerName} · {formatCurrency(h.totals.total)}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => retrieveHeldSale(h)}>
                    <PlayCircle className="h-4 w-4 mr-1" /> Retrieve
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Open session dialog */}
      <Dialog open={showOpenSession} onOpenChange={setShowOpenSession}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Open Cashier Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Opening Float (AFN)</Label>
              <Input
                type="number"
                min={0}
                value={openingFloat}
                onChange={(e) =>
                  setOpeningFloat(parseFloat(e.target.value) || 0)
                }
              />
            </div>
            <DialogFooter>
              <Button onClick={openCashierSession}>Open Session</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Receipt dialog */}
      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Sale Complete</DialogTitle>
          </DialogHeader>
          {lastSale && (
            <div className="space-y-2 text-sm">
              <div className="text-center font-mono font-semibold">
                {lastSale.invoiceNumber}
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer</span>
                <span>{lastSale.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment</span>
                <span className="capitalize">
                  {PAYMENT_LABELS[lastSale.paymentMethod]}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold text-base">
                <span>Total</span>
                <span>{formatCurrency(lastSale.totalAmount)}</span>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4 mr-2" /> Print
                </Button>
                <Button onClick={() => setShowReceipt(false)}>Done</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}