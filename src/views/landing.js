import { doc, esc, icon, catIcon, brandLockup, langSwitch } from '../ui.js';
import { getSetting, getSettingEn } from '../db.js';
import { pick } from '../i18n.js';
import { num, dec, money, dayMonth } from '../format.js';

function nav({ t, lang, path }) {
  return `<header class="nav"><div class="nav-inner">
    <a href="/">${brandLockup(lang, { size: 34 })}</a>
    <nav class="nav-links"><a href="/">${esc(t('nav.home'))}</a><a href="/#catalog">${esc(t('nav.catalog'))}</a><a href="/#vendors">${esc(t('nav.vendors'))}</a></nav>
    <div class="nav-actions">${langSwitch(t, path)}<a class="btn btn-sm" href="/login">${esc(t('nav.login'))}</a></div>
  </div></header>`;
}

function footer({ t, lang }) {
  const phone = lang === 'en' ? getSettingEn('support_phone') : getSetting('support_phone');
  const email = getSetting('support_email');
  const note = lang === 'en' ? getSettingEn('footer_note') : getSetting('footer_note');
  return `<footer class="footer"><div class="footer-inner">
    <div><a href="/">${brandLockup(lang, { size: 36, light: true, tag: true })}</a><p>${esc(t('brand.tagline'))}</p>
      <div class="footer-badges"><span>${icon('check', 14)} ${esc(t('home.proof.1'))}</span><span>${icon('check', 14)} ${esc(t('home.proof.2'))}</span></div></div>
    <div><h4>${esc(t('footer.platform'))}</h4><ul><li><a href="/#catalog">${esc(t('nav.catalog'))}</a></li><li><a href="/#vendors">${esc(t('nav.vendors'))}</a></li><li><a href="/login">${esc(t('nav.login'))}</a></li></ul></div>
    <div><h4>${esc(t('footer.support'))}</h4><ul><li dir="ltr">${esc(phone)}</li><li dir="ltr">${esc(email)}</li><li>${esc(t('footer.help'))}</li></ul></div>
    <div><h4>${esc(t('footer.legal'))}</h4><ul><li>${esc(t('footer.terms'))}</li><li>${esc(t('footer.privacy'))}</li></ul></div>
  </div>
  <div class="footer-note"><span>© 2026 ${esc(t('brand.name'))} · ${esc(t('footer.rights'))}</span><span>${esc(note)}</span></div></footer>`;
}

export function landingPage({ t, lang, dir, path, kpis, series, products, categories, vendors }) {
  const max = Math.max(...series.map((s) => s.orders), 1);
  const s12 = series.slice(-12);
  const bars = `<div class="chart" aria-hidden="true">${s12.map((s) => `<div class="chart-col"><div class="chart-bar" style="height:${Math.max(8, Math.round((s.orders / max) * 100))}%"></div></div>`).join('')}</div>
    <div class="mini-axis"><span>${esc(dayMonth(lang, s12[0].day))}</span><span>${esc(dayMonth(lang, s12[Math.floor((s12.length - 1) / 2)].day))}</span><span>${esc(dayMonth(lang, s12[s12.length - 1].day))}</span></div>`;
  const body = `${nav({ t, lang, path })}
<main>
  <section class="hero"><div class="hero-inner">
    <div class="hero-copy">
      <h1>${esc(t('home.hero.title'))}</h1>
      <p class="lead">${esc(t('home.hero.sub'))}</p>
      <div class="hero-actions">
        <a class="btn btn-lg" href="#catalog">${esc(t('home.hero.cta1'))}${icon('arrow', 17).replace('class="i"', 'class="i i-fwd"')}</a>
        <a class="btn btn-outline btn-lg" href="/login">${esc(t('home.hero.cta2'))}</a>
      </div>
      <div class="hero-proof">
        <span>${icon('check', 15)} ${esc(t('home.proof.1'))}</span>
        <span>${icon('check', 15)} ${esc(t('home.proof.2'))}</span>
        <span>${icon('check', 15)} ${esc(t('home.proof.3'))}</span>
      </div>
    </div>
    <div class="hero-panel">
      <div class="hero-panel-head"><h3>${esc(t('home.chart.title'))}</h3><span>${esc(t('home.panel.note'))} · ${esc(num(series.reduce((a, s) => a + Number(s.orders || 0), 0)))} ${esc(t('home.chart.total'))}</span></div>
      <div class="mini-kpis">
        <div class="mini-kpi"><b>${esc(num(kpis.products))}</b><span>${esc(t('home.kpi.products'))}</span></div>
        <div class="mini-kpi"><b>${esc(num(kpis.vendors))}</b><span>${esc(t('home.kpi.vendors'))}</span></div>
        <div class="mini-kpi"><b>${esc(num(kpis.today))}</b><span>${esc(t('home.kpi.orders'))}</span></div>
      </div>
      ${bars}
    </div>
  </div></section>

  <section class="section" id="catalog">
    <div class="section-head"><div><h2>${esc(t('home.products.title'))}</h2><p>${esc(t('home.products.sub'))}</p></div></div>
    <div class="svc-grid">
      ${products.slice(0, 8).map((p) => `<article class="svc-card">
        <div class="svc-thumb">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(pick(lang, p, 'name'))}" loading="lazy" />` : catIcon(p.category_id, 26)}</div>
        <div class="svc-body">
          <h4>${esc(pick(lang, p, 'name'))}</h4>
          <span class="cell-sub">${esc(pick(lang, p, 'vendor'))}</span>
          <div class="svc-meta">
            <span class="svc-price">${money(lang, p.price)}</span>
            <span class="svc-rate">${p.rating > 0 ? `${icon('star', 14)} ${esc(dec(p.rating))}` : esc(t('rv.new'))}</span>
          </div>
        </div>
      </article>`).join('')}
    </div>
  </section>

  <section class="section alt">
    <div class="section-head"><div><h2>${esc(t('home.cats.title'))}</h2><p>${esc(t('home.cats.sub'))}</p></div></div>
    <div class="cat-grid">
      ${categories.map((c) => `<div class="cat-card"><span class="cat-ico">${icon(c.icon, 18)}</span><span><b>${esc(pick(lang, c, 'name'))}</b><small>${esc(String(c.products))} ${esc(t('c.product'))}</small></span></div>`).join('')}
    </div>
  </section>

  <section class="section">
    <div class="section-head"><div><h2>${esc(t('home.how.title'))}</h2><p>${esc(t('home.how.sub'))}</p></div></div>
    <div class="feature-grid">
      ${[['grid', 1], ['wallet', 2], ['send', 3], ['chart', 4]].map(([ic, n]) => `<div class="feature"><div class="ico">${icon(ic, 21)}</div><h3>${esc(t(`home.how.${n}.t`))}</h3><p>${esc(t(`home.how.${n}.d`))}</p></div>`).join('')}
    </div>
  </section>

  <section class="section alt" id="vendors">
    <div class="section-head"><div><h2>${esc(t('home.vendors.title'))}</h2><p>${esc(t('home.vendors.sub'))}</p></div></div>
    <div class="two-col">
      <div class="list-card"><h3>${esc(t('home.vendors.title'))}</h3>
        ${vendors.map((v) => `<div class="row-item">
          <span class="avatar">${esc(pick(lang, v, 'name').charAt(0))}</span>
          <span><b>${esc(pick(lang, v, 'name'))}</b><small>${esc(pick(lang, v, 'category'))} · ${esc(pick(lang, v, 'city'))}</small></span>
          <span class="right"><b>${icon('star', 13)} ${esc(dec(v.rating))}</b><small>${esc(String(v.products))} ${esc(t('home.vendors.products'))}</small></span>
        </div>`).join('')}
      </div>
      <div class="list-card"><h3>${esc(t('home.panel.title'))}</h3>
        <div class="meta-list">
          <div class="meta-row"><span>${esc(t('home.kpi.products'))}</span><b>${esc(num(kpis.products))}</b></div>
          <div class="meta-row"><span>${esc(t('home.kpi.vendors'))}</span><b>${esc(num(kpis.vendors))}</b></div>
          <div class="meta-row"><span>${esc(t('ov.kpi.gmv'))}</span><b>${money(lang, kpis.gmv)}</b></div>
        </div>
      </div>
    </div>
  </section>

  <section class="cta-band"><div class="cta-inner">
    <div><h2>${esc(t('home.cta.title'))}</h2><p>${esc(t('home.cta.sub'))}</p></div>
    <div class="cta-actions"><a class="btn btn-lg" href="/login">${esc(t('home.cta.btn'))}</a></div>
  </div></section>
</main>
${footer({ t, lang })}`;
  return doc({ lang, dir, title: `${t('brand.name')} · ${t('brand.tag')}`, description: t('brand.tagline'), body });
}
