// app/pharmacy/layout.tsx
"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  HandCoins,
  Warehouse,
  Home,
  Menu,
  Pill,
  Receipt,
  ShoppingCart,
  Truck,
  FileText,
  Users,
  CreditCard,
  RotateCcw,
  AlertTriangle,
  Calendar,
  Clock,
  Stethoscope,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { useAuthStore } from "@/store/useAuthStore";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import SessionChecker from "@/components/SessionChecker";

const pharmacyNavGroups: {
  label: string;
  links: { href: string; label: string; icon: any }[];
}[] = [
  {
    label: "Overview",
    links: [{ href: "/pharmacy/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Medicines",
    links: [
      { href: "/pharmacy/medicines", label: "Medicine Management", icon: Pill },
      { href: "/pharmacy/quick-stock", label: "Smart Quick Entry", icon: Package },
      { href: "/pharmacy/inventory", label: "Inventory & Batches", icon: Package },
    ],
  },
  {
    label: "Operations",
    links: [
      { href: "/pharmacy/pos", label: "Pharmacy POS", icon: ShoppingCart },
      { href: "/pharmacy/select-prescription", label: "Prescriptions", icon: Receipt },
      { href: "/pharmacy/dispense", label: "Dispensing", icon: HandCoins },
      { href: "/pharmacy/returns", label: "Returns & Refunds", icon: RotateCcw },
    ],
  },
  {
    label: "Appointments",
    links: [
      { href: "/pharmacy/appointments", label: "Doctor Appointments", icon: Calendar },
    ],
  },
  {
    label: "Purchasing",
    links: [
      { href: "/pharmacy/purchase-orders", label: "Purchase Orders", icon: Truck },
      { href: "/pharmacy/suppliers", label: "Suppliers", icon: Users },
    ],
  },
  {
    label: "Finance",
    links: [
      { href: "/pharmacy/cashier", label: "Cashier Sessions", icon: CreditCard },
      { href: "/pharmacy/reports", label: "Financial Overview", icon: FileText },
    ],
  },
  {
    label: "Insights",
    links: [
      { href: "/pharmacy/stock-alerts", label: "Stock Alerts", icon: AlertTriangle },
      { href: "/pharmacy/reports", label: "Reports & Analytics", icon: FileText },
    ],
  },
];

const warehouseNavLinks = [
  { href: "/warehouse", label: "Warehouse Management", icon: Warehouse },
  { href: "/warehouse/medicines", label: "Medicines", icon: Package },
  { href: "/warehouse/batches", label: "Batches", icon: Package },
  { href: "/warehouse/transfer", label: "Medicines Transfer", icon: Receipt },
];

const adminNavLinks = [
  { href: "/dashboard", label: "Admin Dashboard", icon: Home },
];

export default function PharmacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, initialize, isLoading } = useAuthStore();
  const [initialized, setInitialized] = useState(false);
  const canAccessWarehouse =
    user?.role === "admin" || user?.role === "pharmacy_head";

  // Pharmacists get operational tools only; financial/cashier modules are
  // reserved for the Pharmacy Head and administrators.
  const visibleNavGroups = pharmacyNavGroups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => {
        if (user?.role !== "pharmacist") return true;
        return !["/pharmacy/cashier", "/pharmacy/reports"].includes(link.href);
      }),
    }))
    .filter((group) => group.links.length > 0);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isLoading && !initialized) {
      if (!user) {
        router.push("/login");
      } else if (user?.role !== "pharmacist" && user?.role !== "pharmacy_head" && user?.role !== "admin") {
        router.push("/unauthorized");
      }
      setInitialized(true);
    }
  }, [user, router, isLoading, initialized]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  // Show loading state while initializing
  if (isLoading || !initialized) {
    return (
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading...</p>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  // Redirect non-pharmacy users
  if (user && user.role !== "pharmacist" && user.role !== "pharmacy_head" && user.role !== "admin") {
    return null;
  }

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SessionChecker />
      <SidebarProvider defaultOpen={true}>
        <div className="flex min-h-screen w-full">
          {/* Sidebar for Desktop */}
          <Sidebar collapsible="icon" className="hidden md:block border-r">
            <SidebarHeader>
              <div className="flex items-center gap-2 px-4 py-3">
                <span className="text-lg font-semibold group-data-[collapsible=icon]:hidden">
                  Pharmacy Module
                </span>
                <span className="text-lg font-semibold group-data-[collapsible=icon]:block hidden">
                  P
                </span>
              </div>
            </SidebarHeader>

            <SidebarContent>
              {/* Pharmacy Navigation (grouped) */}
              {visibleNavGroups.map((group) => (
                <SidebarGroup key={group.label}>
                  <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
                    {group.label}
                  </SidebarGroupLabel>
                  <SidebarMenu>
                    {group.links.map((link) => (
                      <SidebarMenuItem key={`${group.label}-${link.href}-${link.label}`}>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === link.href || pathname.startsWith(link.href + "/")}
                          tooltip={link.label}
                        >
                          <Link href={link.href}>
                            <link.icon className="h-4 w-4" />
                            <span>{link.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroup>
              ))}

              {/* Warehouse Navigation */}
              {canAccessWarehouse && (
                <SidebarGroup>
                  <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
                    Warehouse
                  </SidebarGroupLabel>
                  <SidebarMenu>
                    {warehouseNavLinks.map((link) => (
                      <SidebarMenuItem key={link.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === link.href || pathname.startsWith(link.href + "/")}
                          tooltip={link.label}
                        >
                          <Link href={link.href}>
                            <link.icon className="h-4 w-4" />
                            <span>{link.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroup>
              )}

              {/* Admin Navigation */}
              {user?.role === "admin" && (
                <SidebarGroup>
                  <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
                    Administration
                  </SidebarGroupLabel>
                  <SidebarMenu>
                    {adminNavLinks.map((link) => (
                      <SidebarMenuItem key={link.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === link.href || pathname.startsWith(link.href + "/")}
                          tooltip={link.label}
                        >
                          <Link href={link.href}>
                            <link.icon className="h-4 w-4" />
                            <span>{link.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroup>
              )}
            </SidebarContent>

            <SidebarFooter>
              <div className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {user?.name?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="font-medium truncate">{user?.name}</p>
                    <p className="text-sm text-muted-foreground capitalize truncate">
                      {user?.role}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full group-data-[collapsible=icon]:hidden"
                >
                  Logout
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleLogout}
                  className="hidden group-data-[collapsible=icon]:flex"
                  title="Logout"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" x2="9" y1="12" y2="12" />
                  </svg>
                </Button>
              </div>
            </SidebarFooter>

            <SidebarRail />
          </Sidebar>

          {/* Mobile Sidebar Sheet */}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="fixed left-4 top-4 z-50 md:hidden"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <div className="flex h-full flex-col">
                <div className="flex h-14 items-center border-b px-6">
                  <span className="font-semibold text-lg">Pharmacy Module</span>
                </div>

                <div className="flex-1 overflow-y-auto py-4">
                  {/* Pharmacy Navigation - Mobile (grouped) */}
                  {visibleNavGroups.map((group) => (
                    <div key={group.label} className="px-4 mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 px-2">
                        {group.label}
                      </h3>
                      <nav className="grid gap-1">
                        {group.links.map((link) => (
                          <Link
                            key={`${group.label}-${link.href}-${link.label}`}
                            href={link.href}
                            className={cn(
                              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                              pathname === link.href || pathname.startsWith(link.href + "/")
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            )}
                            onClick={() => document.body.click()}
                          >
                            <link.icon className="h-4 w-4" />
                            {link.label}
                          </Link>
                        ))}
                      </nav>
                    </div>
                  ))}

                  {/* Warehouse Navigation - Mobile */}
                  {canAccessWarehouse && (
                    <div className="px-4 mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 px-2">
                        Warehouse
                      </h3>
                      <nav className="grid gap-1">
                        {warehouseNavLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                              pathname === link.href || pathname.startsWith(link.href + "/")
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            )}
                            onClick={() => document.body.click()}
                          >
                            <link.icon className="h-4 w-4" />
                            {link.label}
                          </Link>
                        ))}
                      </nav>
                    </div>
                  )}

                  {/* Admin Navigation - Mobile */}
                  {user?.role === "admin" && (
                    <div className="px-4 mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 px-2">
                        Admin
                      </h3>
                      <nav className="grid gap-1">
                        {adminNavLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                              pathname === link.href || pathname.startsWith(link.href + "/")
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                            )}
                            onClick={() => document.body.click()}
                          >
                            <link.icon className="h-4 w-4" />
                            {link.label}
                          </Link>
                        ))}
                        <Link
                          href="/dashboard"
                          className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                            pathname === "/dashboard"
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                          )}
                          onClick={() => document.body.click()}
                        >
                          <Home className="h-4 w-4" />
                          Admin Dashboard
                        </Link>
                      </nav>
                    </div>
                  )}
                </div>

                <div className="border-t p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {user?.name?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{user?.name}</p>
                      <p className="text-sm text-muted-foreground capitalize truncate">
                        {user?.role}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        handleLogout();
                        document.body.click();
                      }}
                    >
                      Logout
                    </Button>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Main Content Area */}
          <SidebarInset className="flex flex-col flex-1 w-full">
            {/* Desktop Header */}
            <header className="sticky top-0 z-30 hidden h-14 items-center gap-4 border-b bg-background px-6 md:flex">
              <SidebarTrigger className="-ml-1" />
              <div className="flex-1" />
              <ThemeToggle />
            </header>

            {/* Mobile Header */}
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 md:hidden">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Pharmacy Module</span>
              </div>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                {user?.role === "admin" && (
                  <Link href="/dashboard">
                    <Button variant="secondary" size="sm" className="gap-2">
                      <Home className="h-4 w-4" />
                      <span className="hidden sm:inline">Admin</span>
                    </Button>
                  </Link>
                )}
              </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-auto">
              <div className="container mx-auto p-4 md:p-6 lg:p-8">
                {children}
              </div>
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </ThemeProvider>
  );
}
