import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
const {Pool}=pg; const pool=new Pool({connectionString:process.env.DATABASE_URL});
const app=express(); app.use(helmet()); app.use(cors({origin:process.env.APP_BASE_URL||'http://localhost:5173'})); app.use(express.json({limit:'10mb'})); app.use('/api',rateLimit({windowMs:60000,max:120}));
const auth=(req,res,next)=>{try{req.user=jwt.verify((req.headers.authorization||'').replace(/^Bearer /,''),process.env.JWT_SECRET);next()}catch{return res.status(401).json({error:'يلزم تسجيل الدخول'})}};
app.get('/health',async(_req,res)=>{try{await pool.query('select 1');res.json({ok:true,db:true})}catch{res.status(503).json({ok:false,db:false})}});
app.post('/api/auth/register',async(req,res)=>{const s=z.object({email:z.string().email(),password:z.string().min(12)}).safeParse(req.body);if(!s.success)return res.status(400).json({error:'البريد غير صالح أو كلمة المرور أقل من 12 حرفًا'});try{const hash=await bcrypt.hash(s.data.password,12);const r=await pool.query('insert into users(email,password_hash) values($1,$2) returning id,email',[s.data.email,hash]);res.status(201).json({...r.rows[0],token:jwt.sign({id:r.rows[0].id,email:r.rows[0].email},process.env.JWT_SECRET,{expiresIn:'12h'})})}catch{res.status(409).json({error:'الحساب موجود أو تعذر إنشاؤه'})}});
app.post('/api/auth/login',async(req,res)=>{const {email,password}=req.body||{};const r=await pool.query('select * from users where email=$1',[email]);if(!r.rowCount||!await bcrypt.compare(password,r.rows[0].password_hash))return res.status(401).json({error:'بيانات الدخول غير صحيحة'});res.json({token:jwt.sign({id:r.rows[0].id,email},process.env.JWT_SECRET,{expiresIn:'12h'})})});
app.get('/api/customers',auth,async(req,res)=>{const r=await pool.query('select * from customers where owner_id=$1 order by created_at desc',[req.user.id]);res.json(r.rows)});
function normalizeCustomerPhone(value){
 let digits=String(value||'')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/\D/g,'');
 if(digits.startsWith('00'))digits=digits.slice(2);
 const country=String(process.env.DEFAULT_COUNTRY_CODE||'20').replace(/\D/g,'')||'20';
 if(digits.startsWith(country)&&digits.length>=country.length+8){}
 else if(digits.startsWith('0')&&digits.length>=9)digits=country+digits.slice(1);
 else if(digits.length>=8&&digits.length<=11)digits=country+digits;
 return /^\d{8,15}$/.test(digits)?'+'+digits:null;
}
const mergeUnique=(...arrays)=>[...new Set(arrays.flatMap(a=>Array.isArray(a)?a:[]).map(x=>String(x).trim()).filter(Boolean))];
app.post('/api/customers/import',auth,async(req,res)=>{
 const data=z.array(z.object({
  name:z.string().optional(),phone:z.string().min(1),
  consent:z.boolean().optional().default(false),optout:z.boolean().optional().default(false),
  labels:z.array(z.string()).optional().default([]),
  waLabels:z.array(z.string()).optional().default([]),notes:z.string().optional()
 })).max(5000).safeParse(req.body.customers);
 if(!data.success)return res.status(400).json({error:'بيانات الاستيراد غير صالحة'});
 const client=await pool.connect();
 let inserted=0,updated=0,invalid=0;
 try{
  await client.query('begin');
  await client.query('select pg_advisory_xact_lock(hashtext($1))',[String(req.user.id)]);
  const existing=await client.query('select id,name,phone,consent,optout,labels,wa_labels,notes from customers where owner_id=$1 order by created_at asc',[req.user.id]);
  const byPhone=new Map();
  for(const row of existing.rows){const key=normalizeCustomerPhone(row.phone);if(key&&!byPhone.has(key))byPhone.set(key,row)}
  for(const item of data.data){
   const phone=normalizeCustomerPhone(item.phone);
   if(!phone){invalid++;continue}
   const importedLabels=mergeUnique(item.labels);
   const importedWaLabels=mergeUnique(item.waLabels,item.labels);
   let customer=byPhone.get(phone);
   if(customer){
    const labels=mergeUnique(customer.labels,importedLabels);
    const waLabels=mergeUnique(customer.wa_labels,importedWaLabels);
    const optout=Boolean(customer.optout||item.optout);
    const consent=optout?false:Boolean(customer.consent||item.consent);
    const name=String(item.name||'').trim()||customer.name||'';
    const notes=String(item.notes||'').trim()||customer.notes||'';
    await client.query(
     'update customers set name=$1,labels=$2,wa_labels=$3,consent=$4,optout=$5,notes=$6 where id=$7',
     [name,labels,waLabels,consent,optout,notes,customer.id]
    );
    Object.assign(customer,{name,labels,wa_labels:waLabels,consent,optout,notes});
    updated++;
   }else{
    const optout=Boolean(item.optout),consent=optout?false:Boolean(item.consent);
    const labels=importedLabels,waLabels=importedWaLabels;
    const insertedRow=await client.query(
     'insert into customers(owner_id,name,phone,consent,optout,labels,wa_labels,notes) values($1,$2,$3,$4,$5,$6,$7,$8) returning id,name,phone,consent,optout,labels,wa_labels,notes',
     [req.user.id,String(item.name||'').trim(),phone,consent,optout,labels,waLabels,String(item.notes||'')]
    );
    customer=insertedRow.rows[0];byPhone.set(phone,customer);inserted++;
   }
  }
  await client.query('commit');
  res.json({imported:inserted+updated,created:inserted,updated,invalid,uniquePhones:inserted+updated});
 }catch(error){
  await client.query('rollback');
  console.error('Customer import failed:',error.message);
  res.status(500).json({error:'تعذر استيراد العملاء؛ لم يتم اعتماد التغييرات الجزئية.'});
 }finally{client.release()}
});
app.post('/api/campaigns',auth,async(req,res)=>{const s=z.object({name:z.string().min(1),message:z.string().min(1),templateName:z.string().optional(),language:z.string().default('ar'),customerIds:z.array(z.string().uuid()).max(10000).default([]),scheduledAt:z.string().datetime().optional()}).safeParse(req.body);if(!s.success)return res.status(400).json({error:'بيانات الحملة غير مكتملة'});const r=await pool.query('insert into campaigns(owner_id,name,message,template_name,language,customer_ids,status,scheduled_at) values($1,$2,$3,$4,$5,$6,$7,$8) returning *',[req.user.id,s.data.name,s.data.message,s.data.templateName||null,s.data.language,s.data.customerIds,'draft',s.data.scheduledAt||null]);res.status(201).json({...r.rows[0],token:jwt.sign({id:r.rows[0].id,email:r.rows[0].email},process.env.JWT_SECRET,{expiresIn:'12h'})})});
app.post('/api/campaigns/:id/queue',auth,async(req,res)=>{const r=await pool.query('select * from campaigns where id=$1 and owner_id=$2',[req.params.id,req.user.id]);if(!r.rowCount)return res.status(404).json({error:'الحملة غير موجودة'});const c=r.rows[0];if(!c.template_name)return res.status(400).json({error:'الإرسال الجماعي عبر Cloud API يتطلب قالب WhatsApp معتمدًا'});const customers=await pool.query('select id,phone,consent,optout from customers where owner_id=$1 and (cardinality($2::uuid[])=0 or id=any($2::uuid[]))',[req.user.id,c.customer_ids]);const valid=customers.rows.filter(x=>x.consent&&!x.optout);if(!valid.length)return res.status(400).json({error:'لا يوجد مستلمون لديهم موافقة فعالة'});await pool.query('insert into campaign_jobs(campaign_id,customer_id,status) select $1,id,\'queued\' from customers where (cardinality($2::uuid[])=0 or id=any($2::uuid[])) and consent=true and optout=false on conflict(campaign_id,customer_id) do nothing',[c.id,valid.map(x=>x.id)]);await pool.query('update campaigns set status=\'queued\' where id=$1',[c.id]);res.json({queued:valid.length,excluded:customers.rows.length-valid.length,note:'العمالة الإرسالية تنتظر تشغيل worker منفصل؛ لا توجد محاولة لتجاوز قيود واتساب.'})});
// Webhook: verify GET + receive delivery/status events POST. Keep raw event for audit.
app.get('/webhook',(req,res)=>{const mode=req.query['hub.mode'],token=req.query['hub.verify_token'],challenge=req.query['hub.challenge'];if(mode==='subscribe'&&token===process.env.META_VERIFY_TOKEN)return res.status(200).send(challenge);res.sendStatus(403)});
app.post('/webhook',async(req,res)=>{try{await pool.query('insert into webhook_events(payload) values($1)',[req.body]);res.sendStatus(200)}catch{res.sendStatus(500)}});
app.post('/api/customers/:id/optout',auth,async(req,res)=>{const r=await pool.query('update customers set optout=true,consent=false where id=$1 and owner_id=$2 returning id',[req.params.id,req.user.id]);if(!r.rowCount)return res.status(404).json({error:'العميل غير موجود'});await pool.query('update campaign_jobs set status=\'cancelled\' where customer_id=$1 and status=\'queued\'',[req.params.id]);res.json({ok:true,message:'تم الاستبعاد وإلغاء الرسائل المنتظرة'})});
app.post('/api/campaigns/:id/stop',auth,async(req,res)=>{const r=await pool.query('update campaigns set status=\'stopped\' where id=$1 and owner_id=$2 returning id',[req.params.id,req.user.id]);if(!r.rowCount)return res.status(404).json({error:'الحملة غير موجودة'});await pool.query('update campaign_jobs set status=\'cancelled\' where campaign_id=$1 and status=\'queued\'',[req.params.id]);res.json({ok:true,message:'تم إيقاف الحملة وإلغاء الرسائل المنتظرة'})});
app.get('/api/campaigns',auth,async(req,res)=>{const r=await pool.query('select * from campaigns where owner_id=$1 order by created_at desc',[req.user.id]);res.json(r.rows)});
pool.query("alter table customers add column if not exists wa_labels text[] not null default '{}' ").then(()=>app.listen(process.env.PORT||8080,()=>console.log('WA Campaign API listening'))).catch(error=>{console.error('Database migration failed:',error.message);process.exit(1)});
