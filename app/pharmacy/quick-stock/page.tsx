// app/pharmacy/quick-stock/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { DOSAGE_FORMS, MEDICINE_UNITS } from "@/lib/data/pharmacy-reference";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Trash2,
  Save,
  Barcode,
  Upload,
  Download,
  AlertTriangle,
  CheckCircle2,
  Package,
  Loader2,
} from "lucide-react";

interface Supplier {
  _id: string;
  name: string;
  phone?: string;
}

interface MedicineResult {
  _id: string;
  medicineId: string;
  name: string;
  genericName?: string;
  form: string;
  dosage: string;
  unit: string;
  barcode?: string;
  purchasePrice: number;
  sellingPrice: number;
  totalStock?: number;
}

interface LineItem {
  key: string;
  medicineId: string;
  name: string;
  genericName?: string;
  unit: string;
  barcode?: string;
  quantity: number;
  batchNumber: string;
  expiryDate: string;
  unitCost: number;
  sellingPrice: number;
  currentStock?: number;
  duplicate?: boolean;
}

let lineKeyCounter = 0;
const nextKey = () => `line-${++lineKeyCounter}`;

const emptyLine = (): LineItem => ({
  key: nextKey(),
  medicineId: "",
  name: "",
  unit: "",
  quantity: 1,
  batchNumber: "",
  expiryDate: "",
  unitCost: 0,
  sellingPrice: 0,
});

export default function QuickStockPage() {
  const searchParams = useSearchParams();
  const { accessToken, user } = useAuthStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState<string>(searchParams.get("supplier") || "");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [purchaseDate, setPurchaseDate] = useState<string>(
    new Date().toISOString().split("T")[0],
  );
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [paymentType, setPaymentType] = useState<"cash" | "card" | "credit" | "bank_transfer">("cash");
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<MedicineResult[]>([]);
  const [saving, setSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Inline supplier dialog
  const [showSupplierDialog, setShowSupplierDialog] = useState(false);
  const [newSupplier, setNewSupplier] = useState({
    name: "", company: "", phone: "", whatsapp: "", address: "", contactPerson: "", email: "", description: "",
  });
  const [savingSupplier, setSavingSupplier] = useState(false);
  // Inline medicine dialog
  const [showMedicineDialog, setShowMedicineDialog] = useState(false);
  const [newMedicine, setNewMedicine] = useState({
    name: "", genericName: "", form: "Tablet", dosage: "", strength: "", unit: "tablet",
    description: "", minimumStock: 10, purchasePrice: 0, sellingPrice: 0,
  });
  const [savingMedicine, setSavingMedicine] = useState(false);
  const searchTimeoutRef = useRef<any>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLInputElement>(null);
  const lastSupplierRef = useRef<string>("");

  // Keyboard shortcuts: F2 search, F4 add row, F6 save, Esc close dialogs
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      // Allow F-keys even while typing in inputs (they are not text)
      if (e.key === "F2") {
        e.preventDefault();
        searchBoxRef.current?.focus();
      } else if (e.key === "F4") {
        e.preventDefault();
        addBlankLine();
      } else if (e.key === "F6") {
        e.preventDefault();
        void handleSave();
      } else if (e.key === "Escape") {
        // Close any open dialog by blurring active element; dialogs handle their own close
        if (target && target.blur) target.blur();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  // Stable per-form-session key so retries/double-clicks don't create duplicate stock.
  const idempotencyKeyRef = useRef<string>(
    `qs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (accessToken) h.Authorization = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  // Load suppliers + remember last supplier (query param takes precedence)
  useEffect(() => {
    if (!accessToken) return;
    fetch("/api/pharmacy/suppliers?limit=100", { headers: authHeaders })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setSuppliers(d.data || []);
      });
    const fromQuery = searchParams.get("supplier");
    if (fromQuery) {
      setSupplier(fromQuery);
      lastSupplierRef.current = fromQuery;
      return;
    }
    const last = localStorage.getItem("qs:lastSupplier");
    if (last) {
      setSupplier(last);
      lastSupplierRef.current = last;
    }
  }, [accessToken, authHeaders, searchParams]);

  // Debounced medicine search
  const runSearch = useCallback(
    async (term: string) => {
      if (!term.trim() || term.length < 2) {
        setResults([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/pharmacy/medicines/search?q=${encodeURIComponent(
            term,
          )}&limit=15&includeStock=true`,
          { headers: authHeaders },
        );
        const data = await res.json();
        if (data.success) setResults(data.data || []);
      } catch (e) {
        console.error(e);
      }
    },
    [authHeaders],
  );

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => runSearch(value), 250);
  };

  const fetchSuggestions = async (medicineId: string) => {
    try {
      const res = await fetch(
        `/api/pharmacy/quick-stock/suggest?medicine=${medicineId}`,
        { headers: authHeaders },
      );
      const data = await res.json();
      if (data.success) return data.data;
    } catch (e) {
      console.error(e);
    }
    return null;
  };

  // Add a scanned/searched medicine as a new line with smart defaults
  const addMedicineLine = async (med: MedicineResult) => {
    // Barcode exact match fast path
    const existingIdx = lines.findIndex(
      (l) => l.medicineId === med._id && l.batchNumber,
    );
    const suggest = await fetchSuggestions(med._id);

    const newLine: LineItem = {
      key: nextKey(),
      medicineId: med._id,
      name: med.name,
      genericName: med.genericName,
      unit: med.unit,
      barcode: med.barcode,
      quantity: 1,
      batchNumber: "",
      expiryDate: "",
      unitCost: suggest?.suggestedPurchasePrice ?? med.purchasePrice ?? 0,
      sellingPrice: suggest?.suggestedSellingPrice ?? med.sellingPrice ?? 0,
      currentStock: med.totalStock ?? 0,
    };

    if (existingIdx >= 0) {
      // same medicine already on a filled line: bump qty of that line
      setLines((prev) =>
        prev.map((l, i) =>
          i === existingIdx ? { ...l, quantity: l.quantity + 1 } : l,
        ),
      );
    } else {
      setLines((prev) => {
        const cleaned = prev.filter((l) => l.medicineId || l.name);
        if (cleaned.length === 0) return [newLine];
        // fill first empty line if present
        const emptyIdx = cleaned.findIndex((l) => !l.medicineId);
        if (emptyIdx >= 0) {
          return cleaned.map((l, i) => (i === emptyIdx ? newLine : l));
        }
        return [...cleaned, newLine];
      });
    }
    setSearchTerm("");
    setResults([]);
    toast.success(`Added ${med.name}`);
    // focus barcode again
    setTimeout(() => barcodeRef.current?.focus(), 50);
  };

  // Handle barcode scan (Enter on barcode field)
  const handleBarcodeScan = async () => {
    const code = barcodeRef.current?.value?.trim();
    if (!code) return;
    if (barcodeRef.current) barcodeRef.current.value = "";
    // Try exact barcode match first
    try {
      const res = await fetch(
        `/api/pharmacy/medicines/search?q=${encodeURIComponent(code)}&limit=5`,
        { headers: authHeaders },
      );
      const data = await res.json();
      if (data.success && data.data?.length) {
        const exact = data.data.find((m: MedicineResult) => m.barcode === code);
        await addMedicineLine(exact || data.data[0]);
        return;
      }
      toast.error(`No medicine found for barcode: ${code}`);
    } catch (e) {
      toast.error("Barcode lookup failed");
    }
  };

  const updateLine = (key: string, patch: Partial<LineItem>) => {
    setLines((prev) => {
      const updated = prev.map((l) => (l.key === key ? { ...l, ...patch } : l));
      // duplicate batch detection within the same entry
      const seen = new Map<string, number>();
      return updated.map((l) => {
        if (l.medicineId && l.batchNumber) {
          const sig = `${l.medicineId}::${l.batchNumber}`;
          const count = (seen.get(sig) || 0) + 1;
          seen.set(sig, count);
          return { ...l, duplicate: count > 1 };
        }
        return { ...l, duplicate: false };
      });
    });
  };

  const removeLine = (key: string) => {
    setLines((prev) => {
      const next = prev.filter((l) => l.key !== key);
      return next.length ? next : [emptyLine()];
    });
  };

  const addBlankLine = () => setLines((prev) => [...prev, emptyLine()]);

  // Inline supplier creation
  const handleCreateSupplier = async () => {
    if (!newSupplier.name.trim() || !newSupplier.phone.trim()) {
      toast.error("Supplier name and phone are required");
      return;
    }
    setSavingSupplier(true);
    try {
      const res = await fetch("/api/pharmacy/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          name: newSupplier.name,
          contactPerson: newSupplier.contactPerson || undefined,
          phone: newSupplier.phone,
          email: newSupplier.email || undefined,
          address: newSupplier.address || undefined,
          notes: newSupplier.description || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to create supplier");
      toast.success(`Supplier "${data.data.name}" created`);
      setSuppliers((prev) => [...prev, data.data]);
      setSupplier(data.data._id);
      setShowSupplierDialog(false);
      setNewSupplier({ name: "", company: "", phone: "", whatsapp: "", address: "", contactPerson: "", email: "", description: "" });
    } catch (e: any) {
      toast.error(e.message || "Failed to create supplier");
    } finally {
      setSavingSupplier(false);
    }
  };

  // Inline medicine creation
  const handleCreateMedicine = async () => {
    if (!newMedicine.name.trim()) {
      toast.error("Medicine name is required");
      return;
    }
    if (newMedicine.purchasePrice < 0 || newMedicine.sellingPrice < 0) {
      toast.error("Prices must be non-negative");
      return;
    }
    setSavingMedicine(true);
    try {
      const res = await fetch("/api/pharmacy/medicines", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          name: newMedicine.name,
          genericName: newMedicine.genericName || undefined,
          form: newMedicine.form,
          dosage: newMedicine.dosage || undefined,
          strength: newMedicine.strength || undefined,
          unit: newMedicine.unit || undefined,
          description: newMedicine.description || undefined,
          minimumStock: newMedicine.minimumStock,
          purchasePrice: newMedicine.purchasePrice,
          sellingPrice: newMedicine.sellingPrice,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to create medicine");
      const med = data.data;
      toast.success(`Medicine "${med.name}" created`);
      // Add as a filled line
      const newLine: LineItem = {
        key: nextKey(),
        medicineId: med._id,
        name: med.name,
        genericName: med.genericName,
        unit: med.unit,
        quantity: 1,
        batchNumber: "",
        expiryDate: "",
        unitCost: med.purchasePrice || 0,
        sellingPrice: med.sellingPrice || 0,
        currentStock: 0,
      };
      setLines((prev) => {
        const cleaned = prev.filter((l) => l.medicineId || l.name);
        return [...cleaned, newLine];
      });
      setShowMedicineDialog(false);
      setNewMedicine({ name: "", genericName: "", form: "Tablet", dosage: "", strength: "", unit: "tablet", description: "", minimumStock: 10, purchasePrice: 0, sellingPrice: 0 });
      // Return focus to the medicine search for the next entry
      setTimeout(() => searchBoxRef.current?.focus(), 50);
      toast.success("Medicine added to stock entry — enter batch and quantity");
    } catch (e: any) {
      toast.error(e.message || "Failed to create medicine");
    } finally {
      setSavingMedicine(false);
    }
  };

  // Totals
  const { subtotal, total } = useMemo(() => {
    const sub = lines.reduce(
      (sum, l) => sum + (l.quantity || 0) * (l.unitCost || 0),
      0,
    );
    return {
      subtotal: sub,
      total: Math.max(0, sub - (discountAmount || 0)),
    };
  }, [lines, discountAmount]);

  const validLines = lines.filter(
    (l) => l.medicineId && l.quantity > 0 && l.unitCost >= 0,
  );

  const resetEntry = (keepSupplier = true) => {
    setLines([emptyLine()]);
    setInvoiceNumber("");
    setDiscountAmount(0);
    setPaidAmount(0);
    setNotes("");
    if (!keepSupplier) setSupplier("");
    setSearchTerm("");
    setResults([]);
    // New key for the next entry so retries of THIS save stay idempotent,
    // but a new entry gets a fresh key.
    idempotencyKeyRef.current = `qs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    setTimeout(() => barcodeRef.current?.focus(), 50);
  };

  const handleSave = async () => {
    if (!supplier) {
      toast.error("Select a supplier");
      return;
    }
    if (!invoiceNumber.trim()) {
      toast.error("Enter invoice number");
      return;
    }
    if (validLines.length === 0) {
      toast.error("Add at least one medicine line");
      return;
    }
    for (const l of validLines) {
      if (!l.batchNumber.trim()) {
        toast.error(`Batch number required for ${l.name}`);
        return;
      }
      if (!l.expiryDate) {
        toast.error(`Expiry date required for ${l.name}`);
        return;
      }
    }
    // Show confirmation summary before saving
    setShowConfirm(true);
  };

  const confirmSave = async () => {
    setShowConfirm(false);
    setSaving(true);
    try {
      const payload = {
        supplier,
        invoiceNumber: invoiceNumber.trim(),
        purchaseDate,
        discountAmount,
        paymentType,
        paidAmount,
        notes,
        idempotencyKey: idempotencyKeyRef.current,
        items: validLines.map((l) => ({
          medicine: l.medicineId,
          quantity: l.quantity,
          batchNumber: l.batchNumber.trim(),
          expiryDate: l.expiryDate,
          unitCost: l.unitCost,
          sellingPrice: l.sellingPrice,
        })),
      };
      const res = await fetch("/api/pharmacy/quick-stock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save stock");
      }
      localStorage.setItem("qs:lastSupplier", supplier);
      const d = data.data;
      const totalDisplay = `AFN ${d.total.toLocaleString()}`;
      toast.success(
        `Stock saved. ${validLines.length} line(s), total ${totalDisplay}.`,
      );
      if (d.duplicateBatches?.length) {
        toast.warning(
          `Merged into existing batches: ${d.duplicateBatches.join(", ")}`,
        );
      }
      if (d.expiredWarnings?.length) {
        toast.error(`Expired: ${d.expiredWarnings.join("; ")}`);
      }
      if (d.balance > 0) {
        toast.warning(`Outstanding supplier balance: ${d.balance.toFixed(2)} AFN`);
      }
      resetEntry(true);
    } catch (e: any) {
      toast.error(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndAddAnother = async () => {
    await handleSave();
  };

  // CSV import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const parseCSV = (text: string): string[][] => {
    const rows: string[][] = [];
    let cur: string[] = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ",") {
        cur.push(field);
        field = "";
      } else if (c === "\n") {
        cur.push(field);
        rows.push(cur);
        cur = [];
        field = "";
      } else if (c !== "\r") field += c;
    }
    if (field || cur.length) {
      cur.push(field);
      rows.push(cur);
    }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
  };

  const handleCSVImport = async (file: File) => {
    const text = await file.text();
    const rows = parseCSV(text);
    if (rows.length < 2) {
      toast.error("CSV appears empty");
      return;
    }
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const col = (name: string) => headers.indexOf(name);
    const qCol = col("quantity");
    const bCol = col("batch");
    const eCol = col("expiry");
    const ucCol = col("unitcost");
    const spCol = col("sellingprice");
    const mCol = col("medicinecode") >= 0 ? col("medicinecode") : col("barcode");

    if (mCol < 0 || qCol < 0) {
      toast.error(
        "CSV must include 'medicinecode' (or 'barcode') and 'quantity' columns",
      );
      return;
    }

    const imported: LineItem[] = [];
    const errors: string[] = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const code = r[mCol]?.trim();
      if (!code) continue;
      try {
        const res = await fetch(
          `/api/pharmacy/medicines/search?q=${encodeURIComponent(code)}&limit=5`,
          { headers: authHeaders },
        );
        const data = await res.json();
        const match =
          data.data?.find((m: MedicineResult) => m.barcode === code) ||
          data.data?.find((m: MedicineResult) => m.medicineId === code) ||
          data.data?.[0];
        if (!match) {
          errors.push(`Row ${i + 1}: medicine "${code}" not found`);
          continue;
        }
        const suggest = await fetchSuggestions(match._id);
        imported.push({
          key: nextKey(),
          medicineId: match._id,
          name: match.name,
          genericName: match.genericName,
          unit: match.unit,
          barcode: match.barcode,
          quantity: qCol >= 0 ? parseInt(r[qCol]) || 1 : 1,
          batchNumber: bCol >= 0 ? r[bCol]?.trim() || "" : "",
          expiryDate: eCol >= 0 ? r[eCol]?.trim() || "" : "",
          unitCost:
            ucCol >= 0 && r[ucCol]
              ? parseFloat(r[ucCol])
              : suggest?.suggestedPurchasePrice ?? match.purchasePrice ?? 0,
          sellingPrice:
            spCol >= 0 && r[spCol]
              ? parseFloat(r[spCol])
              : suggest?.suggestedSellingPrice ?? match.sellingPrice ?? 0,
        });
      } catch {
        errors.push(`Row ${i + 1}: lookup failed`);
      }
    }

    if (imported.length) {
      setLines((prev) => {
        const cleaned = prev.filter((l) => l.medicineId || l.name);
        return [...(cleaned.length ? cleaned : []), ...imported];
      });
    }
    if (errors.length) toast.error(`Import issues: ${errors.slice(0, 3).join("; ")}`);
    if (imported.length)
      toast.success(`Imported ${imported.length} line(s) from CSV`);
  };

  const downloadTemplate = () => {
    const csv =
      "medicinecode,quantity,batch,expiry,unitcost,sellingprice\n" +
      "MED001,100,B2026-01,2027-12-31,25.5,35\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quick-stock-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Quick Stock Entry.
      </div>
    );
  }

  const formatCurrency = (n: number) =>
    `AFN ${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" /> Quick Stock Entry
          </h1>
          <p className="text-muted-foreground text-sm">
            Register medicines into stock in seconds.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCSVImport(f);
              e.target.value = "";
            }}
          />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> Import CSV
          </Button>
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-2" /> Template
          </Button>
        </div>
      </div>

      {/* Purchase header */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Purchase Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <div className="flex items-center justify-between">
                <Label>Supplier *</Label>
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() => setShowSupplierDialog(true)}
                >
                  + Add New
                </button>
              </div>
              <Select value={supplier} onValueChange={setSupplier}>
                <SelectTrigger>
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s._id} value={s._id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Invoice Number *</Label>
              <Input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. INV-2026-001"
              />
            </div>
            <div>
              <Label>Purchase Date</Label>
              <Input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Discount (AFN)</Label>
              <Input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) =>
                  setDiscountAmount(parseFloat(e.target.value) || 0)
                }
              />
            </div>
            <div>
              <Label>Payment Type</Label>
              <Select value={paymentType} onValueChange={(v) => setPaymentType(v as typeof paymentType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Paid Amount (AFN)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search + barcode */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                ref={searchBoxRef}
                className="pl-9"
                placeholder="Search by name, generic, medicine code or barcode…"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length > 0) {
                    e.preventDefault();
                    addMedicineLine(results[0]);
                  }
                }}
              />
            </div>
            <div className="relative md:w-72">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                ref={barcodeRef}
                className="pl-9"
                placeholder="Scan barcode then Enter"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleBarcodeScan();
                  }
                }}
              />
            </div>
            <Button onClick={addBlankLine} variant="outline">
              <Plus className="h-4 w-4 mr-2" /> Add Line
            </Button>
            <Button onClick={() => setShowMedicineDialog(true)} variant="outline">
              <Plus className="h-4 w-4 mr-2" /> New Medicine
            </Button>
          </div>

          {results.length > 0 && (
            <div className="mt-3 border rounded-md max-h-64 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Form / Dosage</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead className="text-right">Purchase</TableHead>
                    <TableHead className="text-right">Sell</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((m) => (
                    <TableRow
                      key={m._id}
                      className="cursor-pointer"
                      onClick={() => addMedicineLine(m)}
                    >
                      <TableCell>
                        <div className="font-medium">{m.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {m.genericName}
                        </div>
                      </TableCell>
                      <TableCell>
                        {m.form} · {m.dosage}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {m.medicineId}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(m.purchasePrice)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(m.sellingPrice)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={m.totalStock ? "default" : "secondary"}>
                          {m.totalStock ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="ghost">
                          <Plus className="h-4 w-4" />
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

      {/* Editable grid */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead className="min-w-[200px]">Medicine</TableHead>
                  <TableHead className="w-24">Qty</TableHead>
                  <TableHead className="w-40">Batch / Lot</TableHead>
                  <TableHead className="w-40">Expiry</TableHead>
                  <TableHead className="w-32">Purchase Price</TableHead>
                  <TableHead className="w-32">Selling Price</TableHead>
                  <TableHead className="w-32 text-right">Subtotal</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((l, idx) => {
                  const lineSub = (l.quantity || 0) * (l.unitCost || 0);
                  const expired =
                    l.expiryDate &&
                    new Date(l.expiryDate).getTime() < Date.now();
                  return (
                    <TableRow key={l.key} className={l.duplicate ? "bg-amber-50" : ""}>
                      <TableCell className="text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        {l.medicineId ? (
                          <div>
                            <div className="font-medium">{l.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {l.genericName}
                              {typeof l.currentStock === "number" && (
                                <span className="ms-1">
                                  · {l.currentStock} in stock
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            Search or scan above
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          className="w-20"
                          value={l.quantity}
                          onChange={(e) =>
                            updateLine(l.key, {
                              quantity: parseInt(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="w-36"
                          placeholder="Batch/Lot"
                          value={l.batchNumber}
                          onChange={(e) =>
                            updateLine(l.key, { batchNumber: e.target.value })
                          }
                        />
                        {l.duplicate && (
                          <span className="text-xs text-amber-600 flex items-center gap-1 mt-1">
                            <AlertTriangle className="h-3 w-3" /> Duplicate batch
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          className={`w-40 ${expired ? "border-red-500" : ""}`}
                          value={l.expiryDate}
                          onChange={(e) =>
                            updateLine(l.key, { expiryDate: e.target.value })
                          }
                        />
                        {expired && (
                          <span className="text-xs text-red-600">Expired</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min={0}
                          className="w-28"
                          value={l.unitCost}
                          onChange={(e) =>
                            updateLine(l.key, {
                              unitCost: parseFloat(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min={0}
                          className="w-28"
                          value={l.sellingPrice}
                          onChange={(e) =>
                            updateLine(l.key, {
                              sellingPrice: parseFloat(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(lineSub)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLine(l.key)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="p-3 border-t">
            <Button variant="outline" size="sm" onClick={addBlankLine}>
              <Plus className="h-4 w-4 mr-2" /> Add another line
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Totals + actions */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex-1">
              <Label>Notes (optional)</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional notes for this purchase"
              />
            </div>
            <div className="w-full md:w-72 space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span>-{formatCurrency(discountAmount)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-1">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
              {paidAmount > 0 && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid</span>
                    <span>{formatCurrency(paidAmount)}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span className="text-muted-foreground">Balance</span>
                    <span>{formatCurrency(Math.max(0, total - paidAmount))}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Stock Entry
            </Button>
            <Button
              variant="outline"
              onClick={handleSaveAndAddAnother}
              disabled={saving}
            >
              <Plus className="h-4 w-4 mr-2" /> Save &amp; Add Another
            </Button>
            <Button
              variant="ghost"
              onClick={() => resetEntry(false)}
              disabled={saving}
            >
              Clear
            </Button>
          </div>
          {validLines.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-green-600" />
              {validLines.length} valid line(s) ready to save
            </p>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Stock Entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Supplier</span>
              <span className="font-medium">{suppliers.find((s) => s._id === supplier)?.name || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Invoice</span>
              <span className="font-medium">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lines</span>
              <span className="font-medium">{validLines.length} product(s)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Quantity</span>
              <span className="font-medium">{validLines.reduce((s, l) => s + l.quantity, 0)} units</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="font-medium">-{formatCurrency(discountAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold border-t pt-1">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Paid ({paymentType})</span>
              <span className="font-medium">{formatCurrency(paidAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Balance</span>
              <span className="font-medium">{formatCurrency(total - paidAmount)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button onClick={confirmSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Confirm & Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Supplier Dialog */}
      <Dialog open={showSupplierDialog} onOpenChange={setShowSupplierDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Supplier</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Supplier Name *</Label>
              <Input value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} placeholder="e.g. Kabul Pharma" />
            </div>
            <div>
              <Label>Phone *</Label>
              <Input value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} placeholder="+93..." />
            </div>
            <div>
              <Label>Contact Person</Label>
              <Input value={newSupplier.contactPerson} onChange={(e) => setNewSupplier({ ...newSupplier, contactPerson: e.target.value })} />
            </div>
            <div>
              <Label>Email (optional)</Label>
              <Input type="email" value={newSupplier.email} onChange={(e) => setNewSupplier({ ...newSupplier, email: e.target.value })} />
            </div>
            <div>
              <Label>Address</Label>
              <Input value={newSupplier.address} onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })} />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Input value={newSupplier.description} onChange={(e) => setNewSupplier({ ...newSupplier, description: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSupplierDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateSupplier} disabled={savingSupplier}>
              {savingSupplier && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Supplier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Medicine Dialog */}
      <Dialog open={showMedicineDialog} onOpenChange={setShowMedicineDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Medicine</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Name *</Label>
                <Input autoFocus value={newMedicine.name} onChange={(e) => setNewMedicine({ ...newMedicine, name: e.target.value })} placeholder="e.g. Amoxicillin" />
              </div>
              <div>
                <Label>Generic Name</Label>
<Input value={newMedicine.genericName} onChange={(e) => setNewMedicine({ ...newMedicine, genericName: e.target.value })} />
              </div>
              <div>
                <Label>Form</Label>
                <Select value={newMedicine.form} onValueChange={(v) => setNewMedicine({ ...newMedicine, form: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DOSAGE_FORMS.map((f) => (
                      <SelectItem key={f.code} value={f.nameEn}>{f.nameEn}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Dosage</Label>
                <Input value={newMedicine.dosage} onChange={(e) => setNewMedicine({ ...newMedicine, dosage: e.target.value })} placeholder="e.g. 500mg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Strength</Label>
                <Input value={newMedicine.strength} onChange={(e) => setNewMedicine({ ...newMedicine, strength: e.target.value })} />
              </div>
              <div>
                <Label>Unit</Label>
                <Select
                  value={MEDICINE_UNITS.find((u) => u.nameEn.toLowerCase() === newMedicine.unit.toLowerCase())?.code || ""}
                  onValueChange={(code) => {
                    const unit = MEDICINE_UNITS.find((u) => u.code === code);
                    setNewMedicine({ ...newMedicine, unit: unit ? unit.nameEn.toLowerCase() : newMedicine.unit });
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                  <SelectContent>
                    {MEDICINE_UNITS.map((u) => (
                      <SelectItem key={u.code} value={u.code}>{u.nameEn}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Min Stock</Label>
                <Input type="number" min={0} value={newMedicine.minimumStock} onChange={(e) => setNewMedicine({ ...newMedicine, minimumStock: parseInt(e.target.value) || 0 })} />
              </div>
              <div>
                <Label>Purchase Price</Label>
                <Input type="number" step="0.01" min={0} value={newMedicine.purchasePrice} onChange={(e) => setNewMedicine({ ...newMedicine, purchasePrice: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Selling Price</Label>
                <Input type="number" step="0.01" min={0} value={newMedicine.sellingPrice} onChange={(e) => setNewMedicine({ ...newMedicine, sellingPrice: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Input value={newMedicine.description} onChange={(e) => setNewMedicine({ ...newMedicine, description: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMedicineDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateMedicine} disabled={savingMedicine}>
              {savingMedicine && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save & Add to Entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}