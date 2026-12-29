// Guards against the three ways English mode breaks without anyone noticing:
//   1. a dictionary key short enough to match inside another word
//   2. values (numbers, dates, money, phones) run through the dictionary
//   3. seeded rows with no English, which leaves Arabic on the English page
// Usage: node scripts/check-i18n.mjs [base-url]   (base-url also checks rendered pages)
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const problems = [];
const i18n = readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8');

// 1. Keys are dotted names. Anything short or Arabic-keyed is a substring hazard.
for (const m of i18n.matchAll(/^\s*'([^']+)':\s*\[/gm)) {
  const key = m[1];
  if (/[\u0600-\u06FF]/.test(key)) problems.push(`Arabic dictionary key: ${key}`);
  else if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(key)) problems.push(`Key is not a dotted name: ${key}`);
}
if (/\.replace\(/.test(i18n)) problems.push('i18n.js does a string replace; lookups must be exact keys');

// 3. Every seeded English column is filled.
const db = new DatabaseSync(new URL('../data/souq.db', import.meta.url).pathname);
for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()) {
  const cols = db.prepare(`PRAGMA table_info(${t.name})`).all().map((c) => c.name).filter((c) => c.endsWith('_en'));
  for (const c of cols) {
    const n = db.prepare(`SELECT count(*) AS n FROM ${t.name} WHERE ${c} IS NULL OR trim(${c}) = ''`).get().n;
    if (n) problems.push(`${t.name}.${c} empty on ${n} row(s)`);
  }
}

// 2 + rendered check: the English page must contain no Arabic letters and must
// declare dir="ltr" on <html>. A count of zero Arabic words proves nothing about
// the wording, so the screenshots are still read by eye.
const base = process.argv[2];
if (base) {
  const jar = {};
  const get = async (path, cookie = '') => {
    const r = await fetch(base + path, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
    return { status: r.status, loc: r.headers.get('location') || '', body: await r.text() };
  };
  const login = async (email, password) => {
    const r = await fetch(base + '/login', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password }) });
    const c = (r.headers.getSetCookie?.() || []).map((x) => x.split(';')[0]).join('; ');
    const l = await fetch(base + '/?lang=en', { headers: { cookie: c }, redirect: 'manual' });
    const lc = (l.headers.getSetCookie?.() || []).map((x) => x.split(';')[0]).join('; ');
    return [c, lc].filter(Boolean).join('; ');
  };
  const routes = {
    admin: ['/', '/app', '/app/catalog', '/app/catalog/new', '/app/orders', '/app/vendors', '/app/couriers', '/app/campaigns', '/app/reviews', '/app/team', '/app/team/new', '/app/settings'],
    staff: ['/app', '/app/catalog'],
    customer: ['/m/shop', '/m/shop?view=cart', '/m/shop?view=orders'],
    vendor: ['/m/vendor'],
  };
  const who = { admin: ['admin@souqna.app', 'admin1234'], staff: ['staff@souqna.app', 'staff1234'], customer: ['customer@souqna.app', 'customer1234'], vendor: ['vendor@souqna.app', 'vendor1234'] };
  for (const [role, list] of Object.entries(routes)) {
    const cookie = await login(...who[role]);
    for (const path of list) {
      const { status, body } = await get(path, cookie);
      if (status !== 200) { problems.push(`${role} ${path}: ${status}`); continue; }
      const tag = (body.match(/<html[^>]*>/) || [''])[0];
      if (!/dir="ltr"/.test(tag)) problems.push(`${path}: <html> is not dir="ltr"`);
      const text = body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
      const arabic = (text.match(/[\u0600-\u06FF]+/g) || []).filter((w) => w !== 'عربي');
      if (arabic.length) problems.push(`${path}: ${arabic.length} Arabic token(s), e.g. ${arabic.slice(0, 3).join(' ')}`);
    }
  }
}

if (problems.length) { console.error('FAIL\n' + problems.map((p) => ' - ' + p).join('\n')); process.exit(1); }
console.log('i18n checks passed' + (base ? ' (dictionary, seed, and rendered English pages)' : ' (dictionary and seed)'));
