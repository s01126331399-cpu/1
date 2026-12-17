// Official WhatsApp Cloud API worker. Sends only opted-in contacts using Meta-approved templates.
import 'dotenv/config'; import pg from 'pg'; const {Pool}=pg; const pool=new Pool({connectionString:process.env.DATABASE_URL});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){while(true){
 const claim=await pool.query(`with candidate as (
 select j.id from campaign_jobs j join customers c on c.id=j.customer_id join campaigns ca on ca.id=j.campaign_id
 where j.status='queued' and ca.status='queued' and c.consent=true and c.optout=false and (ca.scheduled_at is null or ca.scheduled_at<=now())
 order by j.id for update of j skip locked limit 1
 ) update campaign_jobs j set status='processing',attempts=attempts+1 from candidate where j.id=candidate.id returning j.id,j.campaign_id,j.customer_id`);
 if(!claim.rowCount){await sleep(2500);continue} const j=claim.rows[0];
 const info=await pool.query(`select c.phone,ca.template_name,ca.language from customers c join campaigns ca on ca.id=$1 where c.id=$2 and c.consent=true and c.optout=false`,[j.campaign_id,j.customer_id]);
 if(!info.rowCount){await pool.query("update campaign_jobs set status='cancelled',error='Consent missing or opt-out' where id=$1",[j.id]);continue}
 const x=info.rows[0];try{
 if(!process.env.META_ACCESS_TOKEN||!process.env.META_PHONE_NUMBER_ID)throw new Error('Meta credentials not configured');
 const response=await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION||'v23.0'}/${process.env.META_PHONE_NUMBER_ID}/messages`,{method:'POST',headers:{Authorization:`Bearer ${process.env.META_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:x.phone,type:'template',template:{name:x.template_name,language:{code:x.language}}})});
 const data=await response.json();if(!response.ok)throw new Error(data.error?.message||'Meta API error');
 await pool.query("update campaign_jobs set status='submitted',provider_message_id=$1,sent_at=now(),error=null where id=$2",[data.messages?.[0]?.id||null,j.id]);
 }catch(e){await pool.query("update campaign_jobs set status='failed',error=$1 where id=$2",[String(e.message).slice(0,900),j.id]);console.error('Send failed',j.id,e.message)}
 await sleep(Math.max(1000,Number(process.env.SEND_INTERVAL_MS||2500)));
}}
run().catch(e=>{console.error(e);process.exit(1)});
