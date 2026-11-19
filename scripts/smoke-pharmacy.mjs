// scripts/smoke-pharmacy.mjs
const BASE = process.env.BASE || "http://localhost:3000";

async function login() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@atalclinic.com", password: "Atal@Admin1" }),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const match = setCookie.match(/accessToken=([^;]+)/);
  if (!match) {
    const json = await res.json().catch(() => ({}));
    throw new Error(`Login failed (${res.status}): ${JSON.stringify(json).slice(0, 200)}`);
  }
  return match[1];
}

async function get(path, cookie) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Cookie: `accessToken=${cookie}` },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
  return { status: res.status, json };
}

const tests = [
  ["GET dashboard/stats", "/api/pharmacy/dashboard/stats"],
  ["GET reports dashboard", "/api/pharmacy/reports?type=dashboard"],
  ["GET reports sales", "/api/pharmacy/reports?type=sales"],
  ["GET reports inventory", "/api/pharmacy/reports?type=inventory"],
  ["GET reports purchases", "/api/pharmacy/reports?type=purchases"],
  ["GET reports returns", "/api/pharmacy/reports?type=returns"],
  ["GET reports cashier", "/api/pharmacy/reports?type=cashier"],
  ["GET reports profitability", "/api/pharmacy/reports?type=profitability"],
  ["GET low-stock", "/api/pharmacy/inventory/low-stock"],
  ["GET low-stock?type=low", "/api/pharmacy/inventory/low-stock?type=low"],
  ["GET low-stock?type=near-expiry", "/api/pharmacy/inventory/low-stock?type=near-expiry"],
  ["GET stock", "/api/pharmacy/stock?limit=3"],
  ["GET medicines/search", "/api/pharmacy/medicines/search?q=a&includeStock=true&limit=5"],
  ["GET cashier sessions", "/api/pharmacy/cashier/sessions?limit=3"],
  ["GET returns list", "/api/pharmacy/returns?limit=3"],
  ["GET suppliers", "/api/pharmacy/suppliers?limit=3"],
  ["GET categories", "/api/pharmacy/categories?limit=3"],
  ["GET pos/sales today", "/api/pharmacy/sales/today"],
];

(async () => {
  try {
    const token = await login();
    console.log("LOGIN OK");
    let pass = 0, fail = 0;
    for (const [name, path] of tests) {
      const { status, json } = await get(path, token);
      const ok = status >= 200 && status < 300;
      const succ = json && (json.success === true || json.success === undefined);
      if (ok && succ) {
        pass++;
        const extra = json.counts ? ` counts=${JSON.stringify(json.counts)}` : (json.total !== undefined ? ` total=${json.total}` : "");
        console.log(`PASS ${name} (${status})${extra}`);
      } else {
        fail++;
        console.log(`FAIL ${name} (${status}) ${JSON.stringify(json).slice(0, 300)}`);
      }
    }
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    process.exit(fail > 0 ? 1 : 0);
  } catch (e) {
    console.error("SMOKE ERROR:", e.message);
    process.exit(2);
  }
})();