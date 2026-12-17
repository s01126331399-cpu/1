# دليل بناء وتحديث تطبيق Android

1. ارفع محتويات هذا المجلد إلى جذر المستودع.
2. تأكد من وجود `.github/workflows/android-apk.yml`.
3. افتح GitHub Actions وانتظر نجاح Build Android APK.
4. ستجد APK في Artifacts، كما سيُنشر تلقائيًا في Releases.
5. التطبيق يفحص GitHub Releases عند فتحه ويعرض رابط تنزيل أحدث APK. التثبيت النهائي يتطلب موافقة المستخدم في Android.

للتفاصيل راجع `docs/GITHUB-AUTO-UPDATES-AR.md`.
