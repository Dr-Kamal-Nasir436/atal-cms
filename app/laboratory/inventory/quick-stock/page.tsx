// app/laboratory/inventory/quick-stock/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Loader2,
  Package,
} from "lucide-react";

interface Supplier {
  _id: string;
  name: string;
}

interface ProductResult {
  _id: string;
  productCode: string;
  name: string;
  genericName?: string;
  category: string;
  unit: string;
  purchasePrice: number;
  unitCost: number;
  sellingPrice?: number;
  barcode?: string;
  totalStock?: number;
}

interface Line {
  key: string;
  productId: string;
  name: string;
  unit: string;
  quantity: number;
  batchNumber: string;
  expiryDate: string;
  unitCost: number;
  duplicate?: boolean;
}

let counter = 0;
const nk = () => `l-${++counter}`;
const blank = (): Line => ({
  key: nk(),
  productId: "",
  name: "",
  unit: "",
  quantity: 1,
  batchNumber: "",
  expiryDate: "",
  unitCost: 0,
});

export default function LabQuickStockPage() {
  const { accessToken, user } = useAuthStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [discountAmount, setDiscountAmount] = useState(0);
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<ProductResult[]>([]);
  const [saving, setSaving] = useState(false);
  const searchTimer = useRef<any>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);

  const headers = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (accessToken) h.Authorization = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    fetch("/api/laboratory/inventory/suppliers", { headers })
      .then((r) => r.json())
      .then((d) => d.success && setSuppliers(d.data || []));
    const last = localStorage.getItem("labqs:supplier");
    if (last) setSupplier(last);
  }, [accessToken, headers]);

  const runSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) return setResults([]);
      const res = await fetch(
        `/api/laboratory/inventory/search?q=${encodeURIComponent(q)}&limit=15`,
        { headers },
      );
      const d = await res.json();
      if (d.success) setResults(d.data || []);
    },
    [headers],
  );

  const onSearch = (v: string) => {
    setSearch(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => runSearch(v), 250);
  };

  const addProduct = (p: ProductResult) => {
    setLines((prev) => {
      const cleaned = prev.filter((l) => l.productId || l.name);
      const line: Line = {
        key: nk(),
        productId: p._id,
        name: p.name,
        unit: p.unit,
        quantity: 1,
        batchNumber: "",
        expiryDate: "",
        unitCost: p.unitCost ?? p.purchasePrice ?? 0,
      };
      const emptyIdx = cleaned.findIndex((l) => !l.productId);
      if (emptyIdx >= 0) return cleaned.map((l, i) => (i === emptyIdx ? line : l));
      return [...cleaned, line];
    });
    setSearch("");
    setResults([]);
    toast.success(`Added ${p.name}`);
    setTimeout(() => barcodeRef.current?.focus(), 40);
  };

  const handleBarcode = async () => {
    const code = barcodeRef.current?.value?.trim();
    if (!code) return;
    if (barcodeRef.current) barcodeRef.current.value = "";
    const res = await fetch(
      `/api/laboratory/inventory/search?q=${encodeURIComponent(code)}&limit=5`,
      { headers },
    );
    const d = await res.json();
    if (d.success && d.data?.length) {
      const exact = d.data.find(
        (p: ProductResult) => p.barcode === code || p.productCode === code,
      );
      addProduct(exact || d.data[0]);
    } else toast.error(`No product for: ${code}`);
  };

  const update = (key: string, patch: Partial<Line>) => {
    setLines((prev) => {
      const next = prev.map((l) => (l.key === key ? { ...l, ...patch } : l));
      const seen = new Map<string, number>();
      return next.map((l) => {
        if (l.productId && l.batchNumber) {
          const sig = `${l.productId}::${l.batchNumber}`;
          const c = (seen.get(sig) || 0) + 1;
          seen.set(sig, c);
          return { ...l, duplicate: c > 1 };
        }
        return { ...l, duplicate: false };
      });
    });
  };

  const { subtotal, total } = useMemo(() => {
    const sub = lines.reduce(
      (s, l) => s + (l.quantity || 0) * (l.unitCost || 0),
      0,
    );
    return { subtotal: sub, total: Math.max(0, sub - discountAmount) };
  }, [lines, discountAmount]);

  const valid = lines.filter((l) => l.productId && l.quantity > 0);

  const reset = (keepSupplier = true) => {
    setLines([blank()]);
    setInvoiceNumber("");
    setDiscountAmount(0);
    if (!keepSupplier) setSupplier("");
    setSearch("");
    setResults([]);
    setTimeout(() => barcodeRef.current?.focus(), 40);
  };

  const handleSave = async () => {
    if (!supplier) return toast.error("Select a supplier");
    if (!invoiceNumber.trim()) return toast.error("Enter invoice number");
    if (!valid.length) return toast.error("Add at least one product");
    for (const l of valid) {
      if (!l.batchNumber.trim()) return toast.error(`Batch required: ${l.name}`);
      if (!l.expiryDate) return toast.error(`Expiry required: ${l.name}`);
    }
    setSaving(true);
    try {
      const res = await fetch("/api/laboratory/inventory/quick-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          supplier,
          invoiceNumber: invoiceNumber.trim(),
          purchaseDate,
          discountAmount,
          idempotencyKey: `${invoiceNumber.trim()}-${Date.now()}`,
          items: valid.map((l) => ({
            product: l.productId,
            quantity: l.quantity,
            batchNumber: l.batchNumber.trim(),
            expiryDate: l.expiryDate,
            unitCost: l.unitCost,
          })),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Save failed");
      localStorage.setItem("labqs:supplier", supplier);
      toast.success(
        `Stock saved. ${valid.length} line(s), total AFN ${d.data.total.toLocaleString()}.`,
      );
      if (d.data.duplicateBatches?.length)
        toast.warning(`Merged: ${d.data.duplicateBatches.join(", ")}`);
      if (d.data.expiredWarnings?.length)
        toast.error(`Expired: ${d.data.expiredWarnings.join("; ")}`);
      reset(true);
    } catch (e: any) {
      toast.error(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const downloadTemplate = () => {
    const csv = "productcode,quantity,batch,expiry,unitcost\nLBP001,50,B2026-01,2027-12-31,120\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "lab-stock-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const fileRef = useRef<HTMLInputElement>(null);
  const handleCSV = async (file: File) => {
    const text = await file.text();
    const rows = text
      .split(/\r?\n/)
      .filter((r) => r.trim())
      .map((r) => r.split(","));
    if (rows.length < 2) return toast.error("CSV empty");
    const h = rows[0].map((x) => x.trim().toLowerCase());
    const cCode = h.indexOf("productcode");
    const cQty = h.indexOf("quantity");
    const cBatch = h.indexOf("batch");
    const cExp = h.indexOf("expiry");
    const cCost = h.indexOf("unitcost");
    if (cCode < 0 || cQty < 0)
      return toast.error("CSV needs 'productcode' and 'quantity'");
    const imported: Line[] = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const code = r[cCode]?.trim();
      if (!code) continue;
      const res = await fetch(
        `/api/laboratory/inventory/search?q=${encodeURIComponent(code)}&limit=5`,
        { headers },
      );
      const d = await res.json();
      const m =
        d.data?.find((p: ProductResult) => p.productCode === code) ||
        d.data?.[0];
      if (!m) continue;
      imported.push({
        key: nk(),
        productId: m._id,
        name: m.name,
        unit: m.unit,
        quantity: cQty >= 0 ? parseInt(r[cQty]) || 1 : 1,
        batchNumber: cBatch >= 0 ? r[cBatch]?.trim() || "" : "",
        expiryDate: cExp >= 0 ? r[cExp]?.trim() || "" : "",
        unitCost:
          cCost >= 0 && r[cCost]
            ? parseFloat(r[cCost])
            : m.unitCost ?? m.purchasePrice ?? 0,
      });
    }
    if (imported.length) {
      setLines((prev) => {
        const cleaned = prev.filter((l) => l.productId || l.name);
        return [...cleaned, ...imported];
      });
      toast.success(`Imported ${imported.length} line(s)`);
    }
  };

  if (user && !["admin", "lab_technician"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  const fmt = (n: number) =>
    `AFN ${n.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Package className="h-6 w-6" /> Lab Quick Stock In
        </h1>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCSV(f);
              e.target.value = "";
            }}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> Import CSV
          </Button>
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-2" /> Template
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Purchase Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <Label>Supplier *</Label>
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
                placeholder="LAB-INV-001"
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
                onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search reagents, kits, consumables…"
                value={search}
                onChange={(e) => onSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) addProduct(results[0]);
                }}
              />
            </div>
            <div className="relative md:w-72">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                ref={barcodeRef}
                className="pl-9"
                placeholder="Scan barcode + Enter"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleBarcode();
                }}
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setLines((p) => [...p, blank()])}
            >
              <Plus className="h-4 w-4 mr-2" /> Add Line
            </Button>
          </div>

          {results.length > 0 && (
            <div className="mt-3 border rounded-md max-h-64 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((p) => (
                    <TableRow
                      key={p._id}
                      className="cursor-pointer"
                      onClick={() => addProduct(p)}
                    >
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.category}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {p.productCode}
                      </TableCell>
                      <TableCell className="text-right">
                        {fmt(p.unitCost)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={p.totalStock ? "default" : "secondary"}>
                          {p.totalStock ?? 0}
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

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead className="min-w-[220px]">Product</TableHead>
                  <TableHead className="w-24">Qty</TableHead>
                  <TableHead className="w-40">Batch/Lot</TableHead>
                  <TableHead className="w-40">Expiry</TableHead>
                  <TableHead className="w-32">Unit Cost</TableHead>
                  <TableHead className="w-32 text-right">Subtotal</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((l, i) => {
                  const expired =
                    l.expiryDate && new Date(l.expiryDate).getTime() < Date.now();
                  return (
                    <TableRow key={l.key} className={l.duplicate ? "bg-amber-50" : ""}>
                      <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                      <TableCell>
                        {l.productId ? (
                          <div>
                            <div className="font-medium">{l.name}</div>
                            <div className="text-xs text-muted-foreground">{l.unit}</div>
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
                            update(l.key, { quantity: parseInt(e.target.value) || 0 })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="w-36"
                          placeholder="Batch/Lot"
                          value={l.batchNumber}
                          onChange={(e) => update(l.key, { batchNumber: e.target.value })}
                        />
                        {l.duplicate && (
                          <span className="text-xs text-amber-600 flex items-center gap-1 mt-1">
                            <AlertTriangle className="h-3 w-3" /> Duplicate
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          className={`w-40 ${expired ? "border-red-500" : ""}`}
                          value={l.expiryDate}
                          onChange={(e) => update(l.key, { expiryDate: e.target.value })}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          className="w-28"
                          value={l.unitCost}
                          onChange={(e) =>
                            update(l.key, { unitCost: parseFloat(e.target.value) || 0 })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {fmt((l.quantity || 0) * (l.unitCost || 0))}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setLines((prev) => {
                              const next = prev.filter((x) => x.key !== l.key);
                              return next.length ? next : [blank()];
                            })
                          }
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLines((p) => [...p, blank()])}
            >
              <Plus className="h-4 w-4 mr-2" /> Add another line
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="w-full md:w-72 space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{fmt(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span>-{fmt(discountAmount)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t pt-1">
              <span>Total</span>
              <span>{fmt(total)}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Stock
            </Button>
            <Button variant="outline" onClick={() => reset(false)}>
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}