// scripts/smoke-cashier-flow.mjs
// Exercises: open session -> add expense transaction -> close session.
const BASE = process.env.BASE || "http://localhost:3000";

async function login() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@atalclinic.com", password: "Atal@Admin1" }),
  });
  const m = (res.headers.get("set-cookie") || "").match(/accessToken=([^;]+)/);
  if (!m) throw new Error("login failed");
  return m[1];
}
async function api(path, cookie, method = "GET", body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Cookie: `accessToken=${cookie}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
  return { status: res.status, json };
}
let pass = 0, fail = 0;
function ok(name, cond, extra = "") { if (cond) { pass++; console.log(`PASS ${name} ${extra}`); } else { fail++; console.log(`FAIL ${name} ${extra}`); } }

(async () => {
  const cookie = await login();

  // Clean any open session first
  await api("/api/pharmacy/cashier/sessions?status=open", cookie);

  // Open a session
  const open = await api("/api/pharmacy/cashier/sessions", cookie, "POST", {
    openingFloat: 500,
    notes: "smoke test",
  });
  ok("open session", open.status === 201 && open.json?.success, `(${open.status}) ${JSON.stringify(open.json).slice(0,120)}`);
  const sessionId = open.json?.data?._id;
  ok("session id present", !!sessionId);

  // Add an expense transaction (AFN 50)
  const add = await api(`/api/pharmacy/cashier/sessions/${sessionId}`, cookie, "PUT", {
    action: "add_transaction",
    type: "expense",
    amount: 50,
    reason: "tea & supplies",
  });
  ok("add_transaction expense", add.status === 200 && add.json?.success, `(${add.status}) ${JSON.stringify(add.json).slice(0,150)}`);
  const expCash = add.json?.data?.expectedCash;
  ok("expectedCash reduced by 50", expCash === 450, `(expectedCash=${expCash})`);

  // Close the session
  const close = await api(`/api/pharmacy/cashier/sessions/${sessionId}`, cookie, "PUT", {
    action: "close",
    actualCash: 450,
    notes: "balanced",
  });
  ok("close session", close.status === 200 && close.json?.success, `(${close.status}) ${JSON.stringify(close.json).slice(0,150)}`);
  const closed = close.json?.data;
  ok("session status closed", closed?.status === "closed");
  ok("cashDifference 0", (closed?.cashDifference ?? -1) === 0, `(cashDifference=${closed?.cashDifference})`);

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });