# تشغيل مجاني بدون فيزا — Google Apps Script

## ما الذي يقدمه هذا المسار؟
- يعتمد على حساب Google العادي، ولا يحتاج VPS أو دومين أو بطاقة بنكية لبدء التجربة.
- Google Sheets يحفظ العملاء وطابور الإرسال وسجل التشغيل.
- Apps Script يعمل بمشغّل زمني كل دقيقة تقريبًا، ويعالج حتى 5 رسائل في كل تشغيل.
- يرسل **قوالب WhatsApp المعتمدة من Meta Cloud API فقط**.
- يوقف الإرسال عند تفعيل Pause، ويتحقق من موافقة العميل وOpt-out قبل وضع الرسالة في الطابور وقبل إرسالها.

**تنبيه:** هذا ليس سيرفرًا دائمًا مضمونًا. Apps Script له حصص تشغيل وحدود زمنية وقد تتأخر المشغلات؛ لا يصلح ضمانًا لحملة لحظية 24/7 أو إرسال 1000 رسالة دفعة واحدة. يجب الالتزام بموافقة العملاء وسياسات Meta.

## إعداد أول مرة
1. افتح https://sheets.google.com وأنشئ Google Sheet جديدًا.
2. من داخل الشيت اختر Extensions > Apps Script (بهذا يكون المشروع مرتبطًا بالشيت).
3. انسخ محتوى `google-apps-script/Code.gs` إلى ملف `Code.gs`.
4. من Project Settings > Script Properties أضف:
   - `APP_SECRET`: كلمة سر طويلة عشوائية لا تشاركها.
   - `META_ACCESS_TOKEN`: رمز Meta Cloud API.
   - `META_PHONE_NUMBER_ID`: رقم Phone Number ID من Meta.
   - لا تضع هذه القيم في GitHub أو Google Sheet.
5. شغّل الدالة `setup` يدويًا مرة واحدة ووافق على الصلاحيات. ستنشئ تبويبات العملاء والطابور والسجل، وتضيف Trigger كل دقيقة.
6. من Deploy > New deployment اختر Web app:
   - Execute as: Me
   - Who has access: Anyone
   - انسخ رابط Web App واحفظه بسرية؛ الحماية تعتمد على `APP_SECRET` داخل كل طلب.
7. اختبر باستخدام رقمك أولًا وقالب Meta معتمد، ولا تبدأ حملة لعملاء قبل التحقق من موافقتهم.

## شكل طلبات Web App
كل طلب POST يرسل JSON ويتضمن `secret` و`action`.

### استيراد عملاء
```json
{
  "secret": "YOUR_APP_SECRET",
  "action": "importCustomers",
  "rows": [
    {"phone": "01000000000", "name": "اسم العميل", "consent": true, "optout": false, "labels": "عميل,كاميرات"}
  ]
}
```
تُحفظ الأرقام بصيغة دولية؛ الرقم المصري المحلي 010… يتحول إلى 2010… . الاستيراد يدمج التصنيفات ويحافظ على موافقة/Opt-out الموجودة، ولا يجعل العميل موافقًا تلقائيًا إلا إذا أرسلت `consent:true` صراحة.

### إضافة رسائل للطابور
```json
{
  "secret": "YOUR_APP_SECRET",
  "action": "enqueue",
  "jobs": [
    {"phone": "201000000000", "template": "approved_template_name", "language": "ar", "variables": ["أحمد", "عرض الخدمة"]}
  ]
}
```
يجب أن يطابق عدد وترتيب المتغيرات قالب Meta. الرسائل التي لا يثبت لها consent أو عليها opt-out تُرفض.

### إيقاف واستئناف
```json
{"secret":"YOUR_APP_SECRET","action":"pause","paused":true}
```
غيّر `paused` إلى `false` للاستئناف. واطلب الحالة عبر `{"secret":"YOUR_APP_SECRET","action":"status"}`.

## حدود النسخة الحالية
- هذا Worker تجريبي مستقل، وليس ترحيلًا تلقائيًا لقاعدة PostgreSQL أو مزامنة مباشرة من WhatsApp Business Labels.
- لا تستورد بياناتك الحقيقية قبل اختبار نسخة تجريبية ومراجعة أمان الوصول.
- `submitted` تعني أن Meta قبلت الطلب، وليس أن الرسالة وصلت أو قُرئت.
- Web App متاح لمن معه الرابط، لذلك لا تشارك الرابط أو APP_SECRET. يوصى بإضافة تحقق HMAC/تحسين مصادقة قبل الاستخدام التجاري.
- راجع حصص Google Apps Script الحالية وحالة Meta Cloud API قبل أي حملة كبيرة.

## الملفات
- Worker: `google-apps-script/Code.gs`
- واجهة المشروع الحالية والبيانات السابقة لم تُحذف أو تُستبدل بهذا الملف.
