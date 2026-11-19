// scripts/validate-pharmacy-reports.mjs
// Validates pharmacy report numbers against the seeded dataset.
const BASE = process.env.BASE || "http://localhost:3000";

async function login() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@atalclinic.com", password: "Atal@Admin1" }),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const m = setCookie.match(/accessToken=([^;]+)/);
  if (!m) throw new Error("login failed");
  return m[1];
}
async function get(path, cookie) {
  const res = await fetch(`${BASE}${path}`, { headers: { Cookie: `accessToken=${cookie}` } });
  return { status: res.status, json: await res.json() };
}

let pass = 0, fail = 0;
function check(name, actual, expected) {
  const ok = Math.abs(Number(actual) - Number(expected)) < 0.011;
  if (ok) { pass++; console.log(`PASS ${name}: ${actual}`); }
  else { fail++; console.log(`FAIL ${name}: got ${actual}, expected ${expected}`); }
}

(async () => {
  const cookie = await login();

  // Sales
  const sales = await get("/api/pharmacy/reports?type=sales", cookie);
  if (sales.status !== 200) { console.log("FAIL sales status", sales.status, JSON.stringify(sales.json).slice(0,300)); }
  const s = sales.json.data || {};
  check("sales.totalRevenue", s.summary?.totalRevenue, 275);
  check("sales.totalProfit", s.summary?.totalProfit, 135);
  check("sales.transactionCount", s.summary?.transactionCount, 2);
  check("sales.totalCost(COGS)", s.summary?.totalCost, 140);

  // Profitability
  const prof = await get("/api/pharmacy/reports?type=profitability", cookie);
  const p = prof.json.data || {};
  check("profit.overall.totalRevenue", p.overall?.totalRevenue, 275);
  check("profit.overall.totalProfit", p.overall?.totalProfit, 135);
  check("profit.overall.profitMargin%", p.overall?.profitMargin, 49.09);
  const med1 = (p.byMedicine || []).find((r) => (r.name || "").includes("Paracetamol"));
  if (med1) {
    check("profit.med1.qty", med1.totalQuantity, 20);
    check("profit.med1.revenue", med1.totalRevenue, 200);
    check("profit.med1.profit", med1.totalProfit, 100);
    check("profit.med1.cost", med1.totalCost, 100);
  } else { fail++; console.log("FAIL profit.byMedicine missing Paracetamol"); }

  // Returns
  const ret = await get("/api/pharmacy/reports?type=returns", cookie);
  const r = ret.json.data || {};
  check("returns.totalReturns", r.summary?.totalReturns, 1);
  check("returns.totalRefund", r.summary?.totalRefundAmount, 20);
  check("returns.totalItemsReturned", r.summary?.totalItemsReturned, 2);

  // Purchases
  const pur = await get("/api/pharmacy/reports?type=purchases", cookie);
  const pu = pur.json.data || {};
  check("purchases.totalOrders", pu.summary?.totalOrders, 1);
  check("purchases.totalAmount", pu.summary?.totalAmount, 2100);
  check("purchases.totalPaid", pu.summary?.totalPaid, 2100);

  // Cashier
  const cash = await get("/api/pharmacy/reports?type=cashier", cookie);
  const c = cash.json.data || {};
  check("cashier.totalSessions", c.summary?.totalSessions, 1);
  check("cashier.totalSales", c.summary?.totalSales, 175);
  check("cashier.totalCash", c.summary?.totalCash, 175);

  // Dashboard
  const dash = await get("/api/pharmacy/reports?type=dashboard", cookie);
  const d = dash.json.data || {};
  check("dashboard.todayRevenue", d.todayRevenue, 275);
  check("dashboard.todayTransactions", d.todayTransactions, 2);

  // Low-stock
  const low = await get("/api/pharmacy/inventory/low-stock", cookie);
  const lc = low.json.counts || {};
  check("lowstock.low", lc.low, 2);
  check("lowstock.out", lc.out, 1);
  check("lowstock.nearExpiry", lc.nearExpiry, 1);
  check("lowstock.expired", lc.expired, 1);

  // Inventory
  const inv = await get("/api/pharmacy/reports?type=inventory", cookie);
  const invd = inv.json.data || {};
  check("inventory.totalItems", invd.summary?.totalItems, 5);
  check("inventory.totalQuantity", invd.summary?.totalQuantity, 123);

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });