import { createClient, type User } from 'npm:@supabase/supabase-js@2.119.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const fail = (message: string, status = 400) => json({ error: message }, status);

const OWNER_EMAIL = 'kmbajwa1972@gmail.com';
const RECORD_TYPES = new Set(['suppliers', 'buyers', 'products', 'orders', 'shipments', 'payments', 'transport_trips', 'import_purchases', 'import_expenses', 'stock_receipts', 'local_sales', 'purchase_rfqs']);

function toInquiry(row: Record<string, any>) {
  return {
    id: row.id, customerUserId: row.customer_user_id, customerEmail: row.customer_email,
    customerName: row.customer_name, company: row.company, product: row.product,
    quantity: row.quantity, destination: row.destination, message: row.message,
    status: row.status, quotation: row.quotation, currency: row.currency, response: row.response,
    source: row.source, sourceGmailMessageId: row.source_gmail_message_id,
    sourceGmailThreadId: row.source_gmail_thread_id, emailSubject: row.email_subject,
    emailDate: row.email_date, senderEmail: row.sender_email, aiSummary: row.ai_summary,
    aiPriority: row.ai_priority, aiRationale: row.ai_rationale, aiNextStep: row.ai_next_step,
    aiAnalyzedAt: row.ai_analyzed_at, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}


function b64bytes(v:string){const s=atob(v);return Uint8Array.from(s,c=>c.charCodeAt(0));}
function b64(v:Uint8Array){return btoa(Array.from(v,x=>String.fromCharCode(x)).join(''));}
function b64url(v:Uint8Array){return b64(v).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function decode64url(v:string){const s=v.replace(/-/g,'+').replace(/_/g,'/');return new TextDecoder().decode(b64bytes(s+'='.repeat((4-s.length%4)%4)));}
function hdr(h:any[],n:string){return h.find(x=>x.name?.toLowerCase()===n.toLowerCase())?.value||'';}
function mime(payload:any,type:string):string{if(!payload)return '';if(payload.mimeType===type&&payload.body?.data){try{return decode64url(payload.body.data)}catch{return ''}}for(const p of payload.parts||[]){const v=mime(p,type);if(v)return v}return ''}
function decodeHtmlEntities(value:string){
 return value.replace(/&nbsp;|&#160;/gi,' ')
  .replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,Number(n))))
  .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,parseInt(n,16))));
}
function htmlToPlainText(value:string){
 const text=value
  .replace(/<!--[\s\S]*?-->/g,' ')
  .replace(/<(style|script|head|title)[^>]*>[\s\S]*?<\/(style|script|head|title)\s*>/gi,' ')
  .replace(/<br\s*\/?\s*>/gi,'\n')
  .replace(/<\/(p|div|section|article|tr|table|h[1-6]|li|blockquote)\s*>/gi,'\n')
  .replace(/<li\b[^>]*>/gi,'• ')
  .replace(/<img\b[^>]*alt=["']([^"']*)["'][^>]*>/gi,' $1 ')
  .replace(/<a\b[^>]*>/gi,'').replace(/<\/a\s*>/gi,'')
  .replace(/<[^>]+>/g,' ').replace(/\r/g,'');
 return decodeHtmlEntities(text).replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
function cleanEmailText(value:string){
 let text=value;
 if(/<(?:!doctype\s+html|html|body|style|table|div|p|span|meta|head)\b/i.test(text)||/<[a-z][^>]*>/i.test(text))text=htmlToPlainText(text);
 const markers=['read in browser','view in browser','privacy policy','if you no longer wish to receive','unsubscribe here','unsubscribe from these emails'];
 const lower=text.toLowerCase();
 const positions=markers.map(m=>lower.indexOf(m)).filter(i=>i>=0);
 if(positions.length) text=text.slice(0,Math.min(...positions));
 text=text.replace(/copyright\s+\d{4}[^\n]*/gi,'').replace(/\n{3,}/g,'\n\n').trim();
 return text;
}
function plainBody(payload:any){const p=mime(payload,'text/plain');if(p)return cleanEmailText(p);return cleanEmailText(mime(payload,'text/html'));}
function emailAttachments(payload:any):any[]{
 const found:any[]=[];
 const walk=(part:any)=>{
  if(!part)return;
  const filename=String(part.filename||'').trim();
  if(filename && (part.body?.attachmentId || part.body?.data)){
   found.push({partId:String(part.partId||''),filename,mimeType:String(part.mimeType||'application/octet-stream'),size:Number(part.body?.size||0),attachmentId:part.body?.attachmentId?String(part.body.attachmentId):null});
  }
  for(const child of part.parts||[])walk(child);
 };
 walk(payload);
 return found;
}
function findMimePart(payload:any,partId:string):any{
 if(!payload)return null;
 if(String(payload.partId||'')===partId)return payload;
 for(const child of payload.parts||[]){const found=findMimePart(child,partId);if(found)return found;}
 return null;
}
async function gmailToken(db:any){
 const {data:c,error}=await db.from('gmail_oauth_connections').select('encrypted_refresh_token,iv').eq('id','owner').maybeSingle();
 if(error)throw error;if(!c)throw new Error('Gmail is not connected. Connect Gmail from Email Centre.');
 const cid=Deno.env.get('GOOGLE_OAUTH_CLIENT_ID'), secret=Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET'), enc=Deno.env.get('EMAIL_TOKEN_ENCRYPTION_KEY');
 if(!cid||!secret||!enc)throw new Error('Google OAuth server secrets are not configured.');
 const kb=b64bytes(enc);if(kb.length!==32)throw new Error('EMAIL_TOKEN_ENCRYPTION_KEY must be base64-encoded 32-byte key.');
 const key=await crypto.subtle.importKey('raw',kb,{name:'AES-GCM'},false,['decrypt']);
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64bytes(c.iv)},key,b64bytes(c.encrypted_refresh_token));
 const refresh=new TextDecoder().decode(raw);
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cid,client_secret:secret,refresh_token:refresh,grant_type:'refresh_token'})});
 const data=await response.json();if(!response.ok||!data.access_token)throw new Error('Gmail authorization refresh failed. Reconnect Gmail.');
 return data.access_token as string;
}
async function gmail(db:any,path:string,method='GET',body?:unknown){
 const token=await gmailToken(db);
 const response=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/'+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=response.status===204?null:await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(String(data?.error?.message||'Gmail request failed').slice(0,300));return data;
}

Deno.serve(async (req: Request) => {
  const url = Deno.env.get('SUPABASE_URL') || '';

  const requestUrl = new URL(req.url);
  if (req.method === 'GET' && requestUrl.searchParams.get('callback') === 'google') {
    try {
      const code = requestUrl.searchParams.get('code') || '';
      const state = requestUrl.searchParams.get('state') || '';
      const oauthError = requestUrl.searchParams.get('error');
      if (oauthError) return new Response('Google authorization was not completed: '+oauthError,{status:400});
      if (!code || !state) return new Response('Missing Google authorization code or state.',{status:400});
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      const clientId = Deno.env.get('GOOGLE_OAUTH_CLIENT_ID');
      const clientSecret = Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET');
      const encryptionKey = Deno.env.get('EMAIL_TOKEN_ENCRYPTION_KEY');
      if (!serviceKey || !clientId || !clientSecret || !encryptionKey) return new Response('Server OAuth configuration is incomplete.',{status:500});
      const admin = createClient(url, serviceKey, {auth:{persistSession:false,autoRefreshToken:false}});
      const {data: saved, error: stateError} = await admin.from('gmail_oauth_states').select('*').eq('id',state).maybeSingle();
      if(stateError || !saved || new Date(saved.expires_at).getTime()<Date.now()) return new Response('This Google authorization link is invalid or expired. Start again from Trade Desk.',{status:400});
      await admin.from('gmail_oauth_states').delete().eq('id',state);
      const callbackUri = url + '/functions/v1/trade-desk-api?callback=google';
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:callbackUri,grant_type:'authorization_code'})});
      const tokenData = await tokenResponse.json();
      if(!tokenResponse.ok || !tokenData.refresh_token) return new Response('Google token exchange failed. '+String(tokenData.error||'No refresh token returned.'),{status:502});
      const keyBytes=b64bytes(encryptionKey);
      if(keyBytes.length!==32)return new Response('EMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.',{status:500});
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const key=await crypto.subtle.importKey('raw',keyBytes,{name:'AES-GCM'},false,['encrypt']);
      const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(tokenData.refresh_token));
      const {error:saveError}=await admin.from('gmail_oauth_connections').upsert({id:'owner',encrypted_refresh_token:b64(new Uint8Array(encrypted)),iv:b64(iv),encryption:'AES-256-GCM',scopes:tokenData.scope||'',connected_at:new Date().toISOString(),updated_at:new Date().toISOString()});
      if(saveError) return new Response('Google connected, but secure token storage failed: '+saveError.message,{status:500});
      return new Response('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gmail connected</title></head><body style="font-family:Arial,sans-serif;padding:40px;max-width:650px;margin:auto"><h2>Gmail connected successfully</h2><p>Your K.K. International Gmail connection has been encrypted and saved securely.</p><p>You can close this page and return to the Trade Desk, then refresh Gmail status.</p></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    } catch(e) { return new Response('Google authorization failed: '+(e instanceof Error?e.message:'Unexpected error'),{status:500}); }
  }

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('Method not allowed.', 405);

  // Public supplier quotation links: token-only access, isolated from staff authentication.
  const preview = await req.clone().json().catch(() => null);
  const previewPath = String(preview?.path || '');
  const previewMethod = String(preview?.method || 'GET').toUpperCase();
  const publicMatch = previewPath.match(/^\/api\/supplier-quotation\/([A-Za-z0-9_-]{40,})$/);
  if (publicMatch) {
    if (previewMethod !== 'GET' && previewMethod !== 'POST') return fail('Method not allowed.', 405);
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceKey) return fail('Supplier quotation service is not configured.', 500);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const tokenHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(publicMatch[1]));
    const hashHex = Array.from(new Uint8Array(tokenHash), b => b.toString(16).padStart(2, '0')).join('');
    const { data: link, error: linkError } = await admin.from('supplier_rfq_links').select('*').eq('token_hash', hashHex).maybeSingle();
    if (linkError || !link || link.revoked_at || new Date(link.expires_at).getTime() < Date.now()) return fail('This supplier quotation link is invalid, expired or revoked.', 410);
    const { data: record, error: recordError } = await admin.from('trade_records').select('data').eq('id', link.rfq_record_id).eq('record_type', 'purchase_rfqs').maybeSingle();
    if (recordError || !record) return fail('The RFQ is no longer available.', 404);
    const rfq = record.data || {};
    if (previewMethod === 'GET') {
      const attachmentRows = Array.isArray(rfq.attachments) ? rfq.attachments : [];
      const attachments = [];
      for (const item of attachmentRows) {
        const { data: signedFile } = await admin.storage.from('rfq-attachments').createSignedUrl(item.path,3600,{download:item.name});
        if (signedFile?.signedUrl) attachments.push({name:item.name,path:item.path,size:item.size,mimeType:item.mimeType,url:signedFile.signedUrl});
      }
      return json({ supplierName: link.supplier_name, supplierEmail: link.supplier_email, rfq: { reference: rfq.reference, product: rfq.product, specification: rfq.specification, quantity: rfq.quantity, unit: rfq.unit, destination: rfq.destination, requiredDate: rfq.requiredDate, notes: rfq.notes, currency: rfq.currency, attachments }, submitted: Boolean(link.submitted_at), quote: link.quote || null, expiresAt: link.expires_at });
    }
    const q = preview?.body || {};
    const amount = Number(q.amount), unitPrice = Number(q.unitPrice), deliveryDays = Number(q.deliveryDays);
    const currency = String(q.currency || '').trim().toUpperCase();
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) return fail('Enter a valid total amount and unit price.');
    if (!/^[A-Z]{3}$/.test(currency)) return fail('Select a valid three-letter currency.');
    if (!Number.isFinite(deliveryDays) || deliveryDays < 0) return fail('Enter valid delivery days.');
    const quote = { amount, unitPrice, currency, deliveryDays, validity: String(q.validity || '').slice(0,120), paymentTerms: String(q.paymentTerms || '').slice(0,500), notes: String(q.notes || '').slice(0,2000), receivedAt: new Date().toISOString() };
    const { error: saveError } = await admin.from('supplier_rfq_links').update({ quote, submitted_at: new Date().toISOString() }).eq('id', link.id);
    if (saveError) return fail('Could not save quotation.', 500);
    return json({ saved: true });
  }

  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return fail('Server configuration is incomplete.', 500);

  const authorization = req.headers.get('Authorization') || '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  if (!token) return fail('Please sign in to continue.', 401);

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: 'Bearer ' + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const user = userData.user as User | null;
  if (userError || !user) return fail('Your session is invalid or expired. Please sign in again.', 401);

  let input: { path?: string; method?: string; body?: Record<string, unknown>; query?: Record<string, string> };
  try { input = await req.json(); } catch { return fail('A valid request body is required.'); }

  const parsed = new URL(String(input.path || ''), 'https://local.invalid');
  const path = parsed.pathname;
  const query = { ...Object.fromEntries(parsed.searchParams.entries()), ...(input.query || {}) };
  const method = String(input.method || 'GET').toUpperCase();
  const body = input.body && typeof input.body === 'object' ? input.body : {};
  const email = (user.email || '').toLowerCase();
  const isPrimaryOwner = email === OWNER_EMAIL;
  const { data: ownerRow } = isPrimaryOwner ? { data: { active: true } } : await supabase
    .from('owner_access').select('active').eq('email', email).maybeSingle();
  const isOwner = isPrimaryOwner || ownerRow?.active === true;
  const { data: staffRow } = isOwner ? { data: { active: true } } : await supabase
    .from('staff_access').select('active').eq('email', email).maybeSingle();
  const isStaff = isOwner || staffRow?.active === true;

  const requireStaff = () => isStaff ? null : fail('Staff access is not enabled for this account.', 403);
  const requireOwner = () => isOwner ? null : fail('Owner access is required for this action.', 403);
  const requirePrimaryOwner = () => isPrimaryOwner ? null : fail('Only the Primary Owner can add or remove other Owners.', 403);


  if(path==='/api/email/google/status'&&method==='GET'){
    const denied=requireOwner();if(denied)return denied;
    const configured=Boolean(Deno.env.get('GOOGLE_OAUTH_CLIENT_ID')&&Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET')&&Deno.env.get('EMAIL_TOKEN_ENCRYPTION_KEY'));
    const {data,error}=await supabase.from('gmail_oauth_connections').select('id').eq('id','owner').maybeSingle();
    if(error)return fail(error.message,400);
    return json({configured,connected:Boolean(data),callbackUri:url+'/functions/v1/trade-desk-api?callback=google'});
  }
  if(path==='/api/email/google/start'&&method==='GET'){
    const denied=requireOwner();if(denied)return denied;
    const clientId=Deno.env.get('GOOGLE_OAUTH_CLIENT_ID');
    if(!clientId||!Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET')||!Deno.env.get('EMAIL_TOKEN_ENCRYPTION_KEY'))return fail('Google OAuth server secrets are not configured.',409);
    const state=crypto.randomUUID()+crypto.randomUUID();
    const {error}=await supabase.from('gmail_oauth_states').insert({id:state,owner_user_id:user.id,expires_at:new Date(Date.now()+600000).toISOString()});
    if(error)return fail(error.message,500);
    const callback=url+'/functions/v1/trade-desk-api?callback=google';
    const params=new URLSearchParams({client_id:clientId,redirect_uri:callback,response_type:'code',scope:'https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send',access_type:'offline',prompt:'consent',state});
    return json({authorizationUrl:'https://accounts.google.com/o/oauth2/v2/auth?'+params.toString()});
  }
  if(path==='/api/email/messages'&&method==='GET'){
    const denied=requireStaff();if(denied)return denied;
    try{
      const max=Math.min(30,Math.max(1,Number(query.maxResults||5)));
      const params=new URLSearchParams({maxResults:String(max),q:String(query.q||'in:inbox')});if(query.pageToken)params.set('pageToken',String(query.pageToken));
      const list:any=await gmail(supabase,'messages?'+params.toString());
      const messages=await Promise.all((list.messages||[]).map(async(item:any)=>{
        const m:any=await gmail(supabase,'messages/'+encodeURIComponent(item.id)+'?format=full');const h=m.payload?.headers||[];
        return {id:m.id,threadId:m.threadId,snippet:m.snippet||'',subject:hdr(h,'Subject')||'(no subject)',from:hdr(h,'From'),to:hdr(h,'To'),date:hdr(h,'Date')||(m.internalDate?new Date(Number(m.internalDate)).toISOString():''),messageId:hdr(h,'Message-ID'),references:hdr(h,'References'),body:plainBody(m.payload),attachmentCount:emailAttachments(m.payload).length,labels:m.labelIds||[],unread:(m.labelIds||[]).includes('UNREAD'),important:(m.labelIds||[]).includes('IMPORTANT')};
      }));
      return json({messages,nextPageToken:list.nextPageToken||null,resultSizeEstimate:list.resultSizeEstimate||0});
    }catch(e){return fail(e instanceof Error?e.message:'Could not load Gmail messages.',502)}
  }
  if(path.startsWith('/api/email/messages/')&&path.endsWith('/action')&&method==='POST'){
    const denied=requireStaff();if(denied)return denied;
    try{const id=decodeURIComponent(path.split('/')[4]||''),action=String(body.action||''),changes:any={};
      if(action==='read')changes.removeLabelIds=['UNREAD'];else if(action==='unread')changes.addLabelIds=['UNREAD'];else if(action==='important')changes.addLabelIds=['IMPORTANT'];else if(action==='unimportant')changes.removeLabelIds=['IMPORTANT'];else if(action==='archive')changes.removeLabelIds=['INBOX'];else if(action==='trash')changes.addLabelIds=['TRASH'];else if(action==='restore'){changes.removeLabelIds=['TRASH'];changes.addLabelIds=['INBOX']}else return fail('Unsupported email action.');
      await gmail(supabase,'messages/'+encodeURIComponent(id)+'/modify','POST',changes);return json({updated:true,action});
    }catch(e){return fail(e instanceof Error?e.message:'Email action failed.',502)}
  }
  if(path.startsWith('/api/email/messages/')&&path.endsWith('/convert')&&method==='POST'){
    const denied=requireStaff();if(denied)return denied;
    try{const id=decodeURIComponent(path.split('/')[4]||'');if(!/^[A-Za-z0-9_-]+$/.test(id))return fail('Invalid Gmail message reference.');
      const {data:old}=await supabase.from('customer_inquiries').select('*').eq('source_gmail_message_id',id).maybeSingle();if(old)return json({alreadyConverted:true,inquiry:toInquiry(old)});
      const product=String(body.product||'').trim();if(!product)return fail('Enter the product or service before creating the inquiry.');
      const m:any=await gmail(supabase,'messages/'+encodeURIComponent(id)+'?format=full');if((m.labelIds||[]).includes('SENT'))return fail('Only incoming emails can be converted into customer inquiries.');
      const h=m.payload?.headers||[],from=hdr(h,'From'),sender=((from.match(/<([^>]+)>/)||[null,from])[1]||'').trim();
      const {data,error}=await supabase.from('customer_inquiries').insert({source:'gmail',source_gmail_message_id:id,source_gmail_thread_id:String(m.threadId||''),email_subject:hdr(h,'Subject')||'(no subject)',email_date:hdr(h,'Date')||'',sender_email:sender,customer_email:sender,customer_user_id:null,customer_name:from.replace(/<[^>]+>/,'').replace(/"/g,'').trim(),company:String(body.company||'').trim(),product,quantity:String(body.quantity||'').trim(),destination:String(body.destination||'').trim(),message:plainBody(m.payload)||m.snippet||'',status:'New'}).select('*').single();
      if(error)return fail(error.message,400);return json({alreadyConverted:false,inquiry:toInquiry(data)},201);
    }catch(e){return fail(e instanceof Error?e.message:'Email could not be converted.',502)}
  }
  if(path.startsWith('/api/email/messages/')&&path.includes('/attachments/')&&method==='GET'){
    const denied=requireStaff();if(denied)return denied;
    try{
      const parts=path.split('/'),id=decodeURIComponent(parts[4]||''),partId=decodeURIComponent(parts[6]||'');
      if(!/^[A-Za-z0-9_-]+$/.test(id)||!partId||partId.length>200)return fail('Invalid email attachment reference.');
      const message:any=await gmail(supabase,'messages/'+encodeURIComponent(id)+'?format=full');
      const part=findMimePart(message.payload,partId);
      if(!part?.filename)return fail('Attachment not found in this email.',404);
      let data=String(part.body?.data||'');
      if(part.body?.attachmentId){
        const attachment:any=await gmail(supabase,'messages/'+encodeURIComponent(id)+'/attachments/'+encodeURIComponent(String(part.body.attachmentId)));
        data=String(attachment.data||'');
      }
      if(!data)return fail('This attachment has no downloadable content.',404);
      const size=Number(part.body?.size||0);
      if(size>20*1024*1024)return fail('This attachment is larger than the 20 MB download limit in Trade Desk. Open it directly in Gmail.',413);
      return json({filename:String(part.filename).replace(/[\\r\\n]/g,' ').slice(0,200),mimeType:String(part.mimeType||'application/octet-stream'),data});
    }catch(e){return fail(e instanceof Error?e.message:'Could not download this attachment.',502)}
  }
  if(path.startsWith('/api/email/messages/')&&method==='GET'){
    const denied=requireStaff();if(denied)return denied;
    try{const id=decodeURIComponent(path.split('/')[4]||''),m:any=await gmail(supabase,'messages/'+encodeURIComponent(id)+'?format=full'),h=m.payload?.headers||[];
      return json({id:m.id,threadId:m.threadId,snippet:m.snippet||'',subject:hdr(h,'Subject')||'(no subject)',from:hdr(h,'From'),to:hdr(h,'To'),date:hdr(h,'Date'),messageId:hdr(h,'Message-ID'),references:hdr(h,'References'),body:plainBody(m.payload),attachments:emailAttachments(m.payload),labels:m.labelIds||[],unread:(m.labelIds||[]).includes('UNREAD'),important:(m.labelIds||[]).includes('IMPORTANT')});
    }catch(e){return fail(e instanceof Error?e.message:'Could not open this email.',502)}
  }
  if(path==='/api/email/send'&&method==='POST'){
    const denied=requireStaff();if(denied)return denied;
    try{const to=String(body.to||'').trim(),subject=String(body.subject||'').replace(/[\\r\\n]+/g,' ').trim(),message=String(body.body||'').trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))return fail('Enter a valid recipient email address.');if(!message)return fail('Email message cannot be empty.');
      const safeTo=to.replace(/[\r\n]+/g,' ').trim();
      const text64=b64(new TextEncoder().encode(message)),raw='To: '+safeTo+'\r\nSubject: '+(subject||'(no subject)')+'\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n'+(body.inReplyTo?'In-Reply-To: '+String(body.inReplyTo).replace(/[\r\n]+/g,' ')+'\r\n':'')+(body.references?'References: '+String(body.references).replace(/[\r\n]+/g,' ')+'\r\n':'')+'\r\n'+text64;
      const payload:any={raw:b64url(new TextEncoder().encode(raw))};if(body.threadId)payload.threadId=String(body.threadId);
      const sent:any=await gmail(supabase,'messages/send','POST',payload);return json({sent:true,id:sent.id,threadId:sent.threadId});
    }catch(e){return fail(e instanceof Error?e.message:'Email could not be sent.',502)}
  }

  if (path === '/api/session' && method === 'GET') {
    return json({ role: isOwner ? 'owner' : isStaff ? 'staff' : 'customer', email: user.email || '', isPrimaryOwner });
  }

  if (path === '/api/owners' && method === 'GET') {
    const denied = requireOwner(); if (denied) return denied;
    const { data, error } = await supabase.from('owner_access').select('id,email,active,created_at').order('created_at', { ascending: true });
    if (error) return fail(error.message, 400);
    const primary = { id: 'primary-owner', email: OWNER_EMAIL, active: true, primary: true };
    return json({ items: [primary, ...(data || []).map(row => ({ id: row.id, email: row.email, active: row.active, primary: false, createdAt: row.created_at }))] });
  }
  if (path === '/api/owners' && method === 'POST') {
    const denied = requirePrimaryOwner(); if (denied) return denied;
    const ownerEmail = String(body.email || '').trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(ownerEmail)) return fail('Enter a valid owner email address.');
    if (ownerEmail === OWNER_EMAIL) return fail('This email is already the Primary Owner.');
    const { data, error } = await supabase.from('owner_access').upsert({ email: ownerEmail, active: true, created_by: user.id, updated_at: new Date().toISOString() }, { onConflict: 'email' }).select('id,email,active').single();
    if (error) return fail(error.message, 400);
    await supabase.from('staff_access').delete().eq('email', ownerEmail);
    return json({ id: data.id, email: data.email, active: data.active }, 201);
  }
  if (path.startsWith('/api/owners/') && method === 'DELETE') {
    const denied = requirePrimaryOwner(); if (denied) return denied;
    const id = path.split('/')[3];
    const { data, error } = await supabase.from('owner_access').delete().eq('id', id).select('id').maybeSingle();
    if (error) return fail(error.message, 400);
    if (!data) return fail('Additional owner not found.', 404);
    return json({ removed: true });
  }

  if (path === '/api/rfq-attachments/sign' && method === 'POST') {
    const denied = requireStaff(); if (denied) return denied;
    const rfqId = String(body.rfqId || '');
    const filename = String(body.filename || '').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);
    const contentType = String(body.contentType || '').toLowerCase();
    const size = Number(body.size || 0);
    const allowed = new Set(['application/pdf','image/jpeg','image/png','image/webp']);
    if (!rfqId || !filename || !allowed.has(contentType)) return fail('Only PDF, JPG, PNG and WEBP files can be attached.');
    if (!Number.isFinite(size) || size <= 0 || size > 10*1024*1024) return fail('Each attachment must be 10 MB or smaller.');
    const { data: rfqRow } = await supabase.from('trade_records').select('id').eq('id',rfqId).eq('record_type','purchase_rfqs').maybeSingle();
    if (!rfqRow) return fail('Purchase RFQ not found.',404);
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) return fail('RFQ attachment storage is not configured.',500);
    const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const bucket = 'rfq-attachments';
    const { data: existingBucket } = await admin.storage.getBucket(bucket);
    if (!existingBucket) {
      const { error: createError } = await admin.storage.createBucket(bucket,{public:false,fileSizeLimit:10*1024*1024,allowedMimeTypes:Array.from(allowed)});
      if (createError && !String(createError.message||'').toLowerCase().includes('already exists')) return fail('Could not initialize private attachment storage: '+createError.message,500);
    }
    const path = rfqId+'/'+crypto.randomUUID()+'-'+filename;
    const { data: signed, error: signError } = await admin.storage.from(bucket).createSignedUploadUrl(path);
    if (signError || !signed) return fail('Could not prepare secure upload: '+(signError?.message||'Unknown error'),500);
    return json({path,token:signed.token,filename,contentType,size});
  }

  if (path === '/api/rfq-attachments/remove' && method === 'POST') {
    const denied = requireStaff(); if (denied) return denied;
    const rfqId = String(body.rfqId || '');
    const paths = Array.isArray(body.paths) ? body.paths.map(String).filter(p=>p.startsWith(rfqId+'/')) : [];
    if (!rfqId || !paths.length) return json({removed:0});
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) return fail('RFQ attachment storage is not configured.',500);
    const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const { error } = await admin.storage.from('rfq-attachments').remove(paths);
    if (error) return fail('Could not remove RFQ attachments: '+error.message,500);
    return json({removed:paths.length});
  }

  if (path.startsWith('/api/purchase-rfqs/') && path.endsWith('/supplier-links') && method === 'POST') {
    const denied = requireOwner(); if (denied) return denied;
    const rfqId = path.split('/')[3];
    const suppliedBaseUrl = String(body.baseUrl || '');
    const baseUrl = suppliedBaseUrl.endsWith('/') ? suppliedBaseUrl.slice(0, -1) : suppliedBaseUrl;
    if (!baseUrl.startsWith('https://')) return fail('A valid Trade Desk base URL is required.');
    const { data: rfqRow, error: rfqError } = await supabase.from('trade_records').select('id,data').eq('id', rfqId).eq('record_type', 'purchase_rfqs').maybeSingle();
    if (rfqError || !rfqRow) return fail('Purchase RFQ not found.', 404);
    const rfq = rfqRow.data || {};
    const suppliers = Array.isArray(rfq.suppliers) ? rfq.suppliers : [];
    const excluded = new Set(Array.isArray(body.excludeSupplierIds) ? body.excludeSupplierIds.map(String) : []);
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) return fail('Supplier quotation service is not configured.', 500);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const expiresAt = new Date(Date.now() + 30*24*60*60*1000).toISOString();
    const links = [];
    for (const supplier of suppliers) {
      if (!supplier.email || !supplier.id || excluded.has(String(supplier.id))) continue;
      const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      const tokenHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
      const { error: upsertError } = await admin.from('supplier_rfq_links').upsert({ rfq_record_id: rfqId, supplier_id: String(supplier.id), supplier_name: String(supplier.name || 'Supplier'), supplier_email: String(supplier.email), token_hash: tokenHash, expires_at: expiresAt, submitted_at: null, revoked_at: null, quote: null }, { onConflict: 'rfq_record_id,supplier_id' });
      if (upsertError) return fail('Could not create supplier link: '+upsertError.message, 400);
      links.push({ supplierId: String(supplier.id), supplierName: String(supplier.name || 'Supplier'), email: String(supplier.email), url: baseUrl+'/supplier-quote/'+raw });
    }
    if (!links.length) return fail('No selected suppliers have valid email addresses.');
    return json({ links, expiresAt });
  }

  if (path.startsWith('/api/records/')) {
    const denied = requireStaff(); if (denied) return denied;
    const kind = path.split('/')[3] || '';
    if (!RECORD_TYPES.has(kind)) return fail('Unsupported record type.');
    if (method === 'GET') {
      const { data, error } = await supabase.from('trade_records').select('*').eq('record_type', kind).order('created_at', { ascending: false }).limit(100);
      if (error) return fail(error.message, 400);
      let items = (data || []).map(row => ({ id: row.id, ...(row.data || {}), createdAt: row.created_at, updatedAt: row.updated_at }));
      if (kind === 'purchase_rfqs') {
        const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        if (!serviceKey) return fail('RFQ attachment storage is not configured.',500);
        const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
        items = await Promise.all(items.map(async item => {
          const attachments = [];
          for (const file of (Array.isArray(item.attachments)?item.attachments:[])) {
            const {data:signedFile}=await admin.storage.from('rfq-attachments').createSignedUrl(file.path,3600,{download:file.name});
            attachments.push({...file,url:signedFile?.signedUrl||''});
          }
          return {...item,attachments};
        }));
        const ids = items.map(x => x.id);
        const { data: links, error: linksError } = ids.length ? await admin.from('supplier_rfq_links').select('rfq_record_id,supplier_id,supplier_name,supplier_email,submitted_at,expires_at,quote').in('rfq_record_id', ids) : { data: [], error: null };
        if (linksError) return fail(linksError.message, 400);
        items = items.map(item => ({ ...item, supplierLinks: (links || []).filter(link => link.rfq_record_id === item.id).map(link => ({ supplierId: link.supplier_id, supplierName: link.supplier_name, email: link.supplier_email, submittedAt: link.submitted_at, expiresAt: link.expires_at, quote: link.quote })), quotations: (links || []).filter(link => link.rfq_record_id === item.id && link.quote).map(link => ({ supplierId: link.supplier_id, supplierName: link.supplier_name, email: link.supplier_email, ...link.quote })) }));
      }
      return json({ items });
    }
    if (method === 'POST') {
      const name = String(body.name || '').trim();
      if (!name) return fail('Name or reference is required.');
      const { data, error } = await supabase.from('trade_records').insert({
        record_type: kind, data: { ...body, name, createdBy: email },
        created_by: user.id,
      }).select('*').single();
      if (error) return fail(error.message, 400);
      return json({ id: data.id, ...data.data, createdAt: data.created_at, updatedAt: data.updated_at }, 201);
    }
    if (method === 'PUT') {
      const id = path.split('/')[4];
      if (!id) return fail('Record reference is required.');
      const name = String(body.name || '').trim();
      if (!name) return fail('Name or reference is required.');
      const { data, error } = await supabase.from('trade_records').update({
        data: { ...body, name, updatedBy: email },
      }).eq('record_type', kind).eq('id', id).select('*').maybeSingle();
      if (error) return fail(error.message, 400);
      if (!data) return fail('Record not found.', 404);
      return json({ id: data.id, ...data.data, createdAt: data.created_at, updatedAt: data.updated_at });
    }
    if (method === 'DELETE') {
      const id = path.split('/')[4];
      if (!id) return fail('Record reference is required.');
      if (kind === 'purchase_rfqs') {
        const { data: existing } = await supabase.from('trade_records').select('data').eq('record_type',kind).eq('id',id).maybeSingle();
        if (!existing) return fail('Record not found.',404);
        const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        if (!serviceKey) return fail('RFQ attachment storage is not configured.',500);
        const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
        const paths = Array.isArray(existing.data?.attachments) ? existing.data.attachments.map(x=>x.path).filter(Boolean) : [];
        if (paths.length) {
          const { error: removeError } = await admin.storage.from('rfq-attachments').remove(paths);
          if (removeError) return fail('Could not remove RFQ attachments: '+removeError.message,500);
        }
      }
      const { data, error } = await supabase.from('trade_records').delete().eq('record_type', kind).eq('id', id).select('id').maybeSingle();
      if (error) return fail(error.message, 400);
      if (!data) return fail('Record not found.', 404);
      return json({ deleted: true });
    }
  }

  if (path === '/api/staff' && method === 'GET') {
    const denied = requireOwner(); if (denied) return denied;
    const { data, error } = await supabase.from('staff_access').select('id,email,active,created_at').order('created_at', { ascending: false });
    if (error) return fail(error.message, 400);
    const { data: ownerRows } = await supabase.from('owner_access').select('email');
    const ownerEmails = new Set([OWNER_EMAIL, ...(ownerRows || []).map(row => String(row.email).toLowerCase())]);
    return json({ items: (data || []).filter(row => !ownerEmails.has(row.email.toLowerCase())).map(row => ({ id: row.id, email: row.email, active: row.active, createdAt: row.created_at })) });
  }
  if (path === '/api/staff' && method === 'POST') {
    const denied = requireOwner(); if (denied) return denied;
    const staffEmail = String(body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staffEmail)) return fail('Enter a valid staff email address.');
    if (staffEmail === OWNER_EMAIL) return fail('The Primary Owner already has administrator access.');
    const { data: existingOwner } = await supabase.from('owner_access').select('id').eq('email', staffEmail).maybeSingle();
    if (existingOwner) return fail('This email already has Owner access.');
    const { data, error } = await supabase.from('staff_access').upsert({ email: staffEmail, active: true, created_by: user.id, updated_at: new Date().toISOString() }, { onConflict: 'email' }).select('id,email,active').single();
    if (error) return fail(error.message, 400);
    return json({ id: data.id, email: data.email, active: data.active }, 201);
  }
  if (path.startsWith('/api/staff/') && method === 'DELETE') {
    const denied = requireOwner(); if (denied) return denied;
    const id = path.split('/')[3];
    const { data, error } = await supabase.from('staff_access').delete().eq('id', id).neq('email', OWNER_EMAIL).select('id').maybeSingle();
    if (error) return fail(error.message, 400);
    if (!data) return fail('Staff member not found.', 404);
    return json({ removed: true });
  }

  if (path === '/api/inquiries' && method === 'POST') {
    const product = String(body.product || '').trim();
    if (!product) return fail('Please enter the product or service you need.');
    const { data, error } = await supabase.from('customer_inquiries').insert({
      customer_user_id: user.id, customer_email: email,
      customer_name: String(body.customerName || '').trim(),
      company: String(body.company || '').trim(), product,
      quantity: String(body.quantity || '').trim(),
      destination: String(body.destination || '').trim(),
      message: String(body.message || '').trim(), status: 'New',
    }).select('*').single();
    if (error) return fail(error.message, 400);
    return json(toInquiry(data), 201);
  }
  if (path === '/api/my-inquiries' && method === 'GET') {
    const { data, error } = await supabase.from('customer_inquiries').select('*').eq('customer_user_id', user.id).order('created_at', { ascending: false }).limit(100);
    if (error) return fail(error.message, 400);
    return json({ items: (data || []).map(toInquiry) });
  }
  if (path === '/api/inquiries' && method === 'GET') {
    const denied = requireStaff(); if (denied) return denied;
    const { data, error } = await supabase.from('customer_inquiries').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) return fail(error.message, 400);
    return json({ items: (data || []).map(toInquiry) });
  }
  if (path.startsWith('/api/inquiries/') && method === 'PUT') {
    const denied = requireStaff(); if (denied) return denied;
    const id = decodeURIComponent(path.split('/')[3] || '');
    const { data, error } = await supabase.from('customer_inquiries').update({
      status: String(body.status || 'Under Review'),
      quotation: String(body.quotation || ''),
      currency: String(body.currency || 'USD'),
      response: String(body.response || ''),
      updated_at: new Date().toISOString(),
    }).eq('id', id).select('id').maybeSingle();
    if (error) return fail(error.message, 400);
    if (!data) return fail('Inquiry not found or could not be updated.', 404);
    return json({ updated: true });
  }
  if (path.startsWith('/api/inquiries/') && method === 'DELETE') {
    const denied = requireStaff(); if (denied) return denied;
    const id = decodeURIComponent(path.split('/')[3] || '');
    const { data, error } = await supabase.from('customer_inquiries').delete().eq('id', id).select('id').maybeSingle();
    if (error) return fail(error.message, 400);
    if (!data) return fail('Inquiry not found or already deleted.', 404);
    return json({ deleted: true, id });
  }

  if (path.startsWith('/api/email/') || path === '/api/ai/assist') {
    return fail('This Trade Desk feature is being migrated and is not available in the independent version yet.', 501);
  }

  return fail('Unknown Trade Desk API route.', 404);
});
