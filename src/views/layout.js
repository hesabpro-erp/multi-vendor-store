import { getSetting } from '../db.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function doc({ lang = 'ar', dir = 'rtl', title, description = '', body, bodyClass = '', head = '' }) {
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="preload" href="/fonts/Tajawal-700.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/styles.css" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${head}
</head>
<body class="${esc(bodyClass)}">
${body}
</body>
</html>`;
}

const ICONS = {
  shoe: '<path d="M3 16h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 16v-3l4-1 3 2 5-1 6 3"/>',
  glasses: '<circle cx="7" cy="13" r="3.4"/><circle cx="17" cy="13" r="3.4"/><path d="M10.4 13h3.2M3.6 13H2M20.4 13H22"/>',
  shirt: '<path d="M8 4l4 2 4-2 4 3-2 3-2-1v11H8V9L6 10 4 7z"/>',
  perfume: '<rect x="8" y="9" width="8" height="11" rx="2"/><path d="M10 9V6h4v3M10 4h4"/>',
  device: '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M8 20h8"/>',
  mobile: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  headphones: '<path d="M5 15v-3a7 7 0 0 1 14 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  book: '<path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M17 7h2v13h-2"/>',
  kitchen: '<path d="M6 3v8a3 3 0 0 0 6 0V3"/><path d="M9 11v10"/><path d="M17 3c2 2 2 5 0 7v11"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>',
  teddy: '<circle cx="12" cy="14" r="5"/><circle cx="8" cy="7" r="2.4"/><circle cx="16" cy="7" r="2.4"/>',
  plant: '<path d="M12 20v-7"/><path d="M12 13c-4 0-6-2-6-5 4 0 6 2 6 5z"/><path d="M12 13c4 0 6-2 6-5-4 0-6 2-6 5z"/><path d="M7 20h10"/>',
  jewel: '<circle cx="12" cy="14" r="5"/><path d="M9 4h6l2 4-5 2-5-2z"/>',
  frame: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M7 15l3-4 3 3 2-2 2 3"/>',
  case: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  cup: '<path d="M6 7h12l-1.5 13h-9z"/><path d="M9 4h6"/>',
  catalog: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  store: '<path d="M4 9h16l-1.2-5H5.2z"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
  cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  truck: '<rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
  star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 8a5 5 0 0 1 0 8"/><path d="M18 5a9 9 0 0 1 0 14"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.6 7.8-8 9-4.4-1.2-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.5 20a2 2 0 0 0 3 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
  pin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  arrow: '<path d="M14 6l-6 6 6 6"/>',
  box: '<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="5" width="3" height="12"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  returns: '<path d="M4 10a8 8 0 1 1 2 6"/><path d="M4 5v5h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/>',
};

export function icon(name, size = 20) {
  return `<svg class="ico-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

export function globeIcon() {
  return `<svg class="globe" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/></svg>`;
}

export function brand({ light = false } = {}) {
  return `<span class="brand-word">Multi Vendor <span class="brand-dot">Store</span></span>`;
}

export function publicNav({ active = '' } = {}) {
  const links = [
    ['/', 'الرئيسية'],
    ['/#categories', 'الأقسام'],
    ['/#deals', 'العروض'],
    ['/#vendors', 'البائعين'],
    ['/#pricing', 'الأسعار'],
  ];
  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/" aria-label="Multi Vendor Store">${brand()}</a>
    <nav class="nav-links">
      ${links
        .map(([href, label]) => `<a href="${href}"${active === label ? ' class="on"' : ''}>${label}</a>`)
        .join('\n      ')}
    </nav>
    <div class="nav-actions">
      <span class="lang-pill">${globeIcon()}<span>EN | عربي</span></span>
      <a class="btn btn-primary btn-sm" href="/login">ابدأ مجانًا</a>
    </div>
  </div>
</header>`;
}

export function publicFooter() {
  return `<footer class="footer">
  <div class="footer-inner">
    <div class="footer-brand">
      <a class="brand" href="/">${brand()}</a>
      <p>سوق إلكتروني متعدد البائعين: ٥٤٠ بائع و١٨ ألف منتج، بلوحة تحكم للتجار وإدارة عمولات وشحن — بالعربي والإنجليزي.</p>
      <div class="footer-badges">
        <span>${icon('check', 15)} دفع عند الاستلام</span>
        <span>${icon('check', 15)} شحن لكل المحافظات</span>
      </div>
    </div>
    <div>
      <h4>السوق</h4>
      <ul>
        <li><a href="/#categories">الأقسام</a></li>
        <li><a href="/#deals">العروض</a></li>
        <li><a href="/#vendors">انضم كبائع</a></li>
        <li><a href="/#pricing">الأسعار</a></li>
      </ul>
    </div>
    <div>
      <h4>للبائعين</h4>
      <ul>
        <li>لوحة التاجر</li>
        <li>العمولة والتحصيل</li>
        <li>الشحن والمرتجعات</li>
        <li>تسجيل الدخول</li>
      </ul>
    </div>
    <div>
      <h4>الدعم</h4>
      <ul>
        <li>مركز المساعدة</li>
        <li>سياسة الاستبدال</li>
        <li>الأسئلة الشائعة</li>
        <li dir="ltr" style="text-align:right">${esc(getSetting('support_phone', '0100 445 2211'))}</li>
      </ul>
    </div>
  </div>
  <div class="note">${esc(getSetting('footer_note', 'بيانات تجريبية للعرض.'))} · © 2026 Multi Vendor Store</div>
</footer>`;
}

const NAV = [
  ['/app', 'الكتالوج', 'catalog'],
  ['/app/sellers', 'لوحة البائع', 'store'],
  ['/app/cart', 'السلة', 'cart'],
  ['/app/checkout', 'الدفع', 'card'],
  ['/app/orders', 'الطلبات', 'receipt'],
  ['/app/shipping', 'الشحن', 'truck'],
  ['/app/commission', 'العمولة', 'percent'],
  ['/app/reviews', 'التقييمات', 'star'],
  ['/app/marketing', 'التسويق', 'megaphone'],
  ['/app/admin', 'الإدارة', 'shield'],
];

export function catIcon(id, size = 16) {
  return icon(CAT_ICON[id] || 'tag', size);
}
