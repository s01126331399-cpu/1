// Official WhatsApp Cloud API worker.
// Safety-first: documented opt-in only, no retries on rejected sends, and automatic campaign stop on repeated/provider quality errors.
import 'dotenv/config';
import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const MIN_INTERVAL_MS = Math.max(1000, Number(process.env.SEND_INTERVAL_MS || 2500));
const FAILURE_THRESHOLD = Math.max(1, Number(process.env.CAMPAIGN_FAILURE_THRESHOLD || 3));
const PAUSE_ALL = String(process.env.CAMPAIGNS_PAUSED || 'false').toLowerCase() === 'true';
const QUALITY_STOP_CODES = new Set([130429, 131048]);

async function stopCampaign(campaignId, reason) {
  await pool.query("update campaigns set status='stopped' where id=$1", [campaignId]);
  await pool.query(
    "update campaign_jobs set status='cancelled', error=$2 where campaign_id=$1 and status='queued'",
    [campaignId, reason.slice(0, 900)]
  );
}

async function failJob(job, message, metaCode = null) {
  const reason = String(message || 'WhatsApp Cloud API send failed').slice(0, 900);
  await pool.query("update campaign_jobs set status='failed',error=$1 where id=$2", [reason, job.id]);

  const failures = await pool.query(
    "select count(*)::int as total from campaign_jobs where campaign_id=$1 and status='failed'",
    [job.campaign_id]
  );
  if (QUALITY_STOP_CODES.has(Number(metaCode)) || failures.rows[0].total >= FAILURE_THRESHOLD) {
    const why = QUALITY_STOP_CODES.has(Number(metaCode))
      ? `Meta quality/rate protection error ${metaCode}: campaign paused for review`
      : `Automatic safety stop: ${failures.rows[0].total} failed sends reached threshold ${FAILURE_THRESHOLD}`;
    await stopCampaign(job.campaign_id, why);
    console.error('Campaign stopped for safety', job.campaign_id, why);
  }
}

async function claimNext() {
  return pool.query(`with candidate as (
    select j.id
    from campaign_jobs j
    join customers c on c.id=j.customer_id
    join campaigns ca on ca.id=j.campaign_id
    where j.status='queued'
      and ca.status='queued'
      and c.consent=true
      and c.optout=false
      and (ca.scheduled_at is null or ca.scheduled_at<=now())
    order by j.id
    for update of j skip locked
    limit 1
  )
  update campaign_jobs j
  set status='processing', attempts=attempts+1
  from candidate
  where j.id=candidate.id
  returning j.id,j.campaign_id,j.customer_id`);
}

async function processJob(job) {
  const info = await pool.query(
    `select c.phone,ca.template_name,ca.language
     from customers c
     join campaigns ca on ca.id=$1
     where c.id=$2 and c.consent=true and c.optout=false and ca.status='queued'`,
    [job.campaign_id, job.customer_id]
  );

  if (!info.rowCount) {
    await pool.query(
      "update campaign_jobs set status='cancelled',error='Consent removed, opt-out, or campaign stopped' where id=$1",
      [job.id]
    );
    return;
  }

  const recipient = String(info.rows[0].phone || '').replace(/[^\d]/g, '');
  if (!/^\d{8,15}$/.test(recipient)) {
    await failJob(job, 'Invalid recipient phone format; expected international digits.');
    return;
  }
  if (!info.rows[0].template_name) {
    await failJob(job, 'Missing Meta-approved template name.');
    return;
  }
  if (!process.env.META_ACCESS_TOKEN || !process.env.META_PHONE_NUMBER_ID) {
    await failJob(job, 'Meta credentials are not configured on the server.');
    return;
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v23.0'}/${process.env.META_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipient,
          type: 'template',
          template: {
            name: info.rows[0].template_name,
            language: { code: info.rows[0].language || 'ar' }
          }
        }),
        signal: AbortSignal.timeout(20000)
      }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = data.error || {};
      await failJob(job, error.message || `Meta API HTTP ${response.status}`, error.code);
      return;
    }
    await pool.query(
      "update campaign_jobs set status='submitted',provider_message_id=$1,sent_at=now(),error=null where id=$2",
      [data.messages?.[0]?.id || null, job.id]
    );
  } catch (error) {
    await failJob(job, error.message || 'Network error');
  }
}

async function run() {
  console.log(`WhatsApp Cloud worker online. Minimum interval: ${MIN_INTERVAL_MS}ms; failure threshold: ${FAILURE_THRESHOLD}; global pause: ${PAUSE_ALL}`);
  while (true) {
    if (PAUSE_ALL) {
      await sleep(5000);
      continue;
    }
    const claim = await claimNext();
    if (!claim.rowCount) {
      await sleep(2500);
      continue;
    }
    await processJob(claim.rows[0]);
    await sleep(MIN_INTERVAL_MS);
  }
}

run().catch(error => {
  console.error('Worker stopped unexpectedly:', error);
  process.exit(1);
});
