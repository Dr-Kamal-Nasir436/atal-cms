// app/laboratory/inventory/test-consumables/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Save, Plus, Trash2, Loader2, ClipboardList } from "lucide-react";

interface ProductOption {
  _id: string;
  name: string;
  productCode: string;
  unit: string;
}

interface ConsumableItem {
  product: string;
  quantity: number;
  name?: string;
}

interface Config {
  _id: string;
  testName: string;
  active: boolean;
  items: ConsumableItem[];
}

export default function TestConsumablesPage() {
  const { accessToken, user } = useAuthStore();
  const [configs, setConfigs] = useState<Config[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Config | null>(null);
  const [testName, setTestName] = useState("");
  const [items, setItems] = useState<ConsumableItem[]>([
    { product: "", quantity: 1 },
  ]);
  const [saving, setSaving] = useState(false);

  const headers = { Authorization: `Bearer ${accessToken}` };

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [cRes, pRes] = await Promise.all([
        fetch("/api/laboratory/inventory/test-consumables", { headers }),
        fetch("/api/laboratory/inventory/products?limit=200", { headers }),
      ]);
      const c = await cRes.json();
      const p = await pRes.json();
      if (c.success) setConfigs(c.data || []);
      if (p.success) setProducts(p.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (cfg?: Config) => {
    setEditing(cfg || null);
    setTestName(cfg?.testName || "");
    setItems(
      cfg?.items?.length
        ? cfg.items.map((i) => ({ ...i }))
        : [{ product: "", quantity: 1 }],
    );
  };

  const save = async () => {
    if (!testName.trim()) return toast.error("Test name required");
    if (items.some((i) => !i.product)) return toast.error("Select all products");
    setSaving(true);
    try {
      const res = await fetch("/api/laboratory/inventory/test-consumables", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          testName: testName.trim(),
          active: editing?.active ?? true,
          items: items.map((i) => ({ product: i.product, quantity: i.quantity })),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Saved test materials");
      startEdit();
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  if (user && !["admin", "lab_technician"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardList className="h-6 w-6" /> Test-to-Material Configuration
        </h1>
        <Button onClick={() => startEdit()}>
          <Plus className="h-4 w-4 mr-2" /> New
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editing ? "Edit" : "Configure"} Test Materials
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Test Name *</Label>
              <Input
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="e.g. CBC (Complete Blood Count)"
              />
            </div>
            <div className="space-y-2">
              <Label>Required Materials</Label>
              {items.map((it, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <div className="flex-1">
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                      value={it.product}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, product: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      <option value="">Select product…</option>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.productCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    type="number"
                    min={0.01}
                    step="0.01"
                    className="w-24"
                    value={it.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, quantity: parseFloat(e.target.value) || 1 }
                            : x,
                        ),
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setItems((prev) => {
                        const n = prev.filter((_, i) => i !== idx);
                        return n.length ? n : [{ product: "", quantity: 1 }];
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setItems((p) => [...p, { product: "", quantity: 1 }])
                }
              >
                <Plus className="h-4 w-4 mr-1" /> Add material
              </Button>
            </div>
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                <Save className="h-4 w-4 mr-2" /> Save
              </Button>
              <Button variant="outline" onClick={() => startEdit()}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configured Tests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : configs.length === 0 ? (
              <p className="text-muted-foreground text-sm">No configurations</p>
            ) : (
              configs.map((c) => (
                <div
                  key={c._id}
                  className="border rounded-md p-3 flex items-center justify-between"
                >
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {c.testName}
                      {!c.active && (
                        <Badge variant="secondary">inactive</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.items?.length || 0} material(s)
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => startEdit(c)}>
                    Edit
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}