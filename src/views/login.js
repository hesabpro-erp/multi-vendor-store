import { doc, esc, icon, brandLockup, langSwitch } from '../ui.js';
import { num, money } from '../format.js';

const DEMOS = [
  ['admin', 'admin@souqna.app', 'admin1234', 'login.hint.admin'],
  ['staff', 'staff@souqna.app', 'staff1234', 'login.hint.staff'],
  ['vendor', 'vendor@souqna.app', 'vendor1234', 'login.hint.vendor'],
  ['customer', 'customer@souqna.app', 'customer1234', 'login.hint.customer'],
];

export function loginPage({ t, lang, dir, path, kpis, error = '', email = '' }) {
  const body = `<div class="auth-wrap">
  <aside class="auth-side">
    <a href="/">${brandLockup(lang, { size: 38, light: true, tag: true })}</a>
    <h2>${esc(t('login.head'))}</h2>
    <p>${esc(t('login.head.sub'))}</p>
    <div class="auth-stats">
      <div><b>${esc(num(kpis.products))}</b><span>${esc(t('home.kpi.products'))}</span></div>
      <div><b>${esc(num(kpis.vendors))}</b><span>${esc(t('home.kpi.vendors'))}</span></div>
      <div><b>${money(lang, kpis.gmv)}</b><span>${esc(t('ov.kpi.gmv'))}</span></div>
    </div>
  </aside>
  <main class="auth-main"><div class="auth-card">
    <div class="auth-top"><a href="/" class="btn btn-ghost btn-sm">${icon('arrow', 15).replace('class="i"', 'class="i i-back"')} ${esc(t('login.back'))}</a>${langSwitch(t, path)}</div>
    <a href="/" class="mobile-brand">${brandLockup(lang, { size: 34 })}</a>
    <h1>${esc(t('login.title'))}</h1>
    <p class="sub">${esc(t('login.sub'))}</p>
    ${error ? `<div class="alert alert-error">${icon('x', 16)}<span>${esc(error)}</span></div>` : ''}
    <form method="post" action="/login">
      <div class="field"><label for="email">${esc(t('login.email'))}</label>
        <input id="email" name="email" type="email" dir="ltr" value="${esc(email)}" placeholder="admin@souqna.app" required autocomplete="username" /></div>
      <div class="field"><label for="password">${esc(t('login.password'))}</label>
        <input id="password" name="password" type="password" dir="ltr" placeholder="••••••••" required autocomplete="current-password" /></div>
      <button class="btn btn-block" type="submit">${esc(t('login.submit'))}</button>
    </form>
    <div class="divider">${esc(t('login.demo'))}</div>
    <div class="demo-list">
      ${DEMOS.map(([role, mail, pass, hint]) => `<a class="demo-btn" href="/login/demo/${role}">
        <span><b>${esc(t('login.role.' + role))}</b><small>${esc(mail)} · ${esc(pass)}</small></span>
        <span class="demo-what">${esc(t(hint))}</span></a>`).join('')}
    </div>
    <p class="auth-note">${esc(t('login.demo.note'))}</p>
  </div></main>
</div>`;
  return doc({ lang, dir, title: `${t('login.title')} · ${t('brand.name')}`, description: t('login.sub'), body });
}
