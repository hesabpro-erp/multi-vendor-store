import { db, one } from './db.js';
import { hashPassword } from './auth.js';
import { SCHEMA_VERSION } from './db.js';
import { isoDay } from './format.js';

function lcg(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

const CATEGORIES = [
  ['إلكترونيات', 'Electronics', 'monitor'],
  ['صوتيات', 'Audio', 'mic'],
  ['ساعات', 'Watches', 'clock'],
  ['أحذية', 'Shoes', 'box'],
  ['نظارات', 'Eyewear', 'spark'],
  ['شنط', 'Bags', 'briefcase'],
];

const VENDORS = [
  ['متجر التقنية', 'Tech Store', 'أحمد سمير', 'Ahmed Samir', 'القاهرة', 'Cairo', 'إلكترونيات', 'Electronics', 4.8, 8, '/img/vendor-shop.jpg'],
  ['صوتيات مصر', 'Masr Audio', 'سارة منير', 'Sara Moneer', 'الجيزة', 'Giza', 'صوتيات', 'Audio', 4.7, 9, ''],
  ['ساعات الشرق', 'Sharq Watches', 'طارق شعبان', 'Tarek Shaaban', 'الإسكندرية', 'Alexandria', 'ساعات', 'Watches', 4.6, 10, ''],
  ['كوتشي شوب', 'Koutchi Shop', 'منى عبد الله', 'Mona Abdallah', 'المنصورة', 'Mansoura', 'أحذية', 'Shoes', 4.5, 8, ''],
  ['نظارة جاليري', 'Naddara Gallery', 'كريم منصور', 'Karim Mansour', 'أسيوط', 'Assiut', 'نظارات', 'Eyewear', 4.4, 9, ''],
  ['شنط بلس', 'Shantat Plus', 'هبة الدسوقي', 'Heba El-Desouky', 'طنطا', 'Tanta', 'شنط', 'Bags', 4.6, 8, ''],
];

// [vendor, category, ar name, en name, price, stock, photo, sold]
const PRODUCTS = [
  [1, 1, 'لابتوب برو ١٤ بوصة', 'Pro 14-inch laptop', 42500, 14, '/img/prod-laptop.jpg', 62],
  [1, 1, 'كيبورد ميكانيكي بإضاءة', 'Mechanical keyboard with backlight', 2900, 31, '/img/prod-keyboard.jpg', 47],
  [2, 2, 'هيدفون عازل للضوضاء', 'Noise-cancelling headphones', 4800, 26, '/img/prod-headphones.jpg', 118],
  [2, 2, 'سبيكر بلوتوث محمول', 'Portable Bluetooth speaker', 2350, 24, '/img/prod-speaker.jpg', 69],
  [3, 3, 'ساعة ذكية رياضية', 'Sports smartwatch', 5600, 22, '/img/prod-watch.jpg', 96],
  [3, 1, 'شاشة ٢٧ بوصة 4K', '27-inch 4K monitor', 18500, 11, '/img/prod-monitor.jpg', 33],
  [4, 4, 'سنيكرز جري خفيف', 'Light running sneakers', 2100, 40, '/img/prod-sneakers.jpg', 141],
  [4, 4, 'كاميرا DSLR بعدسة ٥٠مم', 'DSLR camera with a 50mm lens', 42000, 7, '/img/prod-camera.jpg', 21],
  [5, 5, 'نظارة شمسية بولارايزد', 'Polarised sunglasses', 1450, 30, '/img/prod-sunglasses.jpg', 77],
  [5, 5, 'تابلت ١١ بوصة ٢٥٦ جيجا', '11-inch tablet, 256GB', 26400, 15, '/img/prod-tablet.jpg', 38],
  [6, 6, 'شنطة لابتوب مقاومة للماء', 'Water-resistant laptop backpack', 1890, 28, '/img/prod-bag.jpg', 64],
  [6, 6, 'موبايل ٥G شاشة ٦.٥ بوصة', '5G phone, 6.5-inch screen', 15800, 19, '/img/prod-phone.jpg', 44],
  [2, 2, 'إيربودز لاسلكية بعلبة شحن', 'Wireless earbuds with a charging case', 1950, 42, '/img/prod-earbuds.jpg', 83],
  [1, 1, 'ماوس لاسلكي مريح', 'Wireless ergonomic mouse', 850, 55, '/img/prod-mouse.jpg', 126],
  [1, 1, 'شاحن سريع ٦٥ وات', '65W fast charger', 1100, 48, '/img/prod-charger.jpg', 94],
  [2, 2, 'سبيكر ذكي بالمساعد الصوتي', 'Smart speaker with a voice assistant', 3400, 21, '/img/prod-smartspeaker.jpg', 57],
  [1, 1, 'كاميرا ويب 1080p', '1080p webcam', 1650, 33, '/img/prod-webcam.jpg', 72],
  [1, 1, 'طابعة ليزر أبيض وأسود', 'Black and white laser printer', 7200, 12, '/img/prod-printer.jpg', 28],
  [1, 1, 'هارد داخلي ٢ تيرا', '2TB internal hard drive', 2850, 26, '/img/prod-hdd.jpg', 61],
  [3, 3, 'قفل باب ذكي بالبصمة', 'Smart door lock with a fingerprint reader', 4900, 14, '/img/prod-smartlight.jpg', 36],
];

const BUYERS = [
  ['منى عبد الله', 'Mona Abdallah', '0100 224 5566', 'القاهرة', 'Cairo', 'مدينة نصر - شارع عباس العقاد ١٢', 'Nasr City, 12 Abbas El Akkad St'],
  ['طارق شعبان', 'Tarek Shaaban', '0122 331 8899', 'الجيزة', 'Giza', 'الدقي - شارع التحرير ٤٥', 'Dokki, 45 Tahrir St'],
  ['سلمى فؤاد', 'Salma Fouad', '0111 774 2200', 'الإسكندرية', 'Alexandria', 'سموحة - شارع فوزي معاذ ٨', 'Smouha, 8 Fawzy Moaz St'],
  ['كريم منصور', 'Karim Mansour', '0106 118 4433', 'المنصورة', 'Mansoura', 'المشاية - شارع الجيش ٢٢', 'Mashaya, 22 El Geish St'],
  ['هبة الدسوقي', 'Heba El-Desouky', '0127 665 9911', 'أسيوط', 'Assiut', 'الوليدية - شارع الجمهورية ٧', 'Walidiya, 7 Gomhoreya St'],
  ['عمرو الزيات', 'Amr El-Zayat', '0100 552 7788', 'طنطا', 'Tanta', 'البحري - شارع سعيد ١٩', 'Bahary, 19 Saeed St'],
  ['رنا العشري', 'Rana El-Ashry', '0115 220 3344', 'القاهرة', 'Cairo', 'المعادي - شارع ٩ ٣', 'Maadi, 3 Road 9'],
  ['يوسف رمضان', 'Youssef Ramadan', '0128 990 1122', 'بورسعيد', 'Port Said', 'الشرق - شارع الجمهورية ٣١', 'Sharq, 31 Gomhoreya St'],
];

const REVIEWS = [
  ['المنتج زي الوصف بالظبط والتغليف محترم.', 'Exactly as described and well packed.'],
  ['التوصيل أسرع من المتوقع، شكرًا.', 'Delivery was faster than expected, thanks.'],
  ['جودة كويسة بالنسبة للسعر.', 'Good quality for the price.'],
  ['وصل في الميعاد وبحالة ممتازة.', 'Arrived on time and in perfect condition.'],
  ['خدمة العملاء ردت على استفساري بسرعة.', 'Customer service answered my question quickly.'],
  ['المنتج كويس بس المقاس أصغر شوية.', 'Good product, though the size runs a little small.'],
];

const COURIERS = [
  ['محمود سيد', 'Mahmoud Sayed', '0100 111 2233', 'القاهرة والجيزة', 'Cairo and Giza', 'active', 14],
  ['أحمد فتحي', 'Ahmed Fathy', '0111 222 3344', 'الدلتا', 'Delta', 'active', 11],
  ['مصطفى كامل', 'Mostafa Kamel', '0122 333 4455', 'الصعيد', 'Upper Egypt', 'active', 9],
  ['نورا سامي', 'Nora Sami', '0106 444 5566', 'الإسكندرية', 'Alexandria', 'off', 0],
];

const CAMPAIGNS = [
  ['حملة الجمعة البيضاء', 'Black Friday campaign', 'سوشيال ميديا', 'Social media', 45000, 38200, 12400, 186, 'active'],
  ['إعلانات جوجل للابتوبات', 'Google ads for laptops', 'بحث جوجل', 'Google search', 30000, 21400, 8600, 74, 'active'],
  ['نشرة الصوتيات', 'Audio newsletter', 'بريد إلكتروني', 'Email', 8000, 5100, 2400, 31, 'paused'],
  ['حملة رمضان', 'Ramadan campaign', 'سوشيال ميديا', 'Social media', 60000, 60000, 19800, 240, 'ended'],
];

export function seed() {
  const r = lcg(20261229);
  const stamp = (d, h = 9) => `${d} ${String(h).padStart(2, '0')}:00:00`;
  db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM cart_items; DELETE FROM reviews; DELETE FROM products; DELETE FROM vendors; DELETE FROM buyers; DELETE FROM couriers; DELETE FROM campaigns; DELETE FROM categories; DELETE FROM users; DELETE FROM settings;');

  const insCat = db.prepare('INSERT INTO categories (id, name, name_en, icon, sort) VALUES (?, ?, ?, ?, ?)');
  CATEGORIES.forEach((c, i) => insCat.run(i + 1, c[0], c[1], c[2], i + 1));

  const insVendor = db.prepare('INSERT INTO vendors (id, name, name_en, owner_name, owner_name_en, city, city_en, category, category_en, rating, status, commission_rate, balance, phone, photo, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  VENDORS.forEach((v, i) => insVendor.run(i + 1, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], 'active', v[9], 12000 + i * 3400, `0100 55${String(i).padStart(2, '0')} 77`, v[10], stamp(isoDay(-(240 - i * 20)))));

  const insProduct = db.prepare('INSERT INTO products (id, vendor_id, category_id, name, name_en, description, description_en, price, stock, rating, sold, photo, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  PRODUCTS.forEach((p, i) => {
    insProduct.run(i + 1, p[0], p[1], p[2], p[3],
      `${p[2]} — منتج أصلي بضمان سنة، والشحن من مخزن البائع خلال ٢٤ ساعة.`,
      `${p[3]} — genuine product with a one-year warranty, shipped from the seller's warehouse within 24 hours.`,
      p[4], p[5], Math.round((4.3 + r() * 0.6) * 10) / 10, p[7], p[6], 'published', stamp(isoDay(-(90 - i * 5))));
  });

  const insBuyer = db.prepare('INSERT INTO buyers (id, name, name_en, phone, city, city_en, address, address_en, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  BUYERS.forEach((b, i) => insBuyer.run(i + 1, b[0], b[1], b[2], b[3], b[4], b[5], b[6], stamp(isoDay(-(150 - i * 8)))));

  const insOrder = db.prepare('INSERT INTO orders (id, code, buyer_id, vendor_id, items_count, total, shipping_fee, commission, status, payment, city, city_en, created_at, delivered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, name_en, qty, price) VALUES (?, ?, ?, ?, ?, ?)');
  const payments = ['cod', 'card', 'wallet'];
  let orderId = 1;
  for (let i = 0; i < 64; i++) {
    const product = PRODUCTS[i % PRODUCTS.length];
    const productId = (i % PRODUCTS.length) + 1;
    const buyerIdx = i % BUYERS.length;
    const day = i < 12 ? 0 : 1 + Math.floor(r() * 13);
    const status = i < 8 ? 'new' : i < 18 ? 'processing' : i < 24 ? 'shipped' : i < 56 ? 'delivered' : 'cancelled';
    const qty = 1 + (i % 3 === 0 ? 1 : 0);
    const total = product[4] * qty;
    const shipping = total > 5000 ? 0 : 45;
    const commission = Math.round(total * (VENDORS[product[0] - 1][9] / 100));
    insOrder.run(orderId, `SQ-${7100 + i}`, buyerIdx + 1, product[0], qty, total + shipping, shipping, commission, status, payments[i % 3], BUYERS[buyerIdx][3], BUYERS[buyerIdx][4], stamp(isoDay(-day), 8 + (i % 11)), status === 'delivered' ? stamp(isoDay(-day + 2), 12) : null);
    insItem.run(orderId, productId, product[2], product[3], qty, product[4]);
    if (i % 5 === 0) {
      const second = (productId % PRODUCTS.length) + 1;
      const sp = PRODUCTS[second - 1];
      insItem.run(orderId, second, sp[2], sp[3], 1, sp[4]);
    }
    orderId++;
  }

  const insReview = db.prepare('INSERT INTO reviews (product_id, buyer_id, rating, body, body_en, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < 24; i++) {
    const rev = REVIEWS[i % REVIEWS.length];
    insReview.run((i % PRODUCTS.length) + 1, (i % BUYERS.length) + 1, i % 6 === 0 ? 4 : 5, rev[0], rev[1], stamp(isoDay(-(i % 12)), 13));
  }

  const insCourier = db.prepare('INSERT INTO couriers (name, name_en, phone, zone, zone_en, status, deliveries_today) VALUES (?, ?, ?, ?, ?, ?, ?)');
  COURIERS.forEach((c) => insCourier.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6]));

  const insCampaign = db.prepare('INSERT INTO campaigns (name, name_en, channel, channel_en, budget, spend, clicks, orders, status, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  CAMPAIGNS.forEach((c, i) => insCampaign.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], stamp(isoDay(-(60 - i * 10)))));

  const insSetting = db.prepare('INSERT INTO settings (key, value, value_en) VALUES (?, ?, ?)');
  for (const [k, v, ve] of [
    ['schema_version', SCHEMA_VERSION, SCHEMA_VERSION],
    ['platform_name', 'سوقنا', 'Souqna'],
    ['support_phone', '0100 445 2211', '0100 445 2211'],
    ['support_email', 'support@souqna.app', 'support@souqna.app'],
    ['commission_rate', '8', '8'],
    ['footer_note', 'منصة متاجر متعددة البائعين.', 'A multi-vendor marketplace platform.'],
  ]) insSetting.run(k, v, ve);

  const insUser = db.prepare('INSERT INTO users (name, name_en, email, password_hash, role, job_title, job_title_en, phone, vendor_id, buyer_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insUser.run('هاني الشريف', 'Hany El-Sherif', 'admin@souqna.app', hashPassword('admin1234'), 'admin', 'مدير المنصة', 'Platform admin', '0100 445 2211', null, null, stamp(isoDay(-300)));
  insUser.run('ندى كمال', 'Nada Kamal', 'staff@souqna.app', hashPassword('staff1234'), 'staff', 'مسؤول التشغيل', 'Operations lead', '0111 908 2277', null, null, stamp(isoDay(-200)));
  insUser.run('أحمد سمير', 'Ahmed Samir', 'vendor@souqna.app', hashPassword('vendor1234'), 'vendor', 'صاحب متجر', 'Store owner', '0101 220 3344', 1, null, stamp(isoDay(-180)));
  insUser.run('منى عبد الله', 'Mona Abdallah', 'customer@souqna.app', hashPassword('customer1234'), 'customer', 'عميل', 'Customer', '0100 224 5566', null, 1, stamp(isoDay(-90)));
  return { products: PRODUCTS.length };
}
