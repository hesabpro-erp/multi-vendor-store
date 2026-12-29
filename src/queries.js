import { all, one, run } from './db.js';
import {  isoDay, nowInstant } from './format.js';

// Arabic is often written with diacritics and read without them. A reader who
// types what they see must find a row stored the other way round, so both the
// column and the term are compared with the marks stripped.
const MARKS = ['\u064B', '\u064C', '\u064D', '\u064E', '\u064F', '\u0650', '\u0651', '\u0652', '\u0653', '\u0654', '\u0655', '\u0670', '\u0640'];
export const normText = (value) => String(value == null ? '' : value).replace(/[\u064B-\u0655\u0670\u0640]/g, '').toLowerCase();
export const normSql = (col) => MARKS.reduce((acc, ch) => `REPLACE(${acc}, '${ch}', '')`, col);

export function kpis() {
  const gmv = one("SELECT coalesce(sum(total),0) AS v FROM orders WHERE status <> 'cancelled'").v;
  const today = one("SELECT count(*) AS n FROM orders WHERE date(created_at) = date('now','localtime')").n;
  const commission = one("SELECT coalesce(sum(commission),0) AS v FROM orders WHERE status <> 'cancelled'").v;
  const products = one("SELECT count(*) AS n FROM products WHERE status = 'published'").n;
  const vendors = one("SELECT count(*) AS n FROM vendors WHERE status = 'active'").n;
  return { gmv, today, commission, products, vendors };
}

export function dailySeries(days = 14) {
  const rows = all(
    `SELECT date(created_at) AS day, count(*) AS n, coalesce(sum(total),0) AS value FROM orders
     WHERE date(created_at) >= date('now','localtime', ?) GROUP BY day`,
    `-${days - 1} days`
  );
  const map = new Map(rows.map((r) => [r.day, r]));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = isoDay(-i);
    const hit = map.get(day);
    out.push({ day, orders: hit ? hit.n : 0, value: hit ? hit.value : 0 });
  }
  return out;
}

export function categories() {
  return all(
    `SELECT c.*, (SELECT count(*) FROM products p WHERE p.category_id = c.id AND p.status = 'published') AS products
     FROM categories c ORDER BY c.sort`
  );
}

const PRODUCT_COLS = `p.*, v.name AS vendor, v.name_en AS vendor_en, v.rating AS vendor_rating,
  c.name AS category, c.name_en AS category_en`;

// The filter a list and its count must agree on: the same where clause builds
// both, so a header can never count one set of rows and print another.
// null means the filter can never match, so the list is empty and the count 0.
function productFilter({ q = '', category = 0, vendor = 0, onlyPublished = false } = {}) {
  const where = ['1 = 1'];
  const params = [];
  if (onlyPublished) where.push("p.status = 'published'");
  // Whatever a row prints, the search must find it: the product and vendor in
  // either language, the category, the status word the badge shows, and the
  // numbers in the stock, sold and price columns.
  if (q) {
    const term = `%${normText(q)}%`;
    const cols = [normSql('p.name'), normSql('p.name_en'), normSql('v.name'), normSql('v.name_en'), normSql('c.name'), normSql('c.name_en')];
    const clauses = cols.map((col) => `${col} LIKE ?`);
    for (let i = 0; i < cols.length; i++) params.push(term);
    const statusWords = { published: ['منشور', 'Published'], draft: ['مسودة', 'Draft'] };
    const statuses = Object.entries(statusWords)
      .filter(([, words]) => words.some((w) => normText(w).includes(normText(q))))
      .map(([code]) => code);
    if (statuses.length) {
      clauses.push(`p.status IN (${statuses.map(() => '?').join(', ')})`);
      params.push(...statuses);
    }
    const digits = String(q).replace(/[^0-9]/g, '');
    if (digits) {
      clauses.push('CAST(p.stock AS TEXT) = ?', 'CAST(p.sold AS TEXT) = ?', 'CAST(CAST(p.price AS INTEGER) AS TEXT) = ?');
      params.push(digits, digits, digits);
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  if (Number.isNaN(category)) return null;
  if (category) {
    if (!one('SELECT 1 AS ok FROM categories WHERE id = ?', category)) return null;
    where.push('p.category_id = ?');
    params.push(category);
  }
  if (vendor) {
    if (!one('SELECT 1 AS ok FROM vendors WHERE id = ?', vendor)) return null;
    where.push('p.vendor_id = ?');
    params.push(vendor);
  }
  return { where: where.join(' AND '), params };
}

const PRODUCT_FROM = `products p JOIN vendors v ON v.id = p.vendor_id JOIN categories c ON c.id = p.category_id`;

export function products({ q = '', category = 0, vendor = 0, limit = 60, offset = 0, onlyPublished = false } = {}) {
  const f = productFilter({ q, category, vendor, onlyPublished });
  if (!f) return [];
  return all(
    `SELECT ${PRODUCT_COLS} FROM ${PRODUCT_FROM}
     WHERE ${f.where} ORDER BY p.status = 'published' DESC, p.sold DESC LIMIT ? OFFSET ?`,
    ...f.params, limit, offset
  );
}

export function countProducts({ q = '', category = 0, vendor = 0, onlyPublished = false } = {}) {
  const f = productFilter({ q, category, vendor, onlyPublished });
  if (!f) return 0;
  return one(`SELECT count(*) AS n FROM ${PRODUCT_FROM} WHERE ${f.where}`, ...f.params).n;
}

export function countOrders({ vendor = 0 } = {}) {
  return vendor
    ? one('SELECT count(*) AS n FROM orders WHERE vendor_id = ?', vendor).n
    : one('SELECT count(*) AS n FROM orders').n;
}

export function countReviews() { return one('SELECT count(*) AS n FROM reviews').n; }

export function countProductReviews(productId) {
  return one('SELECT count(*) AS n FROM reviews WHERE product_id = ?', productId).n;
}

export function countBuyerOrders(buyerId) {
  return one('SELECT count(*) AS n FROM orders WHERE buyer_id = ?', buyerId).n;
}

// A filter value that matches no record is a mistake the page must name, not a
// filter that quietly produces an empty list the reader reads as "none exist".
export function filterProblem({ category = 0, vendor = 0 } = {}) {
  if (Number.isNaN(category)) return 'category';
  if (category && !one('SELECT 1 AS ok FROM categories WHERE id = ?', category)) return 'category';
  if (vendor && !one('SELECT 1 AS ok FROM vendors WHERE id = ?', vendor)) return 'vendor';
  return '';
}

export function productById(id) {
  return one(
    `SELECT ${PRODUCT_COLS} FROM products p JOIN vendors v ON v.id = p.vendor_id JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
    id
  );
}

export function productReviews(id) {
  return all(
    `SELECT r.*, b.name AS buyer, b.name_en AS buyer_en FROM reviews r JOIN buyers b ON b.id = r.buyer_id
     WHERE r.product_id = ? ORDER BY r.created_at DESC LIMIT 8`,
    id
  );
}

export function createProduct({ vendorId, categoryId, name, nameEn, description, descriptionEn, price, stock, photo }) {
  const stamp = nowInstant();
  const info = run(
    `INSERT INTO products (vendor_id, category_id, name, name_en, description, description_en, price, stock, rating, sold, photo, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 'published', ?)`,
    vendorId, categoryId, name, nameEn || '', description || '', descriptionEn || '', price, stock, photo || '', stamp
  );
  return Number(info.lastInsertRowid);
}

export function deleteProduct(id) {
  // a record other records point at is refused, never cascaded: a cascade
  // destroys rows the person deleting never saw
  const refs = one('SELECT count(*) AS n FROM order_items WHERE product_id = ?', id).n +
    one('SELECT count(*) AS n FROM cart_items WHERE product_id = ?', id).n +
    one('SELECT count(*) AS n FROM reviews WHERE product_id = ?', id).n;
  if (refs > 0) return { ok: false, refs };
  run('DELETE FROM products WHERE id = ?', id);
  return { ok: true, refs: 0 };
}

export function vendors() {
  return all(
    `SELECT v.*,
      (SELECT count(*) FROM products p WHERE p.vendor_id = v.id) AS products,
      (SELECT count(*) FROM orders o WHERE o.vendor_id = v.id) AS orders,
      (SELECT coalesce(sum(o.total),0) FROM orders o WHERE o.vendor_id = v.id AND o.status <> 'cancelled') AS sales
     FROM vendors v ORDER BY v.rating DESC`
  );
}

export function vendorById(id) { return one('SELECT * FROM vendors WHERE id = ?', id); }

export function orders({ vendor = 0, limit = 40, offset = 0 } = {}) {
  const where = vendor ? 'WHERE o.vendor_id = ?' : '';
  const params = vendor ? [vendor, limit, offset] : [limit, offset];
  return all(
    `SELECT o.*, b.name AS buyer, b.name_en AS buyer_en, v.name AS vendor, v.name_en AS vendor_en,
       (SELECT p.name FROM order_items i JOIN products p ON p.id = i.product_id WHERE i.order_id = o.id ORDER BY i.id LIMIT 1) AS item_name,
       (SELECT p.name_en FROM order_items i JOIN products p ON p.id = i.product_id WHERE i.order_id = o.id ORDER BY i.id LIMIT 1) AS item_name_en
     FROM orders o LEFT JOIN buyers b ON b.id = o.buyer_id LEFT JOIN vendors v ON v.id = o.vendor_id
     ${where} ORDER BY o.created_at DESC, o.id DESC LIMIT ? OFFSET ?`,
    ...params
  );
}

export function orderItems(orderId) {
  return all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', orderId);
}

export function topProducts(limit = 5) {
  return all(
    `SELECT p.id, p.name, p.name_en, p.sold, p.price, p.photo FROM products p ORDER BY p.sold DESC LIMIT ?`,
    limit
  );
}

export function couriers() { return all('SELECT * FROM couriers ORDER BY status = \'active\' DESC, id'); }
export function campaigns() { return all('SELECT * FROM campaigns ORDER BY started_at DESC'); }

export function reviews(limit = 24, offset = 0) {
  return all(
    `SELECT r.*, p.name, p.name_en, b.name AS buyer, b.name_en AS buyer_en
     FROM reviews r JOIN products p ON p.id = r.product_id JOIN buyers b ON b.id = r.buyer_id
     ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    limit, offset
  );
}
export function avgRating() { return one('SELECT round(avg(rating),2) AS r FROM reviews').r; }

export function teamMembers() {
  return all("SELECT * FROM users WHERE role IN ('admin','staff') ORDER BY role = 'admin' DESC, id");
}
export function userById(id) { return one('SELECT * FROM users WHERE id = ?', id); }
export function emailTaken(email) { return Boolean(one('SELECT id FROM users WHERE lower(email) = lower(?)', email)); }
export function adminCount() { return one("SELECT count(*) AS n FROM users WHERE role = 'admin'").n; }
export function createStaff({ name, nameEn, email, passwordHash, role, jobTitle, jobTitleEn, phone }) {
  const stamp = nowInstant();
  const info = run(
    'INSERT INTO users (name, name_en, email, password_hash, role, job_title, job_title_en, phone, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    name, nameEn || name, email.toLowerCase(), passwordHash, role, jobTitle || '', jobTitleEn || '', phone || '', stamp
  );
  return Number(info.lastInsertRowid);
}
export function deleteStaff(id) { run("DELETE FROM users WHERE id = ? AND role IN ('admin','staff')", id); }

// ---------------------------------------------------------------- buyer side
export function cartFor(buyerId) {
  return all(
    `SELECT ci.id, ci.qty, p.*, v.name AS vendor, v.name_en AS vendor_en
     FROM cart_items ci JOIN products p ON p.id = ci.product_id JOIN vendors v ON v.id = p.vendor_id
     WHERE ci.buyer_id = ? ORDER BY ci.id`,
    buyerId
  );
}

export function addToCart(buyerId, productId, qty = 1) {
  run(
    `INSERT INTO cart_items (buyer_id, product_id, qty) VALUES (?, ?, ?)
     ON CONFLICT(buyer_id, product_id) DO UPDATE SET qty = qty + excluded.qty`,
    buyerId, productId, qty
  );
}
export function setCartQty(buyerId, productId, qty) {
  if (qty <= 0) run('DELETE FROM cart_items WHERE buyer_id = ? AND product_id = ?', buyerId, productId);
  else run('UPDATE cart_items SET qty = ? WHERE buyer_id = ? AND product_id = ?', qty, buyerId, productId);
}
export function removeFromCart(buyerId, productId) {
  run('DELETE FROM cart_items WHERE buyer_id = ? AND product_id = ?', buyerId, productId);
}
export function cartCount(buyerId) { return one('SELECT coalesce(sum(qty),0) AS n FROM cart_items WHERE buyer_id = ?', buyerId).n; }

// Creates one order per vendor, with its line items, from the buyer's cart.
export function checkout(buyerId, buyer) {
  const items = cartFor(buyerId);
  if (!items.length) return [];
  const stamp = nowInstant();
  const byVendor = new Map();
  for (const it of items) {
    if (!byVendor.has(it.vendor_id)) byVendor.set(it.vendor_id, []);
    byVendor.get(it.vendor_id).push(it);
  }
  const created = [];
  const nextId = () => one('SELECT coalesce(max(id),0) + 1 AS n FROM orders').n;
  for (const [vendorId, lines] of byVendor) {
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const shipping = subtotal > 5000 ? 0 : 45;
    const vendor = vendorById(vendorId);
    const commission = Math.round(subtotal * (vendor.commission_rate / 100));
    const id = nextId();
    const code = `SQ-${8100 + id}`;
    run(
      `INSERT INTO orders (id, code, buyer_id, vendor_id, items_count, total, shipping_fee, commission, status, payment, city, city_en, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', 'cod', ?, ?, ?)`,
      id, code, buyerId, vendorId, lines.reduce((s, l) => s + l.qty, 0), subtotal + shipping, shipping, commission, buyer.city || '', buyer.city_en || '', stamp
    );
    for (const l of lines) {
      run('INSERT INTO order_items (order_id, product_id, name, name_en, qty, price) VALUES (?, ?, ?, ?, ?, ?)', id, l.id, l.name, l.name_en || l.name, l.qty, l.price);
      run('UPDATE products SET stock = max(0, stock - ?), sold = sold + ? WHERE id = ?', l.qty, l.qty, l.id);
    }
    run('UPDATE vendors SET balance = balance + ? WHERE id = ?', subtotal - commission, vendorId);
    created.push(code);
  }
  run('DELETE FROM cart_items WHERE buyer_id = ?', buyerId);
  return created;
}

export function buyerOrders(buyerId) {
  return all(
    `SELECT o.*, v.name AS vendor, v.name_en AS vendor_en FROM orders o LEFT JOIN vendors v ON v.id = o.vendor_id
     WHERE o.buyer_id = ? ORDER BY o.created_at DESC, o.id DESC LIMIT 20`,
    buyerId
  );
}

export function vendorStats(vendorId) {
  const sales = one("SELECT coalesce(sum(total),0) AS v FROM orders WHERE vendor_id = ? AND status <> 'cancelled'", vendorId).v;
  const orders = one('SELECT count(*) AS n FROM orders WHERE vendor_id = ?', vendorId).n;
  const products = one('SELECT count(*) AS n FROM products WHERE vendor_id = ?', vendorId).n;
  return { sales, orders, products };
}
