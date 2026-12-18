# نشر الحملات على سيرفر يعمل 24/7

هذا النشر يشغّل API وقاعدة البيانات وWorker إرسال منفصلين على VPS/سيرفر دائم. بعد النشر لا يحتاج اللابتوب أن يبقى مفتوحًا. لا يشغّل الإرسال تلقائيًا: إعدادات الحملة والاعتماد والموافقة تظل شروطًا إلزامية.

## قبل البدء
- VPS Linux (Ubuntu 22.04/24.04 أو ما يعادله) مع Docker Engine وDocker Compose plugin.
- نطاق HTTPS للوحة التحكم وReverse proxy (مثل Caddy أو Nginx).
- حساب Meta WhatsApp Business Platform مفعّل، رقم هاتف Cloud API، Access Token، وقالب رسالة معتمد عند بدء محادثة تجارية خارج نافذة خدمة العميل.
- نسخة احتياطية من قاعدة البيانات/ملفات العملاء الحالية. قاعدة البيانات السحابية الجديدة لا تستورد تلقائيًا LocalStorage الموجود على جهازك.

## خطوات التشغيل
1. ارفع/استنسخ المشروع إلى السيرفر، ثم ادخل إلى مجلد المشروع.
2. أنشئ ملف البيئة الأساسي في جذر المشروع:
   ```bash
   cp .env.example .env
   ```
   إذا لم يوجد مثال جذري، أنشئ `.env` وضع `POSTGRES_DB=wa_campaigns`, `POSTGRES_USER=wauser`, و`POSTGRES_PASSWORD` بكلمة مرور قوية وفريدة. لا ترفع ملف `.env` إلى GitHub.
3. أنشئ إعداد API:
   ```bash
   cp server/.env.example server/.env
   ```
   عيّن `APP_BASE_URL` إلى نطاق HTTPS الحقيقي، وأنشئ `JWT_SECRET` و`META_VERIFY_TOKEN` عشوائيين طويلين، ثم أدخل بيانات Meta. اترك `CAMPAIGNS_PAUSED=true` أولًا.
4. شغّل الخدمات:
   ```bash
   docker compose up -d --build
   docker compose ps
   docker compose logs -f api worker
   ```
5. اضبط Caddy/Nginx ليقدّم ملفات `web/` على نطاق HTTPS نفسه، ويمرر `/api` و`/webhook` إلى `127.0.0.1:8080`. لا تعرض PostgreSQL للإنترنت ولا تفتح منفذ 8080 للعامة.
6. افتح `https://YOUR-DASHBOARD-DOMAIN/cloud.html`، أنشئ الحساب، واستورد CSV. اختبر أولًا بقائمة صغيرة وأرقام لديها موافقة موثقة.
7. اربط Webhook في لوحة Meta بنطاقك، واضبط Verify Token نفسه. لا تعتبر حالة `submitted` إثبات وصول/قراءة؛ يلزم ربط حالات Webhook بلوحة التقارير.

## تفعيل الإرسال يدويًا
Worker متوقف عن الإرسال افتراضيًا عبر `CAMPAIGNS_PAUSED=true` في Docker Compose. بعد التأكد من بيانات Meta والقالب والموافقات، عدّل قيمة `CAMPAIGNS_PAUSED` لخدمة `worker` فقط إلى `false` في `docker-compose.yml` ثم:
```bash
docker compose up -d worker
docker compose logs -f worker
```
للإيقاف الفوري: أعدها إلى `true` ثم أعد تشغيل worker، أو استخدم زر إيقاف الحملة في اللوحة. الإيقاف لا يسحب الرسائل التي أرسلت بالفعل إلى Meta.

## النسخ الاحتياطي والتحديث
- PostgreSQL محفوظ في volume باسم `pgdata`; لا تحذف volume عند تحديث الحاويات.
- نسخة احتياطية: `docker compose exec -T db pg_dump -U wauser wa_campaigns > backup.sql` (عدّل المستخدم/اسم القاعدة إذا غيرتهما).
- تحديث: خذ نسخة احتياطية، ثم `git pull` و`docker compose up -d --build`.
- لا تشارك `server/.env` أو رموز Meta أو JWT secret أو بيانات جلسات واتساب.

## حدود النسخة الحالية
- هذه حزمة تشغيل سحابي أولية وليست إثبات نشر حي أو ربط Meta مكتمل.
- API يستقبل webhook الخام حاليًا؛ التحقق من توقيع Meta وربط delivery/read events بقاعدة الحملة يحتاج تنفيذًا إضافيًا قبل الاعتماد على تقارير التسليم.
- Worker يرسل قوالب معتمدة دون متغيرات template components حتى الآن؛ نص الحملة المحفوظ لا يتحول تلقائيًا إلى قالب Meta.
- يلزم اختبار استعادة backup، مراجعة أمنية، ومراقبة logs قبل الاستخدام التجاري.
- التزم بسياسات Meta، موافقات المستلمين، وقائمة الاستبعاد. لا ترسل رسائل غير مرغوبة ولا تحاول تجاوز حدود المنصة.
