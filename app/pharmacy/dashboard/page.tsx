// app/pharmacy/dashboard/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Package,
  ShoppingCart,
  HandCoins,
  Pill,
  AlertTriangle,
  Calendar,
  User,
  TrendingUp,
  DollarSign,
  Clock,
  RefreshCw,
  CreditCard,
  RotateCcw,
  AlertCircle,
  CheckCircle,
  FileText,
  Truck,
} from "lucide-react";
import { format } from "date-fns";

interface DashboardStats {
  todayRevenue: number;
  todayTransactions: number;
  lowStockItems: number;
  expiringSoonItems: number;
  expiredItems: number;
  totalStockValue: number;
  pendingReturns: number;
}

interface TopMedicine {
  _id: string;
  name: string;
  totalQuantity: number;
  totalRevenue: number;
  totalProfit: number;
}

interface RecentSale {
  _id: string;
  saleId: string;
  invoiceNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  saleDate: string;
}

interface PendingPrescription {
  _id: string;
  prescriptionId: string;
  patient: { name: string; patientId: string; phone: string };
  doctor: { name: string; specialization: string };
  medications: Array<{ name: string; quantity: number }>;
  prescribedDate: string;
  dispensingStatus: string;
}

export default function PharmacyDashboard() {
  const router = useRouter();
  const { user, accessToken, isLoading: authLoading } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [topMedicines, setTopMedicines] = useState<TopMedicine[]>([]);
  const [recentSales, setRecentSales] = useState<RecentSale[]>([]);
  const [pendingPrescriptions, setPendingPrescriptions] = useState<PendingPrescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user && ["admin", "pharmacist", "pharmacy_head"].includes(user.role) && accessToken) {
      fetchDashboardData();
    }
  }, [user, accessToken]);

  useEffect(() => {
    if (user && !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
      router.push("/unauthorized");
    }
  }, [user, router]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [statsRes, topMedRes, salesRes, prescRes] = await Promise.all([
        fetch("/api/pharmacy/reports?type=dashboard", {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch("/api/pharmacy/reports?type=sales&startDate=" + new Date().toISOString().split("T")[0], {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch("/api/pharmacy/pos/sales?limit=10&startDate=" + new Date().toISOString().split("T")[0], {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch("/api/pharmacy/pending-prescriptions?limit=10", {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);

      const statsData = await statsRes.json();
      const topMedData = await topMedRes.json();
      const salesData = await salesRes.json();
      const prescData = await prescRes.json();

      if (statsData.success) setStats(statsData.data);
      if (topMedData.success) setTopMedicines(topMedData.data.topMedicines || []);
      if (salesData.success) setRecentSales(salesData.data || []);
      if (prescData.success) setPendingPrescriptions(prescData.data || []);
    } catch (err) {
      console.error("Error fetching dashboard data:", err);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const isPharmacist = user?.role === "pharmacist";

  const statCards = [
    ...(!isPharmacist ? [{
      title: "Today's Revenue",
      value: stats ? `AFN ${stats.todayRevenue.toLocaleString()}` : "Loading...",
      icon: DollarSign,
      color: "text-primary",
      bgColor: "bg-primary/10",
      trend: "Today",
      trendIcon: Clock,
    }] : []),
    {
      title: "Today's Sales",
      value: stats ? stats.todayTransactions.toString() : "Loading...",
      icon: ShoppingCart,
      color: "text-primary",
      bgColor: "bg-primary/10",
      trend: "Today",
      trendIcon: Clock,
    },
    {
      title: "Low Stock Items",
      value: stats ? stats.lowStockItems.toString() : "Loading...",
      icon: AlertTriangle,
      color: stats && stats.lowStockItems > 0 ? "text-red-600" : "text-green-600",
      bgColor: stats && stats.lowStockItems > 0 ? "bg-red-100" : "bg-green-100",
      trend: stats && stats.lowStockItems > 0 ? "Needs attention" : "Good",
      trendIcon: stats && stats.lowStockItems > 0 ? AlertCircle : CheckCircle,
    },
    {
      title: "Expiring Soon",
      value: stats ? stats.expiringSoonItems.toString() : "Loading...",
      icon: Calendar,
      color: stats && stats.expiringSoonItems > 0 ? "text-orange-600" : "text-green-600",
      bgColor: stats && stats.expiringSoonItems > 0 ? "bg-orange-100" : "bg-green-100",
      trend: stats && stats.expiringSoonItems > 0 ? "Check batches" : "All good",
      trendIcon: stats && stats.expiringSoonItems > 0 ? AlertTriangle : CheckCircle,
    },
    ...(!isPharmacist ? [{
      title: "Total Stock Value",
      value: stats ? `AFN ${stats.totalStockValue.toLocaleString()}` : "Loading...",
      icon: Package,
      color: "text-purple-600",
      bgColor: "bg-purple-100",
      trend: "Current",
      trendIcon: Clock,
    }] : []),
    {
      title: "Pending Returns",
      value: stats ? stats.pendingReturns.toString() : "Loading...",
      icon: RotateCcw,
      color: stats && stats.pendingReturns > 0 ? "text-yellow-600" : "text-green-600",
      bgColor: stats && stats.pendingReturns > 0 ? "bg-yellow-100" : "bg-green-100",
      trend: stats && stats.pendingReturns > 0 ? "Process soon" : "None",
      trendIcon: stats && stats.pendingReturns > 0 ? AlertTriangle : CheckCircle,
    },
  ];

  if (!user || !["admin", "pharmacist", "pharmacy_head"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Unauthorized Access</h2>
          <p className="text-gray-600">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Pharmacy Dashboard</h1>
          <p className="text-gray-500 mt-1">Overview of pharmacy operations and key metrics</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={fetchDashboardData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => router.push("/pharmacy/pos")}>
            <ShoppingCart className="mr-2 h-4 w-4" />
            New Sale
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        {statCards.map((stat, index) => (
          <Card key={index} className="border-l-4 border-l-primary">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                  <p className="text-2xl font-bold mt-1">{stat.value}</p>
                  <div className="flex items-center gap-1 mt-2 text-sm">
                    <span className={stat.color}>{stat.trend}</span>
                    <stat.trendIcon className={`h-3 w-3 ${stat.color}`} />
                  </div>
                </div>
                <div className={`p-3 rounded-full ${stat.bgColor}`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Top Selling Medicines - Hidden for Pharmacists */}
        {!isPharmacist && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Top Selling Medicines (Today)
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pharmacy/reports?type=sales">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : topMedicines.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No sales data for today</p>
              </div>
            ) : (
              <div className="space-y-3">
                {topMedicines.slice(0, 5).map((med, index) => (
                  <div key={med._id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-primary">{index + 1}</span>
                      <div>
                        <p className="font-medium">{med.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {med.totalQuantity} sold • AFN {med.totalRevenue.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">AFN {med.totalProfit.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Profit</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        )}

        {/* Pending Prescriptions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <HandCoins className="h-5 w-5" />
              Pending Prescriptions
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pharmacy/dispense">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingPrescriptions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No pending prescriptions</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingPrescriptions.slice(0, 5).map((presc) => (
                  <div key={presc._id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="bg-yellow-100 text-yellow-800">
                        {presc.dispensingStatus}
                      </Badge>
                      <div>
                        <p className="font-medium">{presc.patient.name}</p>
                        <p className="text-sm text-muted-foreground">
                          Dr. {presc.doctor.name} • {presc.medications.length} medicines
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/pharmacy/dispense?prescriptionId=${presc._id}`)}
                    >
                      Dispense
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sales - Hidden for Pharmacists (contains financial data) */}
        {!isPharmacist && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Recent Sales
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/pharmacy/pos">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentSales.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No sales today</p>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentSales.slice(0, 10).map((sale) => (
                      <TableRow key={sale._id}>
                        <TableCell className="font-mono font-medium">{sale.invoiceNumber}</TableCell>
                        <TableCell>{sale.customerName}</TableCell>
                        <TableCell className="font-medium">AFN {sale.totalAmount.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {sale.paymentMethod}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {format(new Date(sale.saleDate), "HH:mm")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
        )}

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/pos">
                  <ShoppingCart className="h-8 w-8" />
                  <span>Quick Sale</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/quick-stock">
                  <Package className="h-8 w-8" />
                  <span>Quick Stock In</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/pos">
                  <span className="text-2xl">⌗</span>
                  <span>Scan Barcode</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/pos">
                  <Clock className="h-8 w-8" />
                  <span>Recent Sales</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/pos">
                  <CreditCard className="h-8 w-8" />
                  <span>Held Sales</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/inventory">
                  <Package className="h-8 w-8" />
                  <span>Stock Adjustment</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/returns">
                  <RotateCcw className="h-8 w-8" />
                  <span>Quick Return</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/medicines">
                  <Pill className="h-8 w-8" />
                  <span>Add Medicine</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/purchase-orders">
                  <Truck className="h-8 w-8" />
                  <span>Purchase History</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/suppliers">
                  <Truck className="h-8 w-8" />
                  <span>Add Supplier</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/stock-alerts">
                  <AlertTriangle className="h-8 w-8" />
                  <span>Stock Alerts</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/inventory">
                  <Package className="h-8 w-8" />
                  <span>Check Stock</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/returns">
                  <RotateCcw className="h-8 w-8" />
                  <span>Process Return</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/cashier">
                  <CreditCard className="h-8 w-8" />
                  <span>Open Register</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-24 flex flex-col items-center justify-center gap-2"
                asChild
              >
                <Link href="/pharmacy/reports">
                  <FileText className="h-8 w-8" />
                  <span>View Reports</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}