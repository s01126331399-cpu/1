# تجهيز تطبيق أندرويد — دليل سريع

## الحالة الحالية
المشروع يحتوي على واجهة الويب وإعداد Capacitor وسكربت تجهيز تلقائي. لم يتم إنشاء APK داخل بيئة العمل الحالية لأن Android SDK وAndroid Studio وGradle غير مثبتة هنا. كذلك لا يوجد خادم HTTPS منشور أو بيانات Meta في هذه الحزمة.

## على جهاز Windows
1. ثبّت Node.js 20 أو أحدث، Java 17، Android Studio، وAndroid SDK من Android Studio.
2. فك ضغط المشروع.
3. افتح PowerShell داخل مجلد المشروع وشغّل:
   `powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1`
4. أدخل رابط لوحة التحكم المنشورة على HTTPS، مثل `https://your-domain.example/cloud.html`.
5. سيُنشئ السكربت مشروع Android ويزامن ملفات Capacitor ويفتح Android Studio.
6. من Android Studio اختر **Build > Build Bundle(s) / APK(s) > Build APK(s)** لاختبار APK.
7. للنشر اختر **Generate Signed Bundle / APK** وأنشئ مفتاح توقيع خاصًا. احتفظ بالمفتاح وكلمة مروره خارج المشروع ولا ترسلهما لأي شخص.

## Linux / macOS
شغّل `./scripts/build-android.sh` بعد تثبيت المتطلبات نفسها.

## قبل تشغيل حملات حقيقية
- انشر API واللوحة على HTTPS، واضبط قاعدة البيانات والنسخ الاحتياطي.
- ضع رموز Meta السرية في الخادم فقط، ولا تضعها في التطبيق أو ملفات الواجهة.
- أكمل تحقق توقيع Webhook، وسجل موافقة العملاء، واختبر الإلغاء والإيقاف.
- استخدم قوالب WhatsApp المعتمدة وموافقات العملاء فقط. لا توجد وسيلة تضمن منع الحظر نهائيًا.

**تنبيه:** إدخال رابط HTTPS في السكربت يضبط التطبيق لفتح لوحة التحكم المنشورة. لا تستخدمه قبل نشر اللوحة فعليًا.
