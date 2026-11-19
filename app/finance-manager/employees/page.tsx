// app/finance-manager/employees/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Users, Loader2, Search, Pencil } from "lucide-react";

interface Employee {
  _id: string;
  name: string;
  email: string;
  role: string;
  employeeId?: string;
  department?: string;
  designation?: string;
  phone?: string;
  employmentType?: string;
  basicSalary?: number;
  salaryType?: string;
  hourlyRate?: number;
  dailyRate?: number;
  commissionPercent?: number;
  allowances?: number;
}

const SALARY_TYPES = [
  ["fixed", "Fixed monthly"],
  ["daily", "Daily"],
  ["hourly", "Hourly"],
  ["commission", "Commission only"],
  ["fixed_plus_commission", "Fixed + commission"],
];

export default function EmployeesPage() {
  const { accessToken, user } = useAuthStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);

  const headers = { Authorization: `Bearer ${accessToken}` };
  const fmt = (n?: number) => `AFN ${(n || 0).toLocaleString()}`;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/hr/employees", { headers });
      const d = await res.json();
      if (d.success) setEmployees(d.data || []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    try {
      const res = await fetch("/api/hr/employees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          employeeId: edit._id,
          employmentType: edit.employmentType as any,
          basicSalary: edit.basicSalary,
          salaryType: edit.salaryType as any,
          hourlyRate: edit.hourlyRate,
          dailyRate: edit.dailyRate,
          commissionPercent: edit.commissionPercent,
          allowances: edit.allowances,
          designation: edit.designation,
          department: edit.department,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || "Failed");
      toast.success("Employee updated");
      setEdit(null);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const filtered = employees.filter((e) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      e.name.toLowerCase().includes(s) ||
      e.email.toLowerCase().includes(s) ||
      (e.employeeId || "").toLowerCase().includes(s)
    );
  });

  if (user && !["admin", "finance_manager"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="h-6 w-6" /> Employees
        </h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 w-64"
            placeholder="Search name, email, ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {filtered.length} employee(s)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground text-sm py-10 text-center">
              No employees
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b">
                  <tr className="text-left">
                    <th className="p-3">Name</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Dept</th>
                    <th className="p-3">Type</th>
                    <th className="p-3 text-right">Basic</th>
                    <th className="p-3 text-right">Commission%</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => (
                    <tr key={e._id} className="border-b">
                      <td className="p-3">
                        <div className="font-medium">{e.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {e.employeeId || e.email}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">{e.role}</Badge>
                      </td>
                      <td className="p-3">{e.department || "-"}</td>
                      <td className="p-3 capitalize">
                        {(e.salaryType || "fixed").replace(/_/g, " ")}
                      </td>
                      <td className="p-3 text-right">{fmt(e.basicSalary)}</td>
                      <td className="p-3 text-right">
                        {e.commissionPercent ? `${e.commissionPercent}%` : "-"}
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEdit(e)}
                        >
                          <Pencil className="h-3 w-3 mr-1" /> Salary
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Salary Config — {edit?.name}</DialogTitle>
          </DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div>
                <Label>Salary Type</Label>
                <Select
                  value={edit.salaryType || "fixed"}
                  onValueChange={(v) =>
                    setEdit({ ...edit, salaryType: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SALARY_TYPES.map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Basic Salary</Label>
                  <Input
                    type="number"
                    value={edit.basicSalary || 0}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        basicSalary: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Allowances</Label>
                  <Input
                    type="number"
                    value={edit.allowances || 0}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        allowances: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Hourly Rate</Label>
                  <Input
                    type="number"
                    value={edit.hourlyRate || 0}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        hourlyRate: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div>
                  <Label>Daily Rate</Label>
                  <Input
                    type="number"
                    value={edit.dailyRate || 0}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        dailyRate: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <Label>Commission %</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={edit.commissionPercent || 0}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      commissionPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <Label>Designation</Label>
                <Input
                  value={edit.designation || ""}
                  onChange={(e) =>
                    setEdit({ ...edit, designation: e.target.value })
                  }
                />
              </div>
              <div>
                <Label>Department</Label>
                <Input
                  value={edit.department || ""}
                  onChange={(e) =>
                    setEdit({ ...edit, department: e.target.value })
                  }
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEdit(null)}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}