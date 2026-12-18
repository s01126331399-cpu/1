/**
 * Al-Fateh WhatsApp Campaign Queue — Google Apps Script edition
 * Free-tier prototype; sends ONLY approved Meta Cloud API templates.
 * Sheet tabs: Customers, Queue, Logs. Never store API secrets in sheets.
 */
const CFG = {
  CUSTOMERS: 'Customers',
  QUEUE: 'Queue',
  LOGS: 'Logs',
  MAX_PER_RUN: 5,
  GRAPH_VERSION: 'v23.0'
};

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, CFG.CUSTOMERS, ['phone','name','consent','optout','labels','updated_at']);
  ensureSheet_(ss, CFG.QUEUE, ['job_id','phone','template','language','variables_json','status','created_at','attempts','last_error','sent_at']);
  ensureSheet_(ss, CFG.LOGS, ['time','event','details']);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'processQueue')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processQueue').timeBased().everyMinutes(1).create();
  log_('setup','Sheets initialized; one-minute queue trigger installed.');
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('APP_SECRET');
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!secret || payload.secret !== secret) return json_({ok:false,error:'Unauthorized'});
    delete payload.secret;
    const action = payload.action;
    if (action === 'importCustomers') return json_(importCustomers_(payload.rows || []));
    if (action === 'enqueue') return json_(enqueue_(payload.jobs || []));
    if (action === 'pause') {
      props.setProperty('CAMPAIGNS_PAUSED', payload.paused ? 'true' : 'false');
      return json_({ok:true,paused:payload.paused === true});
    }
    if (action === 'status') return json_(status_());
    return json_({ok:false,error:'Unknown action'});
  } catch (err) {
    log_('error', String(err && err.stack || err));
    return json_({ok:false,error:String(err)});
  }
}

function importCustomers_(rows) {
  const sh = SpreadsheetApp.getActive().getSheetByName(CFG.CUSTOMERS);
  const data = sh.getDataRange().getValues();
  const index = {};
  for (let i=1;i<data.length;i++) index[normalizePhone_(data[i][0])] = i+1;
  let added=0, updated=0, skipped=0;
  rows.forEach(r => {
    const phone = normalizePhone_(r.phone || r.number);
    if (!phone) { skipped++; return; }
    const oldRow = index[phone];
    const old = oldRow ? sh.getRange(oldRow,1,1,6).getValues()[0] : ['', '', false, false, '', ''];
    const consent = r.consent === true || String(r.consent).toLowerCase() === 'true' || old[2] === true;
    const optout = r.optout === true || String(r.optout).toLowerCase() === 'true' || old[3] === true;
    const labels = [...new Set(String(old[4] || '').split(',').concat(String(r.labels || r.wa_labels || '').split(',')).map(x=>x.trim()).filter(Boolean))].join(',');
    const row = [phone, r.name || old[1] || phone, consent, optout, labels, new Date()];
    if (oldRow) { sh.getRange(oldRow,1,1,6).setValues([row]); updated++; }
    else { sh.appendRow(row); index[phone]=sh.getLastRow(); added++; }
  });
  return {ok:true,added,updated,skipped};
}

function enqueue_(jobs) {
  const ss=SpreadsheetApp.getActive();
  const customers=ss.getSheetByName(CFG.CUSTOMERS).getDataRange().getValues();
  const allowed={};
  customers.slice(1).forEach(r=>allowed[normalizePhone_(r[0])] = {consent:r[2]===true,optout:r[3]===true});
  const sh=ss.getSheetByName(CFG.QUEUE); let count=0, blocked=0;
  jobs.forEach(j=>{
    const phone=normalizePhone_(j.phone);
    const c=allowed[phone];
    if(!c || !c.consent || c.optout || !j.template || !j.language){blocked++;return;}
    sh.appendRow([Utilities.getUuid(),phone,j.template,j.language,JSON.stringify(j.variables||[]),'queued',new Date(),0,'','']);
    count++;
  });
  return {ok:true,queued:count,blocked};
}

function processQueue() {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('CAMPAIGNS_PAUSED')==='true') return;
  const token=props.getProperty('META_ACCESS_TOKEN');
  const phoneId=props.getProperty('META_PHONE_NUMBER_ID');
  if(!token || !phoneId) { log_('worker','Missing Meta credentials; queue left untouched.'); return; }
  const lock=LockService.getScriptLock(); if(!lock.tryLock(1000)) return;
  try {
    const ss=SpreadsheetApp.getActive(), q=ss.getSheetByName(CFG.QUEUE);
    const rows=q.getDataRange().getValues(); let processed=0;
    const customerMap={};
    ss.getSheetByName(CFG.CUSTOMERS).getDataRange().getValues().slice(1).forEach(r=>customerMap[normalizePhone_(r[0])]={consent:r[2]===true,optout:r[3]===true});
    for(let i=1;i<rows.length && processed<CFG.MAX_PER_RUN;i++) {
      if(rows[i][5]!=='queued') continue;
      const phone=normalizePhone_(rows[i][1]), c=customerMap[phone];
      if(!c || !c.consent || c.optout) { q.getRange(i+1,6).setValue('blocked'); q.getRange(i+1,9).setValue('No consent or opted out'); continue; }
      const variables=JSON.parse(rows[i][4]||'[]');
      const components=variables.length ? [{type:'body',parameters:variables.map(v=>typeof v==='object'?v:{type:'text',text:String(v)})}] : [];
      const body={messaging_product:'whatsapp',to:phone,type:'template',template:{name:rows[i][2],language:{code:rows[i][3]}}};
      if(components.length) body.template.components=components;
      try {
        const res=UrlFetchApp.fetch('https://graph.facebook.com/'+CFG.GRAPH_VERSION+'/'+phoneId+'/messages',{
          method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+token},
          payload:JSON.stringify(body),muteHttpExceptions:true
        });
        const code=res.getResponseCode(), txt=res.getContentText();
        if(code>=200 && code<300) { q.getRange(i+1,6).setValue('submitted'); q.getRange(i+1,10).setValue(new Date()); q.getRange(i+1,9).setValue(txt); }
        else { q.getRange(i+1,6).setValue('error'); q.getRange(i+1,9).setValue(txt); }
      } catch(err) { q.getRange(i+1,6).setValue('error'); q.getRange(i+1,9).setValue(String(err)); }
      q.getRange(i+1,8).setValue(Number(rows[i][7]||0)+1); processed++;
    }
    if(processed) log_('worker','Processed '+processed+' queued messages.');
  } finally { lock.releaseLock(); }
}

function status_() {
  const q=SpreadsheetApp.getActive().getSheetByName(CFG.QUEUE).getDataRange().getValues();
  const counts={queued:0,submitted:0,error:0,blocked:0};
  q.slice(1).forEach(r=>{if(counts[r[5]]!==undefined)counts[r[5]]++;});
  return {ok:true,paused:PropertiesService.getScriptProperties().getProperty('CAMPAIGNS_PAUSED')==='true',counts};
}
function normalizePhone_(v){let s=String(v||'').replace(/[^\d]/g,''); if(s.startsWith('00'))s=s.slice(2); if(s.startsWith('0')&&s.length===11)s='20'+s.slice(1); return s.length>=10&&s.length<=15?s:'';}
function ensureSheet_(ss,name,headers){let sh=ss.getSheetByName(name)||ss.insertSheet(name); if(sh.getLastRow()===0)sh.appendRow(headers); return sh;}
function log_(event,details){const ss=SpreadsheetApp.getActive();let sh=ss.getSheetByName(CFG.LOGS)||ss.insertSheet(CFG.LOGS);if(sh.getLastRow()===0)sh.appendRow(['time','event','details']);sh.appendRow([new Date(),event,details]);}
function json_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
