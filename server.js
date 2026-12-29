import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { one, run, getSetting, isSeeded, resetData } from './src/db.js';
import { seed } from './src/seed.js';
import { verifyPassword, hashPassword, signSession, readSession } from './src/auth.js';
import * as q from './src/queries.js';
import { translator, resolveLang, pick } from './src/i18n.js';
import { esc, confirmPage, pager } from './src/ui.js';
import { landingPage } from './src/views/landing.js';
import { errorPage } from './src/views/error.js';
import { refsFor } from './src/constraints.js';
import { loginPage } from './src/views/login.js';
import * as app from './src/views/app.js';
import { shopPage, vendorAppPage } from './src/views/mobile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3200);
if (!isSeeded()) { resetData(); seed(); console.log('seeded demo database'); }

const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8' };

function cookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const currentUser = (req) => {
  const s = readSession(cookies(req.headers.cookie || '').sq_session);
  return s ? one('SELECT * FROM users WHERE id = ?', s.uid) || null : null;
};
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => resolve(new URLSearchParams(raw)));
    req.on('error', reject);
  });
}
const sendHtml = (res, html, status = 200) => { res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); };
const redirect = (res, loc, headers = {}) => { res.writeHead(302, { Location: loc, ...headers }); res.end(); };
function flashUrl(basePath, key, params = {}) {
  const s = new URLSearchParams({ msg: key });
  for (const [k, v] of Object.entries(params)) s.set(k, v);
  return `${basePath}${basePath.includes('?') ? '&' : '?'}${s.toString()}`;
}
function serveStatic(res, pathname) {
  const file = path.join(PUBLIC_DIR, pathname.replace(/^\/+/, ''));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const body = fs.readFileSync(file);
  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache', 'Content-Length': body.length });
  res.end(body);
  return true;
}
const ROLE_HOME = { admin: '/app', staff: '/app', vendor: '/m/vendor', customer: '/m/shop' };
const homeFor = (u) => (!u ? '/login' : ROLE_HOME[u.role] || '/login');
const safeNext = (next) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '');
// The one place that decides whether a request may proceed. Every guarded route
// calls this: no route checks a session on its own, so a new route cannot ship
// with a weaker check than its neighbours.
function allow(res, user, roles, pathname) {
  if (!user) { redirect(res, `/login?next=${encodeURIComponent(pathname)}`); return false; }
  if (roles && !roles.includes(user.role)) { redirect(res, homeFor(user)); return false; }
  return true;
}
const setSession = (u) => `sq_session=${signSession({ uid: u.id, exp: Date.now() + 604800000 })}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
const langCookie = (l) => `lang=${l}; Path=/; SameSite=Lax; Max-Age=31536000`;

const PHOTOS = [
  ['/img/prod-laptop.jpg', 'cat.ph.laptop'], ['/img/prod-laptop-b.jpg', 'cat.ph.laptop2'],
  ['/img/prod-headphones.jpg', 'cat.ph.headphones'], ['/img/prod-headphones-b.jpg', 'cat.ph.headphones2'],
  ['/img/prod-watch.jpg', 'cat.ph.watch'], ['/img/prod-watch-b.jpg', 'cat.ph.watch2'],
  ['/img/prod-sneakers.jpg', 'cat.ph.sneakers'], ['/img/prod-sneakers-b.jpg', 'cat.ph.sneakers2'],
  ['/img/prod-sunglasses.jpg', 'cat.ph.glasses'], ['/img/prod-sunglasses-b.jpg', 'cat.ph.glasses2'],
  ['/img/prod-bag.jpg', 'cat.ph.bag'], ['/img/prod-bag-b.jpg', 'cat.ph.bag2'],
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const lang = resolveLang(url, req.headers.cookie || '');
  const t = translator(lang);
  const dir = t.dir;

  if (url.searchParams.has('lang')) {
    const clean = new URL(url.toString());
    clean.searchParams.delete('lang');
    return redirect(res, encodeURI(clean.pathname + (clean.search || '')), { 'Set-Cookie': langCookie(lang) });
  }
  if (pathname === '/api/health' || pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, products: one('SELECT count(*) AS n FROM products').n }));
    return;
  }
  if (serveStatic(res, pathname)) return;

  const user = currentUser(req);
  const msg = url.searchParams.get('msg') || '';
  const errKey = url.searchParams.get('err') || '';
  const flash = msg ? t(msg, { name: url.searchParams.get('name') || '' }) : '';
  const error = errKey ? t(errKey) : '';
  const buyer = user && user.buyer_id ? one('SELECT * FROM buyers WHERE id = ?', user.buyer_id) : null;

  try {
    if (pathname === '/' && req.method === 'GET') {
      sendHtml(res, landingPage({ t, lang, dir, path: pathname, kpis: q.kpis(), series: q.dailySeries(14), products: q.products({ limit: 24, onlyPublished: true }), categories: q.categories(), vendors: q.vendors().slice(0, 5) }));
      return;
    }
    if (pathname === '/login' && req.method === 'GET') {
      if (user) return redirect(res, homeFor(user));
      sendHtml(res, loginPage({ t, lang, dir, path: pathname, kpis: q.kpis() }));
      return;
    }
    if (pathname === '/login' && req.method === 'POST') {
      const body = await readBody(req);
      const email = String(body.get('email') || '').trim().toLowerCase();
      const found = one('SELECT * FROM users WHERE lower(email) = ?', email);
      if (!found || !verifyPassword(String(body.get('password') || ''), found.password_hash)) {
        sendHtml(res, loginPage({ t, lang, dir, path: pathname, kpis: q.kpis(), error: t('login.bad'), email }), 401);
        return;
      }
      redirect(res, safeNext(url.searchParams.get('next')) || homeFor(found), { 'Set-Cookie': setSession(found) });
      return;
    }
    if (pathname.startsWith('/login/demo/') && req.method === 'GET') {
      const role = pathname.split('/').pop();
      const mail = { admin: 'admin@souqna.app', staff: 'staff@souqna.app', vendor: 'vendor@souqna.app', customer: 'customer@souqna.app' }[role];
      const found = mail ? one('SELECT * FROM users WHERE email = ?', mail) : null;
      if (!found) return redirect(res, '/login');
      const next = url.searchParams.get('next') || '';
      return redirect(res, encodeURI(next.startsWith('/') && !next.startsWith('//') ? next : homeFor(found)), { 'Set-Cookie': setSession(found) });
    }
    if (pathname === '/logout') return redirect(res, '/login', { 'Set-Cookie': 'sq_session=; Path=/; Max-Age=0' });

    if (pathname.startsWith('/m/shop')) {
      if (!allow(res, user, ['customer'], pathname)) return;
      const view = url.searchParams.get('view') || 'home';
      if (pathname === '/m/shop/add' && req.method === 'POST') {
        const body = await readBody(req);
        q.addToCart(buyer.id, Number(body.get('product_id') || 0), 1);
        return redirect(res, flashUrl('/m/shop?view=cart', 'm.added'));
      }
      if (pathname === '/m/shop/remove' && req.method === 'POST') {
        const body = await readBody(req);
        q.removeFromCart(buyer.id, Number(body.get('product_id') || 0));
        return redirect(res, '/m/shop?view=cart');
      }
      if (pathname === '/m/shop/checkout' && req.method === 'POST') {
        const created = q.checkout(buyer.id, buyer);
        return redirect(res, flashUrl('/m/shop?view=orders', created.length ? 'm.ordered' : 'm.cartEmpty'));
      }
      sendHtml(res, shopPage({ t, lang, dir, path: req.url, user, buyer, products: q.products({ limit: 20, onlyPublished: true }), cart: q.cartFor(buyer.id), orders: q.buyerOrders(buyer.id), orderTotal: q.countBuyerOrders(buyer.id), view, flash, loggedIn: Boolean(user) }));
      return;
    }
    if (pathname === '/m/vendor') {
      if (!allow(res, user, ['vendor'], pathname)) return;
      const vendor = q.vendorById(user.vendor_id);
      sendHtml(res, vendorAppPage({ t, lang, dir, path: pathname, user, vendor, products: q.products({ vendor: vendor.id }), orders: q.orders({ vendor: vendor.id, limit: 6 }), stats: q.vendorStats(vendor.id), loggedIn: Boolean(user) }));
      return;
    }

    if (pathname === '/app' || pathname.startsWith('/app/')) {
      if (!allow(res, user, ['admin', 'staff'], pathname)) return;
      const adminOnly = pathname.startsWith('/app/team') || pathname === '/app/settings';
      if (adminOnly && user.role !== 'admin') return redirect(res, '/app?err=' + encodeURIComponent('team.err.role'));
      const baseProps = { t, lang, dir, user, path: req.url, flash, error };

      if (pathname === '/app') {
        sendHtml(res, app.dashboardPage({ ...baseProps, kpis: q.kpis(), series: q.dailySeries(14), top: q.topProducts(5), recent: q.orders({ limit: 6 }), vendors: q.vendors() }));
        return;
      }
      if (pathname === '/app/catalog' && req.method === 'GET') {
        const rawCat = url.searchParams.get('cat');
        const cat = rawCat === null || rawCat === '' ? 0 : Number(rawCat);
        const qq = url.searchParams.get('q') || '';
        const problem = q.filterProblem({ category: cat });
        const pageSize = 60;
        const total = q.countProducts({ q: qq, category: cat });
        const pages = Math.max(1, Math.ceil(total / pageSize));
        const page = Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), pages);
        sendHtml(res, app.catalogPage({ ...baseProps, rows: q.products({ q: qq, category: cat, limit: pageSize, offset: (page - 1) * pageSize }), categories: q.categories(), cat, q: qq,
          total,
          pagerHtml: pager({ t, path: req.url, page, pageSize, total }),
          error: problem ? t('filter.unknown', { value: String(rawCat) }) : error }));
        return;
      }
      if (pathname === '/app/catalog/new' && req.method === 'GET') {
        sendHtml(res, app.productFormPage({ ...baseProps, categories: q.categories(), vendors: q.vendors(), photos: PHOTOS.map(([value, key]) => ({ value, label: t(key) })) }));
        return;
      }
      if (pathname === '/app/catalog' && req.method === 'POST') {
        const body = await readBody(req);
        const values = {
          name: String(body.get('name') || '').trim(),
          name_en: String(body.get('name_en') || '').trim(),
          vendor_id: Number(body.get('vendor_id') || 1),
          category_id: Number(body.get('category_id') || 1),
          price: Number(body.get('price') || 0),
          stock: Number(body.get('stock') || 0),
          photo: String(body.get('photo') || ''),
          description: String(body.get('description') || '').trim(),
        };
        let errKey = '';
        if (!values.name) errKey = 'cat.err.name';
        else if (!(values.price > 0)) errKey = 'cat.err.price';
        else if (!(values.stock >= 0)) errKey = 'cat.err.stock';
        else if (!values.photo) errKey = 'cat.err.photo';
        if (errKey) {
          sendHtml(res, app.productFormPage({ ...baseProps, categories: q.categories(), vendors: q.vendors(), photos: PHOTOS.map(([value, key]) => ({ value, label: t(key) })), values, error: t(errKey) }), 400);
          return;
        }
        q.createProduct({ vendorId: values.vendor_id, categoryId: values.category_id, name: values.name, nameEn: values.name_en, description: values.description, descriptionEn: '', price: values.price, stock: values.stock, photo: values.photo });
        return redirect(res, flashUrl('/app/catalog', 'cat.added', { name: values.name }));
      }
      const delMatch = pathname.match(/^\/app\/catalog\/(\d+)\/delete$/);
      if (delMatch) {
        const product = q.productById(Number(delMatch[1]));
        if (!product) return redirect(res, `/app/catalog?err=` + encodeURIComponent(t('del.notfound')));
        if (req.method === 'GET') {
          sendHtml(res, confirmPage({ t, lang, dir, title: t('cat.title'), name: pick(lang, product, 'name'), action: pathname, backHref: '/app/catalog' }));
          return;
        }
        const del = q.deleteProduct(product.id);
          if (!del.ok) return redirect(res, `/app/catalog?err=` + encodeURIComponent(t('del.blocked', { name: pick(lang, product, 'name'), refs: String(del.refs) })));
        return redirect(res, flashUrl('/app/catalog', 'cat.deleted', { name: pick(lang, product, 'name') }));
      }
      const productMatch = pathname.match(/^\/app\/product\/(\d+)$/);
      if (productMatch) {
        const product = q.productById(Number(productMatch[1]));
        if (!product) return sendHtml(res, errorPage({ t, lang, dir, status: 404, title: t('nf.title'), body: t('nf.sub'), backHref: '/', backLabel: t('nf.back') }), 404);
        sendHtml(res, app.productPage({ ...baseProps, product, reviews: q.productReviews(product.id), reviewTotal: q.countProductReviews(product.id) }));
        return;
      }
      if (pathname === '/app/orders') {
        const orderId = Number(url.searchParams.get('order') || 0);
        const pageSize = 40;
        const total = q.countOrders();
        const pages = Math.max(1, Math.ceil(total / pageSize));
        const page = Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), pages);
        sendHtml(res, app.ordersPage({ ...baseProps, rows: q.orders({ limit: pageSize, offset: (page - 1) * pageSize }), total, pagerHtml: pager({ t, path: req.url, page, pageSize, total }), items: orderId ? q.orderItems(orderId) : [], orderId }));
        return;
      }
      if (pathname === '/app/vendors') { sendHtml(res, app.vendorsPage({ ...baseProps, rows: q.vendors() })); return; }
      if (pathname === '/app/couriers') { sendHtml(res, app.couriersPage({ ...baseProps, rows: q.couriers() })); return; }
      if (pathname === '/app/campaigns') { sendHtml(res, app.campaignsPage({ ...baseProps, rows: q.campaigns() })); return; }
      if (pathname === '/app/reviews') {
        const pageSize = 20;
        const total = q.countReviews();
        const pages = Math.max(1, Math.ceil(total / pageSize));
        const page = Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), pages);
        sendHtml(res, app.reviewsPage({ ...baseProps, rows: q.reviews(pageSize, (page - 1) * pageSize), total, avg: q.avgRating(), pagerHtml: pager({ t, path: req.url, page, pageSize, total }) }));
        return;
      }

      if (pathname === '/app/team' && req.method === 'GET') { sendHtml(res, app.teamPage({ ...baseProps, rows: q.teamMembers() })); return; }
      if (pathname === '/app/team/new' && req.method === 'GET') { sendHtml(res, app.teamFormPage({ ...baseProps })); return; }
      if (pathname === '/app/team' && req.method === 'POST') {
        const body = await readBody(req);
        const values = {
          name: String(body.get('name') || '').trim(),
          name_en: String(body.get('name_en') || '').trim(),
          email: String(body.get('email') || '').trim().toLowerCase(),
          password: String(body.get('password') || ''),
          role: String(body.get('role') || 'staff'),
          phone: String(body.get('phone') || '').trim(),
        };
        let errKey = '';
        if (!values.name) errKey = 'team.err.name';
        else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) errKey = 'team.err.email';
        else if (q.emailTaken(values.email)) errKey = 'team.err.email.taken';
        else if (values.password.length < 8) errKey = 'team.err.password';
        else if (!['admin', 'staff'].includes(values.role)) errKey = 'team.err.role';
        if (errKey) {
          sendHtml(res, app.teamFormPage({ ...baseProps, values, error: t(errKey) }), 400);
          return;
        }
        q.createStaff({ name: values.name, nameEn: values.name_en, email: values.email, passwordHash: hashPassword(values.password), role: values.role, phone: values.phone, jobTitle: values.role === 'admin' ? 'مدير' : 'تشغيل', jobTitleEn: values.role === 'admin' ? 'Admin' : 'Operations' });
        return redirect(res, flashUrl('/app/team', 'team.added', { name: values.name }));
      }
      const delTeam = pathname.match(/^\/app\/team\/(\d+)\/delete$/);
      if (delTeam) {
        const target = q.userById(Number(delTeam[1]));
        if (!target) return redirect(res, '/app/team');
        let blockKey = '';
        if (Number(target.id) === Number(user.id)) blockKey = 'team.err.self';
        else if (target.role === 'admin' && q.adminCount() <= 1) blockKey = 'team.err.last';
        if (blockKey) return redirect(res, '/app/team?err=' + encodeURIComponent(blockKey));
        if (req.method === 'GET') {
          sendHtml(res, confirmPage({ t, lang, dir, title: t('team.title'), name: pick(lang, target, 'name'), action: pathname, backHref: '/app/team' }));
          return;
        }
        q.deleteStaff(target.id);
        return redirect(res, flashUrl('/app/team', 'team.deleted', { name: pick(lang, target, 'name') }));
      }
      if (pathname === '/app/settings') {
        const set = (k, v) => run('INSERT INTO settings (key, value, value_en) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, String(v), String(v));
        if (req.method === 'POST') {
          const body = await readBody(req);
          set('commission_rate', body.get('commission_rate') || '8');
          set('support_phone', body.get('support_phone') || '');
          set('support_email', body.get('support_email') || '');
          return redirect(res, flashUrl('/app/settings', 'set.saved'));
        }
        sendHtml(res, app.settingsPage({ ...baseProps, kpis: q.kpis(), settings: { commission_rate: getSetting('commission_rate', '8'), support_phone: getSetting('support_phone'), support_email: getSetting('support_email') } }));
        return;
      }
      sendHtml(res, errorPage({ t, lang, dir, status: 404, title: t('nf.title'), body: t('nf.sub'), backHref: '/', backLabel: t('nf.back') }), 404);
      return;
    }
    sendHtml(res, errorPage({ t, lang, dir, status: 404, title: t('nf.title'), body: t('nf.sub'), backHref: '/', backLabel: t('nf.back') }), 404);
  } catch (e) {
    // Logged, never printed: a database message is not a sentence a person can act on.
    console.error(e);
    const raw = String((e && e.message) || '');
    const lang2 = (() => { try { return resolveLang(url, req.headers.cookie || ''); } catch { return 'ar'; } })();
    const t2 = translator(lang2);
    const dir2 = lang2 === 'en' ? 'ltr' : 'rtl';
    const ROUTE_TABLES = { 'catalog': 'products', 'team': 'users', 'vendors': 'vendors' };
    const delMatch2 = pathname.match(/^\/app\/([a-z-]+)\/(\d+)\/delete$/);
    const linked = delMatch2 && ROUTE_TABLES[delMatch2[1]]
      ? refsFor(ROUTE_TABLES[delMatch2[1]], Number(delMatch2[2]))
      : [];
    const constraint = /constraint failed|FOREIGN KEY/i.test(raw);
    if (constraint) {
      const status = 409;
      const body = linked.length
        ? errorPage({ t: t2, lang: lang2, dir: dir2, status, title: t2('err.linked.title'), body: t2('err.linked.body'), refs: linked, backHref: '/app' })
        : errorPage({ t: t2, lang: lang2, dir: dir2, status, title: t2('err.conflict.title'), body: t2('err.conflict.body'), backHref: '/app' });
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(body);
      return;
    }
    const body = errorPage({ t: t2, lang: lang2, dir: dir2, status: 500, backHref: '/' });
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  }
});

// A process that dies without a log line tells the next person nothing. Node
// treats an unhandled rejection as fatal by default, so a single rejected
// promise inside a route can take the whole service down with a silent exit.
// These log the reason and keep the process up; the request that caused it
// still gets its own error page from the route handler.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason && (reason.stack || reason.message || reason));
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err && (err.stack || err.message || err));
});

server.listen(PORT, () => console.log(`Souqna on http://localhost:${PORT}`));
