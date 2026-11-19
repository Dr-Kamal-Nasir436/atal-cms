// app/pharmacy/generics/page.tsx
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, Loader2, Pill, Pencil, Trash2, Package, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface GenericIngredient {
  name: string;
  strength?: string;
  role: "active" | "combination";
}

interface GenericMedicine {
  _id: string;
  genericId: string;
  name: string;
  nameDari?: string;
  namePashto?: string;
  alternativeNames?: string[];
  isActive: boolean;
  ingredients?: GenericIngredient[];
  linkedMedicinesCount?: number;
}

interface GenericForm {
  name: string;
  genericId: string;
  nameDari: string;
  namePashto: string;
  alternativeNames: string;
  ingredients: GenericIngredient[];
  isActive: boolean;
}

const emptyForm: GenericForm = {
  name: "",
  genericId: "",
  nameDari: "",
  namePashto: "",
  alternativeNames: "",
  ingredients: [],
  isActive: true,
};

export default function GenericsPage() {
  const { accessToken, user } = useAuthStore();
  const [generics, setGenerics] = useState<GenericMedicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<GenericForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [ingredientDialogOpen, setIngredientDialogOpen] = useState(false);
  const [editingIngredientIndex, setEditingIngredientIndex] = useState<number | null>(null);
  const [ingredientForm, setIngredientForm] = useState<GenericIngredient>({
    name: "",
    strength: "",
    role: "active",
  });

  const canManage = !!user && ["admin", "pharmacist", "pharmacy_head"].includes(user.role);

  const authHeaders = useMemo(
    () => ({ ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }),
    [accessToken]
  );

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadGenerics = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: "200" });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      const res = await fetch(`/api/pharmacy/generics?${params.toString()}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setGenerics(data.data || []);
      } else {
        toast.error(data.error || "Failed to load generics");
      }
    } catch {
      toast.error("Failed to load generics");
    } finally {
      setLoading(false);
    }
  }, [accessToken, authHeaders, debouncedSearch]);

  useEffect(() => {
    loadGenerics();
  }, [loadGenerics]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = async (g: GenericMedicine) => {
    setEditingId(g._id);
    // Fetch full details with ingredients
    try {
      const res = await fetch(`/api/pharmacy/generics/${g._id}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        const full = data.data;
        setForm({
          name: full.name,
          genericId: full.genericId,
          nameDari: full.nameDari || "",
          namePashto: full.namePashto || "",
          alternativeNames: (full.alternativeNames || []).join(", "),
          ingredients: full.ingredients || [],
          isActive: full.isActive,
        });
        setDialogOpen(true);
      }
    } catch {
      toast.error("Failed to load generic details");
    }
  };

  const handleIngredientAdd = () => {
    if (!ingredientForm.name.trim()) {
      toast.error("Ingredient name is required");
      return;
    }
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { ...ingredientForm }],
    }));
    setIngredientForm({ name: "", strength: "", role: "active" });
    setIngredientDialogOpen(false);
  };

  const handleIngredientEdit = (index: number) => {
    setEditingIngredientIndex(index);
    setIngredientForm(form.ingredients[index]);
    setIngredientDialogOpen(true);
  };

  const handleIngredientSave = () => {
    if (!ingredientForm.name.trim()) {
      toast.error("Ingredient name is required");
      return;
    }
    if (editingIngredientIndex !== null) {
      setForm((prev) => {
        const newIngredients = [...prev.ingredients];
        newIngredients[editingIngredientIndex] = { ...ingredientForm };
        return { ...prev, ingredients: newIngredients };
      });
    } else {
      setForm((prev) => ({
        ...prev,
        ingredients: [...prev.ingredients, { ...ingredientForm }],
      }));
    }
    setIngredientForm({ name: "", strength: "", role: "active" });
    setEditingIngredientIndex(null);
    setIngredientDialogOpen(false);
  };

  const handleIngredientDelete = (index: number) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Generic name is required");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        nameDari: form.nameDari.trim() || undefined,
        namePashto: form.namePashto.trim() || undefined,
        alternativeNames: form.alternativeNames
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        ingredients: form.ingredients.map((ing) => ({
          name: ing.name,
          strength: ing.strength,
          role: ing.role,
        })),
        isActive: form.isActive,
      };
      if (form.genericId.trim()) payload.genericId = form.genericId.trim();

      const url = editingId ? `/api/pharmacy/generics/${editingId}` : "/api/pharmacy/generics";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save generic");
      toast.success(editingId ? "Generic updated" : "Generic created");
      setDialogOpen(false);
      loadGenerics();
    } catch (e: any) {
      toast.error(e.message || "Failed to save generic");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this generic medicine?")) return;
    try {
      const res = await fetch(`/api/pharmacy/generics/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to delete");
      toast.success("Generic medicine deleted");
      loadGenerics();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete generic");
    }
  };

  if (user && !["admin", "pharmacist", "pharmacy_head", "doctor", "receptionist"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access the Generic Medicine Catalog.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Pill className="h-6 w-6" /> Generic Medicine Catalog
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Central INN-based catalog. Link commercial products to a generic medicine.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search generic name, synonym, or ingredient..."
              className="pl-8 w-[260px]"
            />
          </div>
          {canManage && (
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4 mr-2" /> Add Generic
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading && generics.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : generics.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-2">
              <Pill className="h-10 w-10" />
              <p>No generic medicines found.</p>
              {canManage && (
                <Button onClick={openAdd}>
                  <Plus className="h-4 w-4 mr-2" /> Create First Generic
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Generic Name (INN)</TableHead>
                    <TableHead>Generic ID</TableHead>
                    <TableHead>Alternative Names</TableHead>
                    <TableHead>Ingredients</TableHead>
                    <TableHead className="text-center">Products</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {generics.map((g) => (
                    <TableRow key={g._id}>
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {g.genericId || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                        {(g.alternativeNames || []).join(", ") || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[250px] truncate">
                        {(g.ingredients || []).map((i) => `${i.name}${i.strength ? ` (${i.strength})` : ""}`).join(", ") || "—"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="gap-1">
                          <Package className="h-3 w-3" />
                          {g.linkedMedicinesCount ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={g.isActive ? "default" : "secondary"}>
                          {g.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(g)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(g._id)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Generic Medicine" : "Add Generic Medicine"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Generic Name (INN) *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Paracetamol"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Generic ID (optional)</Label>
                <Input
                  value={form.genericId}
                  onChange={(e) => setForm({ ...form, genericId: e.target.value })}
                  placeholder="auto-generated"
                />
              </div>
              <div>
                <Label>Status</Label>
                <div className="flex items-center gap-2 h-10">
                  <Checkbox
                    id="isActive"
                    checked={form.isActive}
                    onCheckedChange={(v) => setForm({ ...form, isActive: !!v })}
                  />
                  <Label htmlFor="isActive" className="font-normal">Active</Label>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Name (Dari)</Label>
                <Input
                  value={form.nameDari}
                  onChange={(e) => setForm({ ...form, nameDari: e.target.value })}
                />
              </div>
              <div>
                <Label>Name (Pashto)</Label>
                <Input
                  value={form.namePashto}
                  onChange={(e) => setForm({ ...form, namePashto: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Alternative Names (Synonyms)</Label>
              <Input
                value={form.alternativeNames}
                onChange={(e) => setForm({ ...form, alternativeNames: e.target.value })}
                placeholder="comma separated, e.g. Acetaminophen, Panadol, Tylenol"
              />
              <p className="text-xs text-muted-foreground mt-1">Used for search matching. Separate with commas.</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Active Ingredients</Label>
                <Button variant="outline" size="sm" onClick={() => {
                  setEditingIngredientIndex(null);
                  setIngredientForm({ name: "", strength: "", role: "active" });
                  setIngredientDialogOpen(true);
                }}>
                  <Plus className="h-4 w-4 mr-2" /> Add Ingredient
                </Button>
              </div>
              {form.ingredients.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground border rounded-lg">
                  No ingredients added yet. Click "Add Ingredient" to define active ingredients.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Strength</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.ingredients.map((ing, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">{ing.name}</TableCell>
                        <TableCell>{ing.strength || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={ing.role === "combination" ? "secondary" : "default"}>
                            {ing.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleIngredientEdit(index)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleIngredientDelete(index)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingId ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={ingredientDialogOpen} onOpenChange={setIngredientDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingIngredientIndex !== null ? "Edit Ingredient" : "Add Ingredient"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Ingredient Name *</Label>
              <Input
                value={ingredientForm.name}
                onChange={(e) => setIngredientForm({ ...ingredientForm, name: e.target.value })}
                placeholder="e.g. Amoxicillin"
                autoFocus
              />
            </div>
            <div>
              <Label>Strength</Label>
              <Input
                value={ingredientForm.strength}
                onChange={(e) => setIngredientForm({ ...ingredientForm, strength: e.target.value })}
                placeholder="e.g. 500mg, 125mg/5ml"
              />
            </div>
            <div>
              <Label>Role</Label>
              <Select
                value={ingredientForm.role}
                onValueChange={(v) => setIngredientForm({ ...ingredientForm, role: v as "active" | "combination" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active Ingredient</SelectItem>
                  <SelectItem value="combination">Combination Component</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIngredientDialogOpen(false)}>Cancel</Button>
            <Button onClick={editingIngredientIndex !== null ? handleIngredientSave : handleIngredientAdd}>
              {editingIngredientIndex !== null ? "Save Changes" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}