# تجربة الربط السحابي بأمان — قبل استيراد العملاء الحقيقيين

## الحالة
الكود موجود على فرع `fix/whatsapp-label-import-all-numbers` فقط. لم يتم نشر Google Apps Script أو ربط حساب Google/Meta، ولم يحدث استيراد حي أو إرسال رسائل.

## الخطوات المطلوبة من صاحب الحساب
1. افتح Google Sheets وأنشئ Sheet جديد باسم `AlFateh WhatsApp Queue`.
2. من Extensions > Apps Script افتح مشروعًا مرتبطًا بالـSheet، والصق محتوى `google-apps-script/Code.gs`.
3. في Project Settings > Script Properties أضف `APP_SECRET` بقيمة طويلة عشوائية لا تشاركها، ثم أضف بيانات Meta المطلوبة فقط بعد إعداد WhatsApp Cloud API: `META_ACCESS_TOKEN` و`META_PHONE_NUMBER_ID`.
4. شغّل `setup` من المحرر ووافق على الصلاحيات. انشر Deploy > New deployment > Web app، ثم انسخ رابط `/exec`.
5. افتح أداة الربط `google-apps-script/import-bridge.html` محليًا في المتصفح، وأدخل رابط Web App والسر. لا ترفع السر إلى GitHub أو ترسله في محادثة.
6. ابدأ بملف CSV تجريبي من 3 أرقام تملكها/توافق على استخدامها، وراجع Google Sheet: الاسم والرقم والتصنيفات والموافقة والاستبعاد.
7. اختبر `status` و`pause` فقط. لا تضف حملة ولا تفعّل الإرسال قبل التأكد من موافقة العملاء والقوالب المعتمدة في Meta.

## تنسيق CSV
استخدم UTF-8 وعناوين أعمدة:
`name,phone,consent,optout,labels,waLabels,notes`

- `consent`: true فقط للموافقين صراحة على الرسائل التسويقية.
- `optout`: true لمن طلب عدم التواصل؛ يظل الاستبعاد أولوية.
- استيراد الرقم أو وجود تصنيف لا يثبت الموافقة.
- هذا المسار يستورد جهات الاتصال والتصنيفات من ملف فقط؛ لا يسحب رسائل واتساب القديمة أو Labels مباشرة من التطبيق.

## حدود الخدمة
Google Apps Script مجاني ضمن حصص Google ويعمل عبر trigger دوري، لكنه ليس خادمًا مضمونًا 24/7. أرسل فقط قوالب WhatsApp المعتمدة من Meta، واحترم طلبات إلغاء الاشتراك. جرّب على عينة صغيرة أولًا.
