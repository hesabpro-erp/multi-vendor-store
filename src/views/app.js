import { appShell, pageHead, card, table, kpi, badge, field, esc, icon, statBar } from '../ui.js';
import { pick } from '../i18n.js';
import { num, dec, money, date, dateTime, dayMonth } from '../format.js';

const td = (label, content, cls = '') => `<td data-label="${esc(label)}" class="${cls}">${content}</td>`;
const base = ({ t, lang, dir, user, path }) => ({ t, lang, dir, user, path });

export function dashboardPage({ t, lang, dir, user, path, kpis, series, top, recent, vendors, flash, error }) {
  const content = `
    <div class="page-head"><div><p class="page-sub">${esc(t('ov.sub'))}</p></div><div class="page-actions">
      <a class="btn btn-outline btn-sm" href="/app/catalog">${icon('grid', 16)} ${esc(t('side.catalog'))}</a>
      <a class="btn btn-sm" href="/app/catalog/new">${icon('plus', 16)} ${esc(t('cat.new'))}</a>
    </div></div>
    <div class="kpi-grid">
      ${kpi({ label: t('ov.kpi.gmv'), value: lang === 'en' ? `EGP\u00A0${num(kpis.gmv)}` : `${num(kpis.gmv)}\u00A0${t('c.currency')}`, iconName: 'cash' })}
      ${kpi({ label: t('ov.kpi.orders'), value: num(kpis.today), iconName: 'box' })}
      ${kpi({ label: t('ov.kpi.commission'), value: lang === 'en' ? `EGP\u00A0${num(kpis.commission)}` : `${num(kpis.commission)}\u00A0${t('c.currency')}`, iconName: 'chart' })}
      ${kpi({ label: t('ov.kpi.products'), value: num(kpis.products), iconName: 'grid' })}
      ${kpi({ label: t('ov.kpi.vendors'), value: num(kpis.vendors), iconName: 'briefcase' })}
    </div>
    <div class="grid-2 balanced">
      ${card({ title: t('ov.chart.title'), sub: t('ov.chart.note'), body: `<div class="card-body">${statBar(lang, series, t)}</div>` })}
      ${card({ title: t('ov.top'), body: `<div class="card-body top-list">
        ${top.map((p) => `<div class="top-row"><span class="top-name">${esc(pick(lang, p, 'name'))}</span>
          <span class="top-meta">${esc(String(p.sold))} ${esc(t('c.sold'))} · ${money(lang, p.price)} ${esc(t('c.each'))}</span></div>`).join('')}
      </div>` })}
    </div>
    ${card({ title: t('ov.recent'), actions: `<a class="btn btn-outline btn-sm" href="/app/orders">${esc(t('side.orders'))}</a>`,
      body: table({ t, head: [{ label: t('c.order') }, { label: t('c.product') }, { label: t('c.vendor') }, { label: t('c.buyer') }, { label: t('c.total'), align: 'end' }, { label: t('c.status') }],
        rows: recent.map((o) => `<tr>
          ${td(t('c.order'), `<span class="cell-strong" dir="ltr">${esc(o.code)}</span><div class="cell-sub">${esc(dateTime(lang, o.created_at))}</div>`)}
          ${td(t('c.product'), esc(`${o.items_count} × ${pick(lang, o, 'item_name')}`))}
          ${td(t('c.vendor'), esc(pick(lang, o, 'vendor')))}
          ${td(t('c.buyer'), esc(pick(lang, o, 'buyer')))}
          ${td(t('c.total'), money(lang, o.total), 'ta-end')}
          ${td(t('c.status'), badge(t, o.status))}
        </tr>`) }) })}
    ${card({ title: t('ov.vendors'), body: table({ t, head: [{ label: t('c.vendor') }, { label: t('ven.col.products'), align: 'end' }, { label: t('ven.col.orders'), align: 'end' }, { label: t('ven.col.commission') }, { label: t('ven.col.balance'), align: 'end' }, { label: t('c.status') }],
      rows: vendors.map((v) => `<tr>
        ${td(t('c.vendor'), `<span class="cell-strong">${esc(pick(lang, v, 'name'))}</span><div class="cell-sub">${esc(pick(lang, v, 'city'))}</div>`)}
        ${td(t('ven.col.products'), esc(String(v.products)), 'ta-end')}
        ${td(t('ven.col.orders'), esc(String(v.orders)), 'ta-end')}
        ${td(t('ven.col.commission'), esc(`${v.commission_rate}%`))}
        ${td(t('ven.col.balance'), money(lang, v.balance), 'ta-end')}
        ${td(t('c.status'), badge(t, v.status))}
      </tr>`) }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('ov.title'), subtitle: t('ov.sub'), content, flash, error, active: '/app' });
}

// One row is a product, not "1 products": the singular is its own key.
// The unit word agrees with the number, and Arabic does not agree the way
// English does: one, two, three to ten, then the plain singular from eleven up.
const noun = (t, n, base) => {
  const v = Number(n) || 0;
  const form = t.lang === 'en' ? (v === 1 ? 'one' : 'other') : (v === 1 ? 'one' : v === 2 ? 'two' : (v >= 3 && v <= 10 ? 'few' : 'other'));
  return t(`${base}.${form}`);
};

export function catalogPage({ t, lang, dir, user, path, rows, categories, cat, q, total, pagerHtml = '', flash, error }) {
  // A capped list says so: "60 of 375 products" when the limit cuts the result
  // short, plain "375 products" when it does not.
  const countLine = rows.length < total ? `${num(rows.length)} ${t('c.of')} ${num(total)} ${noun(t, total, 'cat.count')}` : `${num(total)} ${noun(t, total, 'cat.count')}`;
  const content = `
    ${pageHead({ t, title: t('cat.title'), sub: '', actions: `<a class="btn btn-sm" href="/app/catalog/new">${icon('plus', 16)} ${esc(t('cat.new'))}</a>` })}
    ${card({ title: t('cat.title'), sub: countLine,
      actions: `<form class="searchbar" method="get" action="/app/catalog">
        <input type="search" name="q" value="${esc(q)}" placeholder="${esc(t('cat.search'))}" />
        <select name="cat">${[{ value: 0, label: t('c.all') }, ...categories.map((c) => ({ value: c.id, label: pick(lang, c, 'name') }))].map((o) => `<option value="${o.value}"${Number(o.value) === Number(cat) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
        <button class="btn btn-outline btn-sm" type="submit">${icon('filter', 15)} ${esc(t('c.filter'))}</button></form>`,
      body: table({ t, pager: pagerHtml,
        head: [{ label: t('c.product') }, { label: t('c.vendor') }, { label: t('c.category') }, { label: t('c.price'), align: 'end' }, { label: t('c.stock'), align: 'end' }, { label: t('c.sold'), align: 'end' }, { label: t('c.status') }, { label: t('c.actions'), align: 'end' }],
        rows: rows.map((p) => `<tr>
          ${td(t('c.product'), `<div class="cell-course">${p.photo ? `<img class="thumb" src="${esc(p.photo)}" alt="" loading="lazy" />` : ''}<span><span class="cell-strong">${esc(pick(lang, p, 'name'))}</span></span></div>`)}
          ${td(t('c.vendor'), esc(pick(lang, p, 'vendor')))}
          ${td(t('c.category'), esc(pick(lang, p, 'category')))}
          ${td(t('c.price'), money(lang, p.price), 'ta-end')}
          ${td(t('c.stock'), esc(String(p.stock)), 'ta-end')}
          ${td(t('c.sold'), esc(String(p.sold)), 'ta-end')}
          ${td(t('c.status'), badge(t, p.status))}
          ${td(t('c.actions'), `<div class="row-actions">
            <a class="btn btn-outline btn-sm" href="/app/product/${p.id}">${esc(t('cat.detail'))}</a>
            <a class="btn btn-outline btn-sm btn-icon" href="/app/catalog/${p.id}/delete" aria-label="${esc(t('c.delete'))}">${icon('trash', 15)}</a>
          </div>`, 'ta-end')}
        </tr>`) }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('cat.title'), subtitle: countLine, content, flash, error, active: '/app/catalog' });
}

export function productFormPage({ t, lang, dir, user, path, categories, vendors, photos, values = {}, error }) {
  const content = `
    ${pageHead({ t, title: t('cat.form.title'), sub: t('cat.form.sub'), actions: `<a class="btn btn-outline btn-sm" href="/app/catalog">${icon('arrow', 15).replace('class="i"', 'class="i i-back"')} ${esc(t('c.back'))}</a>` })}
    ${card({ title: t('cat.form.title'), body: `<div class="card-body"><form method="post" action="/app/catalog">
      <div class="form-grid">
        ${field({ t, label: t('cat.form.name'), name: 'name', value: values.name || '', required: true })}
        ${field({ t, label: t('cat.form.name_en'), name: 'name_en', value: values.name_en || '', ltr: true, hint: t('cat.form.name_en.hint') })}
        ${field({ t, label: t('cat.form.vendor'), name: 'vendor_id', value: values.vendor_id || (vendors[0] && vendors[0].id), options: vendors.map((v) => ({ value: v.id, label: pick(lang, v, 'name') })) })}
        ${field({ t, label: t('cat.form.cat'), name: 'category_id', value: values.category_id || (categories[0] && categories[0].id), options: categories.map((c) => ({ value: c.id, label: pick(lang, c, 'name') })) })}
        ${field({ t, label: t('cat.form.price'), name: 'price', type: 'number', value: values.price || '', required: true, min: '1' })}
        ${field({ t, label: t('cat.form.stock'), name: 'stock', type: 'number', value: values.stock || 10, required: true, min: '0' })}
        ${field({ t, label: t('cat.form.photo'), name: 'photo', value: values.photo || photos[0].value, options: photos.map((p) => ({ value: p.value, label: p.label })) })}
        <div class="span-2">${field({ t, label: t('cat.form.desc'), name: 'description', textarea: true, value: values.description || '' })}</div>
      </div>
      <div class="form-actions"><button class="btn" type="submit">${icon('check', 16)} ${esc(t('c.save'))}</button><a class="btn btn-outline" href="/app/catalog">${esc(t('c.cancel'))}</a></div>
    </form></div>` })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('cat.form.title'), content, error, active: '/app/catalog' });
}

export function productPage({ t, lang, dir, user, path, product, reviews, reviewTotal = 0 }) {
  const content = `
    ${pageHead({ t, title: pick(lang, product, 'name'), sub: `${pick(lang, product, 'vendor')} · ${pick(lang, product, 'category')}`,
      actions: `<a class="btn btn-outline btn-sm" href="/app/catalog">${icon('arrow', 15).replace('class="i"', 'class="i i-back"')} ${esc(t('c.back'))}</a>
        <a class="btn btn-outline btn-sm" href="/app/catalog/${product.id}/delete">${icon('trash', 15)} ${esc(t('c.delete'))}</a>` })}
    <div class="detail-grid">
      ${card({ title: t('cat.detail'), body: `<div class="card-body">
        ${product.photo ? `<img class="course-hero" src="${esc(product.photo)}" alt="${esc(pick(lang, product, 'name'))}" />` : ''}
        <div class="meta-list">
          <div class="meta-row"><span>${esc(t('c.price'))}</span><b>${money(lang, product.price)}</b></div>
          <div class="meta-row"><span>${esc(t('c.stock'))}</span><b>${esc(String(product.stock))}</b></div>
          <div class="meta-row"><span>${esc(t('c.sold'))}</span><b>${esc(String(product.sold))}</b></div>
          <div class="meta-row"><span>${esc(t('c.rating'))}</span><b>${product.rating > 0 ? `${icon('star', 13)} ${esc(dec(product.rating))}` : esc(t('rv.new'))}</b></div>
        </div>
        <p class="cell-sub" style="margin-top:12px">${esc(pick(lang, product, 'description'))}</p>
      </div>` })}
      ${card({ title: t('cat.reviews'), sub: reviews.length < reviewTotal ? `${num(reviews.length)} ${t('c.of')} ${num(reviewTotal)} ${noun(t, reviewTotal, 'rv.count')}` : `${num(reviewTotal)} ${noun(t, reviewTotal, 'rv.count')}`, body: reviews.length ? `<div class="card-body" style="display:grid;gap:12px">${reviews.map((r) => `<div><b>${esc(pick(lang, r, 'buyer'))}</b> <span class="svc-rate">${icon('star', 12)} ${esc(String(r.rating))}</span><p class="cell-sub">${esc(pick(lang, r, 'body'))}</p></div>`).join('')}</div>` : `<div class="empty">${icon('star', 22)}<p>${esc(t('rv.none'))}</p></div>` })}
    </div>`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('cat.detail'), content, active: '/app/catalog' });
}

export function ordersPage({ t, lang, dir, user, path, rows, items, orderId, total = 0, pagerHtml = '', flash, error }) {
  const current = rows.find((o) => Number(o.id) === Number(orderId));
  const countLine = rows.length < total ? `${num(rows.length)} ${t('c.of')} ${num(total)} ${noun(t, total, 'ord.count')}` : `${num(total)} ${noun(t, total, 'ord.count')}`;
  const content = `
    ${pageHead({ t, title: t('ord.title'), sub: countLine })}
    ${card({ title: t('ord.title'), body: table({ t, pager: pagerHtml,
      head: [{ label: t('c.order') }, { label: t('c.buyer') }, { label: t('c.vendor') }, { label: t('ord.col.items'), align: 'end' }, { label: t('c.total'), align: 'end' }, { label: t('ord.col.payment') }, { label: t('c.status') }, { label: t('c.actions'), align: 'end' }],
      rows: rows.map((o) => `<tr>
        ${td(t('c.order'), `<a class="cell-strong" href="/app/orders?order=${o.id}" dir="ltr">${esc(o.code)}</a><div class="cell-sub">${esc(dateTime(lang, o.created_at))}</div>`)}
        ${td(t('c.buyer'), esc(pick(lang, o, 'buyer')))}
        ${td(t('c.vendor'), esc(pick(lang, o, 'vendor')))}
        ${td(t('ord.col.items'), esc(String(o.items_count)), 'ta-end')}
        ${td(t('c.total'), money(lang, o.total), 'ta-end')}
        ${td(t('ord.col.payment'), esc(t('pay.' + o.payment)))}
        ${td(t('c.status'), badge(t, o.status))}
        ${td(t('c.actions'), `<a class="btn btn-outline btn-sm" href="/app/orders?order=${o.id}">${esc(t('ord.items'))}</a>`, 'ta-end')}
      </tr>`),
      empty: `<div class="empty">${icon('box', 22)}<p>${esc(t('ord.none'))}</p></div>` }) })}
    ${current ? card({ title: `${t('ord.items')} · ${current.code}`, sub: `${pick(lang, current, 'buyer')} · ${pick(lang, current, 'vendor')}`,
      body: table({ t, head: [{ label: t('c.product') }, { label: t('c.qty'), align: 'end' }, { label: t('c.price'), align: 'end' }, { label: t('c.total'), align: 'end' }],
        rows: items.map((it) => `<tr>
          ${td(t('c.product'), esc(pick(lang, it, 'name')))}
          ${td(t('c.qty'), esc(String(it.qty)), 'ta-end')}
          ${td(t('c.price'), money(lang, it.price), 'ta-end')}
          ${td(t('c.total'), money(lang, it.price * it.qty), 'ta-end')}
        </tr>`) }) }) : ''}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('ord.title'), subtitle: countLine, content, flash, error, active: '/app/orders' });
}

export function vendorsPage({ t, lang, dir, user, path, rows, flash, error }) {
  const content = `${pageHead({ t, title: t('ven.title'), sub: t('ven.sub') })}
    ${card({ title: t('ven.title'), body: table({ t,
      head: [{ label: t('c.vendor') }, { label: t('c.city') }, { label: t('c.category') }, { label: t('ven.col.rating') }, { label: t('ven.col.products'), align: 'end' }, { label: t('ven.col.orders'), align: 'end' }, { label: t('ven.col.balance'), align: 'end' }, { label: t('c.status') }],
      rows: rows.map((v) => `<tr>
        ${td(t('c.vendor'), `<span class="cell-strong">${esc(pick(lang, v, 'name'))}</span><div class="cell-sub">${esc(pick(lang, v, 'owner_name'))}</div>`)}
        ${td(t('c.city'), esc(pick(lang, v, 'city')))}
        ${td(t('c.category'), esc(pick(lang, v, 'category')))}
        ${td(t('ven.col.rating'), `<span class="svc-rate">${icon('star', 13)} ${esc(dec(v.rating))}</span>`)}
        ${td(t('ven.col.products'), esc(String(v.products)), 'ta-end')}
        ${td(t('ven.col.orders'), esc(String(v.orders)), 'ta-end')}
        ${td(t('ven.col.balance'), money(lang, v.balance), 'ta-end')}
        ${td(t('c.status'), badge(t, v.status))}
      </tr>`),
      empty: `<div class="empty">${icon('briefcase', 22)}<p>${esc(t('ven.none'))}</p></div>` }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('ven.title'), subtitle: t('ven.sub'), content, flash, error, active: '/app/vendors' });
}

export function couriersPage({ t, lang, dir, user, path, rows, flash, error }) {
  const content = `${pageHead({ t, title: t('cou.title'), sub: t('cou.sub') })}
    ${card({ title: t('cou.title'), body: table({ t,
      head: [{ label: t('c.name') }, { label: t('c.phone') }, { label: t('cou.col.zone') }, { label: t('cou.col.today'), align: 'end' }, { label: t('c.status') }],
      rows: rows.map((c) => `<tr>
        ${td(t('c.name'), esc(pick(lang, c, 'name')))}
        ${td(t('c.phone'), `<span dir="ltr">${esc(c.phone)}</span>`)}
        ${td(t('cou.col.zone'), esc(pick(lang, c, 'zone')))}
        ${td(t('cou.col.today'), esc(String(c.deliveries_today)), 'ta-end')}
        ${td(t('c.status'), badge(t, c.status))}
      </tr>`) }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('cou.title'), subtitle: t('cou.sub'), content, flash, error, active: '/app/couriers' });
}

export function campaignsPage({ t, lang, dir, user, path, rows, flash, error }) {
  const content = `${pageHead({ t, title: t('cmp.title'), sub: t('cmp.sub') })}
    ${card({ title: t('cmp.title'), body: table({ t,
      head: [{ label: t('c.title') }, { label: t('cmp.col.channel') }, { label: t('cmp.col.budget'), align: 'end' }, { label: t('cmp.col.spend'), align: 'end' }, { label: t('cmp.col.clicks'), align: 'end' }, { label: t('cmp.col.orders'), align: 'end' }, { label: t('c.status') }],
      rows: rows.map((c) => `<tr>
        ${td(t('c.title'), `<span class="cell-strong">${esc(pick(lang, c, 'name'))}</span><div class="cell-sub">${esc(date(lang, c.started_at))}</div>`)}
        ${td(t('cmp.col.channel'), esc(pick(lang, c, 'channel')))}
        ${td(t('cmp.col.budget'), money(lang, c.budget), 'ta-end')}
        ${td(t('cmp.col.spend'), money(lang, c.spend), 'ta-end')}
        ${td(t('cmp.col.clicks'), esc(num(c.clicks)), 'ta-end')}
        ${td(t('cmp.col.orders'), esc(num(c.orders)), 'ta-end')}
        ${td(t('c.status'), badge(t, c.status))}
      </tr>`) }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('cmp.title'), subtitle: t('cmp.sub'), content, flash, error, active: '/app/campaigns' });
}

export function reviewsPage({ t, lang, dir, user, path, rows, total = 0, avg, pagerHtml = '', flash, error }) {
  const countLine = rows.length < total ? `${num(rows.length)} ${t('c.of')} ${num(total)} ${noun(t, total, 'rv.count')}` : `${num(total)} ${noun(t, total, 'rv.count')}`;
  const content = `${pageHead({ t, title: t('rv.title'), sub: countLine })}
    <div class="grid-2">
      ${card({ title: t('rv.title'), body: table({ t, pager: pagerHtml,
        head: [{ label: t('c.product') }, { label: t('c.buyer') }, { label: t('c.review') }, { label: t('c.date') }],
        rows: rows.map((r) => `<tr>
          ${td(t('c.product'), esc(pick(lang, r, 'name')))}
          ${td(t('c.buyer'), esc(pick(lang, r, 'buyer')))}
          ${td(t('c.review'), `<span class="svc-rate">${icon('star', 12)} ${esc(String(r.rating))}</span> ${esc(pick(lang, r, 'body'))}`)}
          ${td(t('c.date'), esc(date(lang, r.created_at)))}
        </tr>`),
        empty: `<div class="empty">${icon('star', 22)}<p>${esc(t('rv.none'))}</p></div>` }) })}
      ${card({ title: t('rv.avg'), body: `<div class="card-body meta-list"><div class="meta-row"><span>${esc(t('rv.avg'))}</span><b>${esc(dec(avg))}</b></div></div>` })}
    </div>`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('rv.title'), subtitle: countLine, content, flash, error, active: '/app/reviews' });
}

export function teamPage({ t, lang, dir, user, path, rows, flash, error }) {
  const content = `${pageHead({ t, title: t('team.title'), sub: '', actions: `<a class="btn btn-sm" href="/app/team/new">${icon('plus', 16)} ${esc(t('team.new'))}</a>` })}
    ${card({ title: t('team.title'), sub: t('team.sub'), body: table({ t,
      head: [{ label: t('c.name') }, { label: t('c.email') }, { label: t('c.role') }, { label: t('c.phone') }, { label: t('c.date') }, { label: t('c.actions'), align: 'end' }],
      rows: rows.map((u) => {
        const self = Number(u.id) === Number(user.id);
        return `<tr>
          ${td(t('c.name'), `<span class="cell-strong">${esc(pick(lang, u, 'name'))}</span>${self ? ` <span class="badge badge-info">${esc(t('team.you'))}</span>` : ''}<div class="cell-sub">${esc(pick(lang, u, 'job_title'))}</div>`)}
          ${td(t('c.email'), `<span dir="ltr">${esc(u.email)}</span>`)}
          ${td(t('c.role'), `<span class="badge ${u.role === 'admin' ? 'badge-info' : 'badge-muted'}">${esc(t('role.' + u.role))}</span>`)}
          ${td(t('c.phone'), `<span dir="ltr">${esc(u.phone || '—')}</span>`)}
          ${td(t('c.date'), esc(date(lang, u.created_at)))}
          ${td(t('c.actions'), self ? `<span class="cell-sub">${esc(t('team.you'))}</span>` : `<div class="row-actions"><a class="btn btn-outline btn-sm btn-icon" href="/app/team/${u.id}/delete" aria-label="${esc(t('c.delete'))}">${icon('trash', 15)}</a></div>`, 'ta-end')}
        </tr>`;
      }),
      empty: `<div class="empty">${icon('users', 22)}<p>${esc(t('c.none'))}</p></div>` }) })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('team.title'), subtitle: t('team.sub'), content, flash, error, active: '/app/team' });
}

export function teamFormPage({ t, lang, dir, user, path, values = {}, error }) {
  const roles = [{ value: 'admin', label: t('role.admin') }, { value: 'staff', label: t('role.staff') }];
  const content = `${pageHead({ t, title: t('team.form.title'), sub: t('team.form.sub'), actions: `<a class="btn btn-outline btn-sm" href="/app/team">${icon('arrow', 15).replace('class="i"', 'class="i i-back"')} ${esc(t('c.back'))}</a>` })}
    ${card({ title: t('team.form.title'), body: `<div class="card-body"><form method="post" action="/app/team">
      <div class="form-grid">
        ${field({ t, label: t('team.form.name'), name: 'name', value: values.name || '', required: true })}
        ${field({ t, label: t('cat.form.name_en'), name: 'name_en', value: values.name_en || '', ltr: true, hint: t('cat.form.name_en.hint') })}
        ${field({ t, label: t('c.email'), name: 'email', type: 'email', value: values.email || '', required: true, ltr: true })}
        ${field({ t, label: t('team.form.password'), name: 'password', type: 'password', required: true, ltr: true, hint: t('team.form.password.hint') })}
        ${field({ t, label: t('team.form.role'), name: 'role', value: values.role || 'staff', options: roles })}
        ${field({ t, label: t('c.phone'), name: 'phone', value: values.phone || '', ltr: true })}
      </div>
      <div class="form-actions"><button class="btn" type="submit">${icon('check', 16)} ${esc(t('c.save'))}</button><a class="btn btn-outline" href="/app/team">${esc(t('c.cancel'))}</a></div>
    </form></div>` })}`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('team.form.title'), content, error, active: '/app/team' });
}

export function settingsPage({ t, lang, dir, user, path, settings, kpis, flash, error }) {
  const content = `${pageHead({ t, title: t('set.title'), sub: t('set.sub') })}
    <div class="grid-2">
      ${card({ title: t('set.title'), body: `<div class="card-body"><form method="post" action="/app/settings">
        ${field({ t, label: t('set.commission'), name: 'commission_rate', type: 'number', value: settings.commission_rate, min: '0' })}
        ${field({ t, label: t('set.phone'), name: 'support_phone', value: settings.support_phone, ltr: true })}
        ${field({ t, label: t('set.email'), name: 'support_email', value: settings.support_email, ltr: true })}
        <div class="form-actions"><button class="btn" type="submit">${icon('check', 16)} ${esc(t('c.save'))}</button></div>
      </form></div>` })}
      ${card({ title: t('ov.title'), body: `<div class="card-body meta-list">
        <div class="meta-row"><span>${esc(t('ov.kpi.gmv'))}</span><b>${money(lang, kpis.gmv)}</b></div>
        <div class="meta-row"><span>${esc(t('ov.kpi.commission'))}</span><b>${money(lang, kpis.commission)}</b></div>
        <div class="meta-row"><span>${esc(t('ov.kpi.products'))}</span><b>${esc(num(kpis.products))}</b></div>
        <div class="meta-row"><span>${esc(t('ov.kpi.vendors'))}</span><b>${esc(num(kpis.vendors))}</b></div>
      </div>` })}
    </div>`;
  return appShell({ ...base({ t, lang, dir, user, path }), title: t('set.title'), subtitle: t('set.sub'), content, flash, error, active: '/app/settings' });
}
