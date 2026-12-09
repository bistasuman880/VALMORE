/* ============================================================
   VALMORÉ — database layer
   - DATABASE_URL set  → PostgreSQL (e.g. Neon, used when hosted online)
   - otherwise         → local SQLite file data/valmore.db
   Same async API for both: get, all, run, tx. SQL uses "?" placeholders.
   ============================================================ */
const path = require("node:path");
const fs = require("node:fs");

const SCHEMA_SQLITE = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    phone TEXT, password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_no TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL REFERENCES users(id),
    customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL,
    note TEXT, total_npr INTEGER NOT NULL, payment_method TEXT NOT NULL DEFAULT 'eSewa',
    paid_to_esewa_id TEXT NOT NULL, payer_esewa_id TEXT NOT NULL, esewa_txn_code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending Verification', owner_notified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL, product_name TEXT NOT NULL, unit_price INTEGER NOT NULL, quantity INTEGER NOT NULL);
`;
const SCHEMA_PG = SCHEMA_SQLITE.replace(/INTEGER PRIMARY KEY AUTOINCREMENT/g, "SERIAL PRIMARY KEY");

/** Current time in Nepal as "YYYY-MM-DD HH:MM:SS" (same on any server) */
function nowNepal() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

async function connect() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require("pg");
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false },
      max: 5,
    });
    const toPg = sql => { let i = 0; return sql.replace(/\?/g, () => "$" + ++i); };
    const wrap = q => ({
      get: async (sql, params = []) => (await q(toPg(sql), params)).rows[0],
      all: async (sql, params = []) => (await q(toPg(sql), params)).rows,
      run: async (sql, params = []) => { await q(toPg(sql), params); },
    });
    await pool.query(SCHEMA_PG);
    const api = wrap((s, p) => pool.query(s, p));
    api.kind = "PostgreSQL";
    api.tx = async fn => {
      const client = await pool.connect();
      try { await client.query("BEGIN"); const r = await fn(wrap((s, p) => client.query(s, p))); await client.query("COMMIT"); return r; }
      catch (e) { await client.query("ROLLBACK"); throw e; }
      finally { client.release(); }
    };
    return api;
  }

  const { DatabaseSync } = require("node:sqlite");
  const dir = path.join(__dirname, "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "valmore.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA_SQLITE);
  const api = {
    kind: "SQLite (" + path.join(dir, "valmore.db") + ")",
    get: async (sql, params = []) => db.prepare(sql).get(...params),
    all: async (sql, params = []) => db.prepare(sql).all(...params),
    run: async (sql, params = []) => { db.prepare(sql).run(...params); },
  };
  api.tx = async fn => {
    db.exec("BEGIN");
    try { const r = await fn(api); db.exec("COMMIT"); return r; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  };
  return api;
}

module.exports = { connect, nowNepal };
