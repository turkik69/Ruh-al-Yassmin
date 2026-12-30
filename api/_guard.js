// حماية واجهات الذكاء الاصطناعي في «روح الياسمين» (استخدام شخصي).
// - الأصل المسموح: نطاق التطبيق المنشور وأصل تطبيق Capacitor الأصلي فقط.
// - حد سخي: 100 طلب ناجح يوميًا لكل جهاز (بتوقيت مسقط)، حتى لا تتأثر التجارب الشخصية.
// العداد في ذاكرة نسخة الخادم؛ تقييد الأصل هو خط الدفاع الأساسي ضد الاستهلاك الخارجي.
export const ALLOWED_ORIGINS = new Set([
  'https://ruh-al-yassmin.vercel.app',
  // نطاقات تركي نفسه التي يُفتح منها التطبيق (GitHub Pages بنطاقه الخاص)
  'https://byyassmin.com',
  'https://www.byyassmin.com',
  'https://turkik69.github.io',
  'capacitor://localhost'
]);
export const DAILY_LIMIT = 100;

function muscatDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());
}
function deviceKey(req) {
  // IP only: rotating the User-Agent must not reset the daily quota.
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  return muscatDay() + '|' + ip;
}
const store = globalThis.__ruhAiUsage || (globalThis.__ruhAiUsage = new Map());

// يضبط CORS المقيد ويتحقق من الأصل. يرجع true إن كان الطلب مسموحًا،
// وfalse إن عالج الرد بنفسه (OPTIONS أو أصل غريب).
export function guardOrigin(req, res, methods = 'POST,OPTIONS') {
  const origin = String(req.headers.origin || '');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  if (req.method === 'OPTIONS') {
    if (ALLOWED_ORIGINS.has(origin)) { res.status(204).end(); }
    else { res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED', message: 'هذا الطلب من خارج تطبيق روح الياسمين.' }); }
    return false;
  }
  if (!ALLOWED_ORIGINS.has(origin)) {
    res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED', message: 'هذا الطلب من خارج تطبيق روح الياسمين.' });
    return false;
  }
  return true;
}

// يحجز طلبًا من الحصة اليومية. عند فشل الطلب لاحقًا استدعِ refund()
// حتى لا تُحسب إلا الطلبات الناجحة.
export function reserveQuota(req, res) {
  const key = deviceKey(req);
  // تنظيف أيام سابقة حتى لا تنمو الذاكرة
  const today = muscatDay();
  for (const k of store.keys()) if (!k.startsWith(today)) store.delete(k);
  const used = store.get(key) || 0;
  if (used >= DAILY_LIMIT) {
    res.status(429).json({
      error: 'DAILY_LIMIT_REACHED',
      message: 'وصلت إلى حد اليوم من طلبات الذكاء الاصطناعي (100 طلب). تتجدد الحصة غدًا بتوقيت مسقط.',
      limit: DAILY_LIMIT
    });
    return null;
  }
  store.set(key, used + 1);
  let refunded = false;
  return {
    remaining: DAILY_LIMIT - used - 1,
    refund() {
      if (refunded) return;
      refunded = true;
      const cur = store.get(key) || 0;
      if (cur > 0) store.set(key, cur - 1);
    }
  };
}
