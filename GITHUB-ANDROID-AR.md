# بناء تطبيق Android عبر GitHub Actions

1. ارفع **محتويات هذا المجلد** إلى جذر المستودع، بحيث تظهر المجلدات `web` و`server` و`scripts` و`.github` مباشرة في الصفحة الرئيسية.
2. تأكد من وجود الملف `.github/workflows/android-apk.yml`.
3. افتح تبويب Actions ثم اختر Build Android APK.
4. بعد نجاح التشغيل، افتح صفحة التشغيل ونزّل الملف من قسم Artifacts باسم `Smart-WA-Android-APK`.

ملاحظة: الملف الناتج Debug APK للتجربة، وليس إصدارًا موقّعًا للنشر على Google Play. بناء APK لا يفعّل إرسال WhatsApp تلقائيًا؛ يلزم إعداد خادم وبيانات Meta الرسمية وموافقة المستلمين.
