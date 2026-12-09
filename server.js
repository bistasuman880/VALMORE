/* ============================================================
   VALMORÉ — backend
   - Database: PostgreSQL when DATABASE_URL is set (hosted online),
     otherwise a local SQLite file (data/valmore.db)       → db.js
   - Customer accounts (sign up / login / logout), hashed passwords
   - Orders paid by eSewa, saved to the database
   - Email to the shop owner's Gmail on every new order    → mailer.js
   - Admin dashboard API (password from ADMIN_PASSWORD)
   Start locally:  npm start   →  http://localhost:3000
   ============================================================ */
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { connect, nowNepal } = require("./db");
const mailer = require("./mailer");
const { PRODUCTS, formatNPR } = require("./public/js/products.js");

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = process.env.OWNER_EMAIL || "bistasuman820@gmail.com";
const ESEWA_ID = process.env.ESEWA_ID || "9815304368";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const STATUSES = ["Pending Verification", "Payment Confirmed", "Shipped", "Delivered", "Cancelled"];

let db; // set in start()

/* ---------- Email ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function orderEmailHTML(order, items, heading) {
  const rows = items.map(i => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid #eee">${esc(i.product_name)} × ${i.quantity}</td>
      <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right">${formatNPR(i.unit_price * i.quantity)}</td></tr>`).join("");
  return `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;border:1px solid #c9a45c;border-radius:16px;padding:28px;background:#fffdf8;color:#1a1407">
    <h1 style="font-weight:400;letter-spacing:6px;color:#8a6d34;text-align:center;margin:0">VALMORÉ</h1>
    <p style="text-align:center;font-size:12px;letter-spacing:3px;color:#8a6d34;margin:4px 0 24px">HAUTE HORLOGERIE</p>
    <h2 style="font-weight:400">${esc(heading)}</h2>
    <p><b>Order:</b> ${esc(order.order_no)}<br><b>Status:</b> ${esc(order.status)}<br><b>Placed:</b> ${esc(order.created_at)} (Nepal time)</p>
    <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows}
      <tr><td style="padding:12px 0"><b>Total</b></td><td style="padding:12px 0;text-align:right"><b>${formatNPR(order.total_npr)}</b></td></tr></table>
    <h3 style="font-weight:400;margin-top:24px">eSewa payment</h3>
    <p style="font-family:Arial,sans-serif;font-size:14px">Paid to eSewa ID: <b>${esc(order.paid_to_esewa_id)}</b><br>
      Payer eSewa ID: <b>${esc(order.payer_esewa_id)}</b><br>Transaction code: <b>${esc(order.esewa_txn_code)}</b></p>
    <h3 style="font-weight:400">Customer</h3>
    <p style="font-family:Arial,sans-serif;font-size:14px">${esc(order.customer_name)}<br>${esc(order.customer_email)}<br>${esc(order.phone)}<br>
      ${esc(order.address)}, ${esc(order.city)}${order.note ? `<br><i>Note: ${esc(order.note)}</i>` : ""}</p>
  </div>`;
}

async function notifyOrder(order, items) {
  if (!mailer.mode) {
    console.log(`[email] Skipped for ${order.order_no}: email is not configured (see README).`);
    return;
  }
  try {
    await mailer.send({
      to: OWNER_EMAIL,
      replyTo: order.customer_email,
      fromName: "Valmoré Orders",
      subject: `🛎 New order ${order.order_no} — ${formatNPR(order.total_npr)} via eSewa`,
      html: orderEmailHTML(order, items, "A new order has been placed. Please verify the eSewa payment."),
    });
    await db.run("UPDATE orders SET owner_notified = 1 WHERE id = ?", [order.id]);
    console.log(`[email] Owner notified for ${order.order_no}`);
    await mailer.send({
      to: order.customer_email,
      fromName: "Valmoré",
      subject: `Your Valmoré order ${order.order_no} has been received`,
      html: orderEmailHTML(order, items, `Thank you, ${order.customer_name}. We are verifying your eSewa payment.`),
    }).catch(e => console.warn("[email] customer copy failed:", e.message));
  } catch (e) {
    console.error(`[email] Failed for ${order.order_no}:`, e.message);
  }
}

/* ---------- App ---------- */
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "50kb" }));

app.get("/healthz", (req, res) => res.json({ ok: true }));
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules", "three"), { maxAge: "7d" }));
app.use(express.static(path.join(__dirname, "public")));

/** wrap async routes so errors become a clean 500 */
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(e => {
  console.error(e);
  res.status(500).json({ error: "Server error. Please try again." });
});

function getCookie(req, name) {
  const m = (req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : null;
}
function setCookie(req, res, name, value, maxAgeSec) {
  const secure = req.secure ? "; Secure" : "";
  res.append("Set-Cookie", `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`);
}
const publicUser = u => u && { id: u.id, name: u.name, email: u.email, phone: u.phone };

async function currentUser(req) {
  const token = getCookie(req, "vm_session");
  if (!token) return null;
  return (await db.get("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?", [token])) || null;
}
const requireUser = h(async (req, res, next) => {
  const u = await currentUser(req);
  if (!u) return res.status(401).json({ error: "Please log in first." });
  req.user = u; next();
});
async function startSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await db.run("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", [token, userId, nowNepal()]);
  setCookie(req, res, "vm_session", token, 60 * 60 * 24 * 30);
}

const clean = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/* ---------- Public config ---------- */
app.get("/api/config", (req, res) => res.json({ esewaId: ESEWA_ID }));

/* ---------- Auth ---------- */
app.post("/api/auth/signup", h(async (req, res) => {
  const name = clean(req.body.name, 80), email = clean(req.body.email, 120).toLowerCase(), phone = clean(req.body.phone, 20);
  const password = String(req.body.password || "");
  if (name.length < 2) return res.status(400).json({ error: "Please enter your full name." });
  if (!isEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters." });
  if (await db.get("SELECT 1 AS x FROM users WHERE email = ?", [email])) return res.status(409).json({ error: "An account with this email already exists. Please log in." });
  const hash = await bcrypt.hash(password, 10);
  const user = await db.get("INSERT INTO users (name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?) RETURNING *",
    [name, email, phone, hash, nowNepal()]);
  await startSession(req, res, user.id);
  res.json({ user: publicUser(user) });
}));

app.post("/api/auth/login", h(async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  const user = await db.get("SELECT * FROM users WHERE email = ?", [email]);
  if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password_hash)))
    return res.status(401).json({ error: "Incorrect email or password." });
  await startSession(req, res, user.id);
  res.json({ user: publicUser(user) });
}));

app.post("/api/auth/logout", h(async (req, res) => {
  const token = getCookie(req, "vm_session");
  if (token) await db.run("DELETE FROM sessions WHERE token = ?", [token]);
  setCookie(req, res, "vm_session", "", 0);
  res.json({ ok: true });
}));

app.get("/api/auth/me", h(async (req, res) => res.json({ user: publicUser(await currentUser(req)) })));

/* ---------- Orders ---------- */
function makeOrderNo() {
  const d = nowNepal().slice(0, 10).replace(/-/g, "");
  return `VLM-${d}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}

app.post("/api/orders", requireUser, h(async (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 80), phone = clean(b.phone, 20), address = clean(b.address, 200), city = clean(b.city, 60);
  const note = clean(b.note, 300), payerEsewa = clean(b.payerEsewa, 30), txn = clean(b.esewaTxn, 40);
  if (name.length < 2 || phone.length < 7 || address.length < 3 || city.length < 2)
    return res.status(400).json({ error: "Please complete your name, phone and delivery address." });
  if (payerEsewa.length < 7) return res.status(400).json({ error: "Please enter the eSewa ID (mobile number) you paid from." });
  if (txn.length < 4) return res.status(400).json({ error: "Please enter the eSewa transaction code from your payment." });

  // Recalculate everything on the server from the catalogue
  const items = [];
  for (const it of Array.isArray(b.items) ? b.items : []) {
    const p = PRODUCTS.find(x => x.id === it.id);
    const qty = Math.min(Math.max(parseInt(it.qty, 10) || 0, 0), 10);
    if (p && qty > 0) items.push({ product_id: p.id, product_name: p.name, unit_price: p.price, quantity: qty });
  }
  if (!items.length) return res.status(400).json({ error: "Your selection is empty." });
  const total = items.reduce((n, i) => n + i.unit_price * i.quantity, 0);

  const order = await db.tx(async t => {
    const o = await t.get(`INSERT INTO orders
      (order_no, user_id, customer_name, customer_email, phone, address, city, note, total_npr, paid_to_esewa_id, payer_esewa_id, esewa_txn_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      [makeOrderNo(), req.user.id, name, req.user.email, phone, address, city, note, total, ESEWA_ID, payerEsewa, txn, nowNepal()]);
    for (const i of items)
      await t.run("INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)",
        [o.id, i.product_id, i.product_name, i.unit_price, i.quantity]);
    return o;
  });
  notifyOrder(order, items); // async, does not block the customer
  res.json({ order: { order_no: order.order_no, total_npr: order.total_npr, status: order.status, created_at: order.created_at } });
}));

app.get("/api/orders/mine", requireUser, h(async (req, res) => {
  const orders = await db.all("SELECT id, order_no, total_npr, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC", [req.user.id]);
  for (const o of orders) o.items = await db.all("SELECT product_name, quantity FROM order_items WHERE order_id = ?", [o.id]);
  res.json({ orders });
}));

/* ---------- Admin ---------- */
const adminTokens = new Set();
function requireAdmin(req, res, next) {
  if (!adminTokens.has(getCookie(req, "vm_admin"))) return res.status(401).json({ error: "Admin login required." });
  next();
}
app.post("/api/admin/login", (req, res) => {
  const given = String(req.body.password || "");
  const ok = ADMIN_PASSWORD && given.length === ADMIN_PASSWORD.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ error: ADMIN_PASSWORD ? "Wrong admin password." : "Set ADMIN_PASSWORD first." });
  const token = crypto.randomBytes(32).toString("hex");
  adminTokens.add(token);
  setCookie(req, res, "vm_admin", token, 60 * 60 * 12);
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => { adminTokens.delete(getCookie(req, "vm_admin")); setCookie(req, res, "vm_admin", "", 0); res.json({ ok: true }); });

app.get("/api/admin/overview", requireAdmin, h(async (req, res) => {
  const orders = await db.all("SELECT * FROM orders ORDER BY id DESC");
  for (const o of orders) o.items = await db.all("SELECT product_name, unit_price, quantity FROM order_items WHERE order_id = ?", [o.id]);
  const users = (await db.all(`SELECT u.id, u.name, u.email, u.phone, u.created_at, COUNT(o.id) AS orders
    FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY u.id DESC`)).map(u => ({ ...u, orders: Number(u.orders) }));
  const stats = {
    orders: orders.length,
    pending: orders.filter(o => o.status === "Pending Verification").length,
    revenue: orders.filter(o => o.status !== "Pending Verification" && o.status !== "Cancelled").reduce((n, o) => n + Number(o.total_npr), 0),
    users: users.length,
  };
  res.json({ stats, statuses: STATUSES, emailEnabled: !!mailer.mode, ownerEmail: OWNER_EMAIL, database: db.kind.split(" ")[0], orders, users });
}));

app.patch("/api/admin/orders/:id", requireAdmin, h(async (req, res) => {
  const status = String(req.body.status || "");
  if (!STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status." });
  await db.run("UPDATE orders SET status = ? WHERE id = ?", [status, Number(req.params.id)]);
  res.json({ ok: true });
}));

/* ---------- Start ---------- */
async function start() {
  db = await connect();
  app.listen(PORT, () => {
    console.log(`\n  ✦ Valmoré is running on port ${PORT}  (http://localhost:${PORT})`);
    console.log(`  ✦ Admin dashboard:  /admin.html`);
    console.log(`  ✦ Database:         ${db.kind}`);
    console.log(`  ✦ Order emails:     ${mailer.mode ? mailer.mode + " → " + OWNER_EMAIL : "OFF (see README: Order emails)"}\n`);
  });
}
start().catch(e => { console.error("Failed to start:", e); process.exit(1); });
