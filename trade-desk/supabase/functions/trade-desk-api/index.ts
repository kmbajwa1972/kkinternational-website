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
const RECORD_TYPES = new Set(['suppliers', 'buyers', 'products', 'orders', 'shipments', 'payments']);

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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('Method not allowed.', 405);

  const url = Deno.env.get('SUPABASE_URL');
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

  const path = String(input.path || '').split('?')[0];
  const method = String(input.method || 'GET').toUpperCase();
  const body = input.body && typeof input.body === 'object' ? input.body : {};
  const email = (user.email || '').toLowerCase();
  const isOwner = email === OWNER_EMAIL;

  const { data: staffRow } = isOwner ? { data: { active: true } } : await supabase
    .from('staff_access').select('active').eq('email', email).maybeSingle();
  const isStaff = isOwner || staffRow?.active === true;

  const requireStaff = () => isStaff ? null : fail('Staff access is not enabled for this account.', 403);
  const requireOwner = () => isOwner ? null : fail('Only the account owner can manage staff access.', 403);

  if (path === '/api/session' && method === 'GET') {
    return json({ role: isOwner ? 'owner' : isStaff ? 'staff' : 'customer', email: user.email || '' });
  }

  if (path.startsWith('/api/records/')) {
    const denied = requireStaff(); if (denied) return denied;
    const kind = path.split('/')[3] || '';
    if (!RECORD_TYPES.has(kind)) return fail('Unsupported record type.');
    if (method === 'GET') {
      const { data, error } = await supabase.from('trade_records').select('*').eq('record_type', kind).order('created_at', { ascending: false }).limit(100);
      if (error) return fail(error.message, 400);
      return json({ items: (data || []).map(row => ({ id: row.id, ...(row.data || {}), createdAt: row.created_at, updatedAt: row.updated_at })) });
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
    if (method === 'DELETE') {
      const id = path.split('/')[4];
      if (!id) return fail('Record reference is required.');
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
    return json({ items: (data || []).filter(row => row.email.toLowerCase() !== OWNER_EMAIL).map(row => ({ id: row.id, email: row.email, active: row.active, createdAt: row.created_at })) });
  }
  if (path === '/api/staff' && method === 'POST') {
    const denied = requireOwner(); if (denied) return denied;
    const staffEmail = String(body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staffEmail)) return fail('Enter a valid staff email address.');
    if (staffEmail === OWNER_EMAIL) return fail('The owner already has administrator access.');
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
