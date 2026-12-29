import { doc, esc, icon, brandLockup, langSwitch } from '../ui.js';
import { pick } from '../i18n.js';
import { num, money, date } from '../format.js';

function shell({ t, lang, dir, path, children, loggedIn, active, who }) {
  const tabs = [
    ['m.home', 'home', '/m/shop'],
    ['m.catalog', 'grid', '/m/shop?view=catalog'],
    ['m.cart', 'wallet', '/m/shop?view=cart'],
    ['m.orders', 'box', '/m/shop?view=orders'],
  ];
  return doc({ lang, dir, title: t('m.shop'), bodyClass: 'phone-page', body: `<div class="phone">
    <div class="phone-status"><span>9:41</span><span class="phone-sig"><i></i><i></i><i></i><i></i></span></div>
    <div class="phone-head">${brandLockup(lang, { size: 28 })}<span style="margin-inline-start:auto">${langSwitch(t, path)}</span></div>
    ${who ? `<div class="phone-id"><b>${esc(who.name)}</b><span dir="ltr">${esc(who.email)}</span></div>` : ''}
    <div class="phone-body">${children}</div>
    <nav class="phone-tabs">${tabs.map(([k, ic, href]) => `<a class="phone-tab${active === href ? ' on' : ''}" href="${href}">${icon(ic, 18)}<span>${esc(t(k))}</span></a>`).join('')}</nav>
    <div class="phone-note">${esc(t('m.preview'))} · ${esc(loggedIn ? t('top.signed') : t('m.login'))}</div>
  </div>` });
}

export function shopPage({ t, lang, dir, path, user, buyer, products, cart, orders, orderTotal = 0, view, flash, loggedIn }) {
  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  let body;
  if (view === 'cart') {
    body = `
      <div class="phone-hero"><h2>${esc(t('m.cart'))}</h2><p>${esc(t('m.checkout'))}</p><div class="amount">${money(lang, cartTotal)}</div></div>
      ${cart.length ? cart.map((c) => `<div class="phone-card">
        <span class="avatar">${icon('box', 15)}</span>
        <span style="flex:1"><b>${esc(pick(lang, c, 'name'))}</b><small>${money(lang, c.price)} × ${esc(String(c.qty))}</small></span>
        <form method="post" action="/m/shop/remove"><input type="hidden" name="product_id" value="${c.id}" /><button class="chip" type="submit">${esc(t('m.remove'))}</button></form>
      </div>`).join('') : `<div class="phone-card"><span style="flex:1"><small>${esc(t('m.cartEmpty'))}</small></span></div>`}
      ${cart.length ? `<form method="post" action="/m/shop/checkout"><button class="btn btn-block" type="submit">${esc(t('m.checkout'))}</button></form>` : ''}`;
  } else if (view === 'orders') {
    body = `
      <div class="phone-hero"><h2>${esc(t('m.myOrders'))}</h2><p>${esc(pick(lang, buyer, 'name'))}</p><div class="amount">${esc(String(orders.length))}${orderTotal > orders.length ? ` ${esc(t('c.of'))} ${esc(String(orderTotal))}` : ''}</div></div>
      ${orders.length ? orders.slice(0, 6).map((o) => `<div class="phone-card">
        <span class="avatar">${icon('receipt', 15)}</span>
        <span style="flex:1"><b dir="ltr">${esc(o.code)}</b><small>${esc(pick(lang, o, 'vendor'))} · ${esc(date(lang, o.created_at))}</small></span>
        <span class="svc-price">${money(lang, o.total)}</span>
      </div>`).join('') : `<div class="phone-card"><span style="flex:1"><small>${esc(t('ord.none'))}</small></span></div>`}`;
  } else {
    body = `
      <div class="phone-hero">
        <h2>${esc(t('m.greeting'))}, ${esc(pick(lang, buyer, 'name').split(' ')[0])}</h2>
        <p>${esc(pick(lang, buyer, 'city'))}</p>
        <div class="amount">${money(lang, cartTotal)}</div>
        <p>${esc(t('m.cart'))}</p>
      </div>
      <div class="phone-stats">
        <div class="phone-stat"><b>${esc(String(cart.reduce((s, c) => s + c.qty, 0)))}</b><span>${esc(t('m.cart'))}</span></div>
        <div class="phone-stat"><b>${esc(String(orders.length))}</b><span>${esc(t('m.orders'))}</span></div>
        <div class="phone-stat"><b>${esc(String(products.length))}</b><span>${esc(t('m.products'))}</span></div>
      </div>
      <div class="phone-sec-title"><span>${esc(t('m.catalog'))}</span><a href="/m/shop?view=catalog">${esc(t('m.viewAll'))}</a></div>
      ${products.slice(0, 4).map((p) => `<div class="phone-card">
        ${p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:44px;height:44px;border-radius:10px;object-fit:cover" />` : `<span class="avatar">${icon('grid', 15)}</span>`}
        <span style="flex:1"><b>${esc(pick(lang, p, 'name'))}</b><small>${esc(pick(lang, p, 'vendor'))}</small></span>
        <form method="post" action="/m/shop/add"><input type="hidden" name="product_id" value="${p.id}" /><button class="chip" type="submit">${esc(t('m.addToCart'))}</button></form>
      </div>`).join('')}`;
  }
  const who = user ? { name: pick(lang, user, 'name'), email: user.email } : null;
  return shell({ t, lang, dir, path, children: body, loggedIn, who, active: view === 'cart' ? '/m/shop?view=cart' : view === 'orders' ? '/m/shop?view=orders' : '/m/shop' });
}

export function vendorAppPage({ t, lang, dir, path, user, vendor, products, orders, stats, loggedIn }) {
  const who = user ? { name: pick(lang, user, 'name'), email: user.email } : null;
  const children = `
    <div class="phone-hero">
      <h2>${esc(pick(lang, vendor, 'name'))}</h2>
      <p>${esc(pick(lang, vendor, 'category'))} · ${esc(pick(lang, vendor, 'city'))}</p>
      <div class="amount">${money(lang, vendor.balance)}</div>
      <p>${esc(t('m.balance'))}</p>
    </div>
    <div class="phone-stats">
      <div class="phone-stat"><b>${esc(String(stats.products))}</b><span>${esc(t('m.products'))}</span></div>
      <div class="phone-stat"><b>${esc(String(stats.orders))}</b><span>${esc(t('m.orders'))}</span></div>
      <div class="phone-stat"><b>${money(lang, stats.sales)}</b><span>${esc(t('m.sales'))}</span></div>
    </div>
    <div>
      <div class="phone-sec-title"><span>${esc(t('m.myProducts'))}</span><a href="/app/catalog">${esc(t('m.viewAll'))}</a></div>
      ${products.slice(0, 4).map((p) => `<div class="phone-card">
        ${p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:44px;height:44px;border-radius:10px;object-fit:cover" />` : `<span class="avatar">${icon('grid', 15)}</span>`}
        <span style="flex:1"><b>${esc(pick(lang, p, 'name'))}</b><small>${money(lang, p.price)} · ${esc(String(p.stock))} ${esc(t('c.stock'))}</small></span>
      </div>`).join('')}
    </div>
    <div>
      <div class="phone-sec-title"><span>${esc(t('m.orders'))}</span><a href="/app/orders">${esc(t('m.viewAll'))}</a></div>
      ${orders.slice(0, 3).map((o) => `<div class="phone-card">
        <span class="avatar">${icon('receipt', 15)}</span>
        <span style="flex:1"><b dir="ltr">${esc(o.code)}</b><small>${esc(pick(lang, o, 'buyer'))} · ${esc(t('st.' + o.status))}</small></span>
        <span class="svc-price">${money(lang, o.total)}</span>
      </div>`).join('')}
    </div>`;
  return doc({ lang, dir, title: t('m.vendor'), bodyClass: 'phone-page', body: `<div class="phone">
    <div class="phone-status"><span>9:41</span><span class="phone-sig"><i></i><i></i><i></i><i></i></span></div>
    <div class="phone-head">${brandLockup(lang, { size: 28 })}<span style="margin-inline-start:auto">${langSwitch(t, path)}</span></div>
    ${who ? `<div class="phone-id"><b>${esc(who.name)}</b><span dir="ltr">${esc(who.email)}</span></div>` : ''}
    <div class="phone-body">${children}</div>
    <nav class="phone-tabs">${[['m.home', 'home'], ['m.catalog', 'grid'], ['m.orders', 'box'], ['m.profile', 'user']].map(([k, ic], i) => `<a class="phone-tab${i === 0 ? ' on' : ''}" href="/m/vendor">${icon(ic, 18)}<span>${esc(t(k))}</span></a>`).join('')}</nav>
    <div class="phone-note">${esc(t('m.preview'))} · ${esc(loggedIn ? t('top.signed') : t('m.login'))}</div>
  </div>` });
}
