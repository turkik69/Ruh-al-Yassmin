# روح الياسمين على iOS — TestFlight شخصي

الهدف: تثبيت «روح الياسمين» على أيفون تركي كتطبيق أصلي عبر TestFlight
للاستخدام الشخصي فقط، دون نشر عام في App Store. شكل التطبيق وهويته
الحالية لا يتغيران؛ الغلاف الأصلي Capacitor 8 حول نفس ملفات الويب،
ومعرفه `com.turkik69.ruhalyassmin`.

## ما هو جاهز

- قالب البناء `native/ci/native-ios.yml`: بناء محاكي دون توقيع على
  macos سحابي، ومسار IPA موقّع عبر GitHub Secrets.
- أيقونات iOS PNG تُولّد وقت البناء من `icon.svg` الحالية كما هي.
- أوصاف أذونات عربية للكاميرا والصور (التعرف على العطور).
- واجهات الذكاء الاصطناعي تعمل من التطبيق الأصلي: الأصل
  `capacitor://localhost` مضاف لقائمة الأصول المسموحة في
  `api/_guard.js` مع بقاء الحد اليومي (100 طلب ناجح) وإغلاق التشخيص.

## خطوات الغد بعد حساب Apple Developer

1. **تفعيل البناء:** انسخ `native/ci/native-ios.yml` إلى
   `.github/workflows/native-ios.yml` من واجهة GitHub (صلاحية
   workflows غير متاحة لموصّل Muse)، وشغّله أولًا دون توقيع
   (`signed=false`) للتأكد أن البناء ينجح.
2. **App ID:** في Apple Developer أنشئ معرف تطبيق
   `com.turkik69.ruhalyassmin` (Explicit).
3. **شهادة توزيع:** أنشئ Apple Distribution certificate وصدّرها
   ملف `.p12` بكلمة مرور.
4. **ملف توفير:** أنشئ App Store provisioning profile للمعرف أعلاه
   مرتبطًا بشهادة التوزيع.
5. **الأسرار في GitHub** (Settings → Secrets and variables → Actions):
   - `APPLE_CERTIFICATE_P12_BASE64` — محتوى ملف p12 بصيغة base64
   - `APPLE_CERTIFICATE_PASSWORD` — كلمة مرور p12
   - `APPLE_PROVISIONING_PROFILE_BASE64` — ملف التوفير بصيغة base64
   - `APPLE_TEAM_ID` — معرف الفريق من حساب المطور
6. **البناء الموقّع:** شغّل workflow يدويًا بـ `signed=true`؛
   الناتج IPA في أثر `ruh-al-yassmin-signed-ipa`.
7. **الرفع إلى TestFlight:** في App Store Connect أنشئ سجل التطبيق
   بنفس المعرف، وارفع IPA بأداة Transporter (أو Xcode Organizer).
   بعد معالجة Apple (دقائق عادة) يظهر البناء في TestFlight.
8. **دعوة تركي:** في App Store Connect → TestFlight أضف تركي
   مختبِرًا داخليًا (Internal Testing) ببريده، فيصله إشعار ويُثبّت
   التطبيق من تطبيق TestFlight على أيفونه. البناء صالح 90 يومًا،
   ويُجدّد ببناء جديد عند الحاجة.

ملاحظة: بيانات التركيبات محلية على الجهاز؛ نسخة TestFlight تبدأ
ببيانات فارغة منفصلة عن نسخة الويب، فاستخدم النسخ الاحتياطي
والاستعادة داخل التطبيق لنقل بياناتك إن أردت.
