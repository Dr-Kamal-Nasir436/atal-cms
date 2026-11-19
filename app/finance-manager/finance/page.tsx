// app/finance-manager/finance/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  DollarSign,
  Loader2,
} from "lucide-react";

interface Summary {
  period: string;
  revenue: { total: number; byDepartment: Record<string, number> };
  expenses: { total: number; byCategory: Record<string, number> };
  salaryLiabilities: number;
  pendingExpenses: number;
  outstandingPatientBalance: number;
  netProfit: number;
}

export default function FinancePage() {
  const { accessToken, user } = useAuthStore();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("month");

  const headers = { Authorization: `Bearer ${accessToken}` };
  const fmt = (n: number) => `AFN ${n.toLocaleString()}`;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/hr/finance-summary?period=${period}`,
        { headers },
      );
      const d = await res.json();
      if (d.success) setData(d.data);
    } finally {
      setLoading(false);
    }
  }, [accessToken, period]);

  useEffect(() => {
    load();
  }, [load]);

  if (user && !["admin", "finance_manager"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No permission.
      </div>
    );
  }

  const cards = [
    {
      label: "Total Revenue",
      value: data?.revenue.total ?? 0,
      icon: TrendingUp,
      color: "text-green-600",
    },
    {
      label: "Total Expenses",
      value: data?.expenses.total ?? 0,
      icon: TrendingDown,
      color: "text-red-600",
    },
    {
      label: "Net Profit",
      value: data?.netProfit ?? 0,
      icon: DollarSign,
      color:
        (data?.netProfit ?? 0) >= 0 ? "text-green-600" : "text-red-600",
    },
    {
      label: "Salary Liabilities",
      value: data?.salaryLiabilities ?? 0,
      icon: AlertTriangle,
      color: "text-amber-600",
    },
    {
      label: "Pending Expenses",
      value: data?.pendingExpenses ?? 0,
      icon: Wallet,
      color: "text-orange-600",
    },
    {
      label: "Outstanding Patient Bal.",
      value: data?.outstandingPatientBalance ?? 0,
      icon: AlertTriangle,
      color: "text-purple-600",
    },
  ];

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Wallet className="h-6 w-6" /> Finance Overview
        </h1>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">This week</SelectItem>
            <SelectItem value="month">This month</SelectItem>
            <SelectItem value="year">This year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {c.label}
                    </p>
                    <p className="text-xl font-bold mt-1">{fmt(c.value)}</p>
                  </div>
                  <c.icon className={`h-7 w-7 ${c.color}`} />
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Revenue by Department
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data &&
                  Object.entries(data.revenue.byDepartment).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-sm">
                      <span className="capitalize text-muted-foreground">
                        {k}
                      </span>
                      <span className="font-medium">{fmt(v as number)}</span>
                    </div>
                  ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Expenses by Category
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data &&
                  Object.entries(data.expenses.byCategory).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-sm">
                      <span className="capitalize text-muted-foreground">
                        {k.replace(/_/g, " ")}
                      </span>
                      <span className="font-medium">{fmt(v as number)}</span>
                    </div>
                  ))}
                {data &&
                  Object.keys(data.expenses.byCategory).length === 0 && (
                    <p className="text-muted-foreground text-sm">
                      No expenses in this period
                    </p>
                  )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}