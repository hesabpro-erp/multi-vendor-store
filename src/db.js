import { DatabaseSync } from 'node:sqlite';
import { cairoLocalToUtc } from './format.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
const DB_DIR = path.join(ROOT, 'data');
export const DB_PATH = process.env.SOUQ_DB || path.join(DB_DIR, 'souq.db');

fs.mkdirSync(DB_DIR, { recursive: true });
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Every human-readable column carries an English twin.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','staff','vendor','customer')),
  job_title TEXT NOT NULL DEFAULT '',
  job_title_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  vendor_id INTEGER,
  buyer_id INTEGER,
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'grid',
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  owner_name_en TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  city_en TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  category_en TEXT NOT NULL DEFAULT '',
  rating REAL NOT NULL DEFAULT 4.5,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','pending')),
  commission_rate REAL NOT NULL DEFAULT 8,
  balance REAL NOT NULL DEFAULT 0,
  phone TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '',
  joined_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0,
  sold INTEGER NOT NULL DEFAULT 0,
  photo TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','draft','out')),
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS buyers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  city_en TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  address_en TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  buyer_id INTEGER REFERENCES buyers(id),
  vendor_id INTEGER REFERENCES vendors(id),
  items_count INTEGER NOT NULL DEFAULT 1,
  total REAL NOT NULL,
  shipping_fee REAL NOT NULL DEFAULT 0,
  commission REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('new','processing','shipped','delivered','cancelled')),
  payment TEXT NOT NULL DEFAULT 'cod' CHECK (payment IN ('cod','card','wallet')),
  city TEXT NOT NULL DEFAULT '',
  city_en TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  delivered_at TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL DEFAULT 1,
  price REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  buyer_id INTEGER NOT NULL REFERENCES buyers(id),
  rating INTEGER NOT NULL,
  body TEXT NOT NULL,
  body_en TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS couriers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  zone TEXT NOT NULL DEFAULT '',
  zone_en TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','off')),
  deliveries_today INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT '',
  channel_en TEXT NOT NULL DEFAULT '',
  budget REAL NOT NULL DEFAULT 0,
  spend REAL NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  orders INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','ended')),
  started_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY,
  buyer_id INTEGER NOT NULL REFERENCES buyers(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL DEFAULT 1,
  UNIQUE (buyer_id, product_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  value_en TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_vendor ON orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_vendor ON products(vendor_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`;

export const SCHEMA_VERSION = 'souq-2026-12-29-v2';

export function one(sql, ...p) { return db.prepare(sql).get(...p); }
export function all(sql, ...p) { return db.prepare(sql).all(...p); }
export function run(sql, ...p) { return db.prepare(sql).run(...p); }
export function getSetting(key, fallback = '') {
  const row = one('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : fallback;
}
export function getSettingEn(key, fallback = '') {
  const row = one('SELECT value_en FROM settings WHERE key = ?', key);
  return row && row.value_en ? row.value_en : getSetting(key, fallback);
}
export function isSeeded() {
  const t = one("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='products'");
  if (!t || t.n === 0) return false;
  const v = one("SELECT value FROM settings WHERE key = 'schema_version'");
  if (!v || v.value !== SCHEMA_VERSION) return false;
  return one('SELECT count(*) AS n FROM products').n > 0;
}
export function resetData() {
  for (const t of ['order_items', 'orders', 'cart_items', 'reviews', 'products', 'vendors', 'buyers', 'couriers', 'campaigns', 'categories', 'users', 'settings']) {
    try { db.exec(`DROP TABLE IF EXISTS ${t}`); } catch { /* ignore */ }
  }
  db.exec(SCHEMA);
}

// ---- timestamp shape migration -------------------------------------------
// Timestamps used to be stored as Cairo wall-clock strings ('YYYY-MM-DD HH:MM:SS').
// They are UTC instants now, so the stored value is a real moment and every
// reader formats it in the office timezone. Idempotent: it only rewrites values
// that still match the naive shape, so running it on every boot is safe.
// SAFETY: this migration is safe to run on every boot only because it matches
// one exact shape. If a writer ever produces a different naive format (a 'T'
// separator, a milliseconds suffix, a date without a time), those rows stop
// matching and are silently left behind. Change the matcher with the writer.
const NAIVE_STAMP = /^(\d{4}-\d{2}-\d{2})[ ](\d{2}:\d{2}:\d{2})$/;

export function migrateTimestamps({ log = true } = {}) {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all();
  let moved = 0;
  let unparsed = 0;
  for (const { name } of tables) {
    const cols = db.prepare(`PRAGMA table_info(${name})`).all().filter((c) => /_at$/.test(c.name));
    for (const col of cols) {
      const rows = db.prepare(`SELECT rowid AS rid, ${col.name} AS v FROM ${name} WHERE ${col.name} IS NOT NULL`).all();
      for (const row of rows) {
        const value = String(row.v).trim();
        const m = NAIVE_STAMP.exec(value);
        if (!m) {
          // an ISO instant, a bare date, or something we do not recognise: leave it
          if (value && !/Z$|[+-]\d{2}:\d{2}$/.test(value) && /\d{2}:\d{2}/.test(value)) unparsed += 1;
          continue;
        }
        const iso = cairoLocalToUtc(`${m[1]} ${m[2]}`);
        if (!iso) { unparsed += 1; continue; }
        db.prepare(`UPDATE ${name} SET ${col.name} = ? WHERE rowid = ?`).run(iso, row.rid);
        moved += 1;
      }
    }
  }
  if (log) console.log(`[timestamps] rewrote ${moved} rows to UTC instants, left ${unparsed} unparsed`);
  return { moved, unparsed };
}

migrateTimestamps();
