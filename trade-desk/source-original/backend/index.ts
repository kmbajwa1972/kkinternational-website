import { router, json, error, requireAuth, db, ai, secrets } from '@appdeploy/sdk';

const OWNER_EMAIL = 'kmbajwa1972@gmail.com';
const OWNER_USER_ID = '1SinUvfFkWRaESaQfZ1x07EhPVh1';
const GOOGLE_CALLBACK_URI = 'https://api-v2.appdeploy.ai/app/k-k-international-trade-desk-lvl9x2/api/email/google/callback';
const STAFF_TABLE = 'staff_access';
const INQUIRY_TABLE = 'customer_inquiries';
const RECORD_TYPES = new Set(['suppliers', 'buyers', 'products', 'orders', 'shipments', 'payments']);

function staffKey(email: string) {
  return email.toLowerCase().replace(/[^a-z0-9]/g, '_');
}
function tableFor(kind: string) {
  if (!RECORD_TYPES.has(kind)) throw new Error('Unsupported record type');
  return kind + '_' + OWNER_USER_ID.replace(/[^A-Za-z0-9_-]/g, '_');
}
function bodyObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('A valid request is required');
  return body as Record<string, unknown>;
}
function parseAiObject(text: string): Record<string, unknown> {
  try { return JSON.parse(text); }
  catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error('The AI assistant returned an unreadable result. Please try again.');
  }
}
async function hasStaffAccess(email?: string) {
  if (!email) return false;
  if (email.toLowerCase() === OWNER_EMAIL) return true;
  const [entry] = await db.get<{ email: string; active: boolean }>(STAFF_TABLE, [staffKey(email)]);
  return Boolean(entry && entry.active && entry.email.toLowerCase() === email.toLowerCase());
}
const staffOnly = async (ctx: any) => {
  if (!(await hasStaffAccess(ctx.user?.email))) return error('Staff access is not enabled for this account.', 403);
};
const ownerOnly = async (ctx: any) => {
  if (ctx.user?.email?.toLowerCase() !== OWNER_EMAIL) return error('Only the account owner can manage staff access.', 403);
};


function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
function bytesToBase64Url(bytes: Uint8Array) {
  const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('');
  return btoa(binary).split('+').join('-').split('/').join('_').replace(/=+$/, '');
}
function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  return new TextDecoder().decode(base64ToBytes(btoa(atob(padded))));
}
function findHeader(headers: Array<{ name?: string; value?: string }> = [], name: string) {
  return headers.find(header => header.name?.toLowerCase() === name.toLowerCase())?.value || '';
}
function findMimeBody(payload: any, mimeType: string): string {
  if (!payload) return '';
  if (payload.mimeType === mimeType && payload.body?.data) {
    try { return decodeBase64Url(payload.body.data); } catch { return ''; }
  }
  for (const part of payload.parts || []) {
    const body = findMimeBody(part, mimeType);
    if (body) return body;
  }
  return '';
}
function htmlEmailToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, ' ')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
function removeMarketingFooter(body: string): string {
  const footerStart = /\\b(read in browser|view in browser|privacy policy|if you no longer wish to receive|unsubscribe here|unsubscribe from these emails)\\b/i;
  const match = footerStart.exec(body);
  const withoutFooter = match ? body.slice(0, match.index) : body;
  return withoutFooter
    .replace(/\\bCopyright\\s+\\d{4}[^\\n]*/gi, '')
    .replace(/\\bScinode\\b\\s*$/i, '')
    .replace(/[ \\t]+\\n/g, '\\n')
    .replace(/\\n{3,}/g, '\\n\\n')
    .trim();
}
function extractMessageBody(payload: any): string {
  if (!payload) return '';
  const plainText = findMimeBody(payload, 'text/plain');
  if (plainText) return removeMarketingFooter(plainText);
  const html = findMimeBody(payload, 'text/html');
  return html ? removeMarketingFooter(htmlEmailToText(html)) : '';
}
async function gmailAccessToken() {
  const [connection] = await db.get<{ encryptedRefreshToken: string; iv: string }>('gmail_oauth_connections', ['owner'], { consistent: true });
  if (!connection) throw new Error('Gmail is not connected. Reconnect Gmail from Email Centre.');
  const encryptionKey = await secrets.readSecret('EMAIL_TOKEN_ENCRYPTION_KEY');
  const keyBytes = base64ToBytes(encryptionKey);
  if (keyBytes.length !== 32) throw new Error('Gmail token encryption key is invalid.');
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const refreshToken = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(connection.iv) }, key, base64ToBytes(connection.encryptedRefreshToken)));
  const clientId = await secrets.readSecret('GOOGLE_OAUTH_CLIENT_ID');
  const clientSecret = await secrets.readSecret('GOOGLE_OAUTH_CLIENT_SECRET');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
  });
  const data = await response.json() as { access_token?: string; error?: string };
  if (!response.ok || !data.access_token) throw new Error('Gmail authorization refresh failed. Reconnect Gmail if this continues. ' + String(data.error || ''));
  return data.access_token;
}
async function gmailRequest(path: string, method = 'GET', body?: unknown) {
  const token = await gmailAccessToken();
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data as any)?.error?.message || 'Gmail request failed.';
    throw new Error(String(message).slice(0, 300));
  }
  return data;
}

export const handler = router({
  'GET /api/email/google/route-check': [
    async () => json({ ok: true, handler: 'backend', route: '/api/email/google/route-check' }),
  ],
  'GET /api/email/google/status': [
    requireAuth(), ownerOnly,
    async () => {
      const names = await secrets.listSecretNames();
      return json({
        configured: names.includes('GOOGLE_OAUTH_CLIENT_ID') && names.includes('GOOGLE_OAUTH_CLIENT_SECRET') && names.includes('EMAIL_TOKEN_ENCRYPTION_KEY'),
        callbackUri: GOOGLE_CALLBACK_URI,
        connected: Boolean((await db.get('gmail_oauth_connections', ['owner']))[0]),
      });
    },
  ],
  'GET /api/email/google/start': [
    requireAuth(), ownerOnly,
    async () => {
      const names = await secrets.listSecretNames();
      const required = ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'EMAIL_TOKEN_ENCRYPTION_KEY'];
      if (!required.every(name => names.includes(name))) return error('Google OAuth credentials are not configured yet.', 409);
      const clientId = await secrets.readSecret('GOOGLE_OAUTH_CLIENT_ID');
      const state = crypto.randomUUID() + crypto.randomUUID();
      const [saved] = await db.tx.add('gmail_oauth_states', [{
        id: state,
        ownerUserId: OWNER_USER_ID,
        expiresAt: Date.now() + 10 * 60 * 1000,
      }]);
      if (!saved) return error('Could not start Google authorization. Please retry.', 500);
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: GOOGLE_CALLBACK_URI,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send',
        access_type: 'offline',
        prompt: 'consent',
        state,
      });
      return json({ authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString() });
    },
  ],
  'GET /api/email/google/callback': [
    async ({ query }) => {
      if (query.error) return error('Google authorization was not completed: ' + String(query.error).slice(0, 120), 400);
      const state = String(query.state || '');
      const code = String(query.code || '');
      if (!state || !code) return error('Missing Google authorization code or state.', 400);
      const [savedState] = await db.get<{ ownerUserId: string; expiresAt: number }>('gmail_oauth_states', [state], { consistent: true });
      if (!savedState || savedState.ownerUserId !== OWNER_USER_ID || savedState.expiresAt < Date.now()) {
        return error('This Google authorization link is invalid or has expired. Start again from the Trade Desk.', 400);
      }
      const [removed] = await db.delete('gmail_oauth_states', [state]);
      if (!removed) return error('Authorization state could not be verified. Please start again.', 400);
      const clientId = await secrets.readSecret('GOOGLE_OAUTH_CLIENT_ID');
      const clientSecret = await secrets.readSecret('GOOGLE_OAUTH_CLIENT_SECRET');
      const encryptionKey = await secrets.readSecret('EMAIL_TOKEN_ENCRYPTION_KEY');
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: GOOGLE_CALLBACK_URI,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenResponse.json() as { refresh_token?: string; scope?: string; error?: string };
      if (!tokenResponse.ok || !tokenData.refresh_token) {
        return error('Google token exchange failed. ' + String(tokenData.error || 'A refresh token was not returned.'), 502);
      }
      const keyBytes = Uint8Array.from(atob(encryptionKey), c => c.charCodeAt(0));
      if (keyBytes.length !== 32) return error('EMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.', 500);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(tokenData.refresh_token));
      const toBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
      const record = {
        id: 'owner',
        encryptedRefreshToken: toBase64(new Uint8Array(cipher)),
        iv: toBase64(iv),
        encryption: 'AES-256-GCM',
        scopes: tokenData.scope || '',
        connectedAt: new Date().toISOString(),
      };
      const [existing] = await db.get('gmail_oauth_connections', ['owner'], { consistent: true });
      const [stored] = existing
        ? await db.tx.update('gmail_oauth_connections', [{ id: 'owner', record }], { patch: true })
        : await db.tx.add('gmail_oauth_connections', [record]);
      if (!stored) return error('Google connected, but the encrypted connection record could not be saved. Please retry.', 500);
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        body: '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=https://k-k-international-trade-desk-lvl9x2.v2.appdeploy.ai/"><title>Gmail connected</title></head><body><p>Gmail connection saved. Returning to K.K International Trade Desk…</p><script>window.location.replace("https://k-k-international-trade-desk-lvl9x2.v2.appdeploy.ai/");</script></body></html>',
      };
    },
  ],


  'GET /api/email/messages': [
    requireAuth(), staffOnly,
    async ({ query }) => {
      try {
        const maxResults = Math.min(30, Math.max(1, Number(query.maxResults || 20)));
        const params = new URLSearchParams({ maxResults: String(maxResults), q: query.q || 'in:anywhere' });
        if (query.pageToken) params.set('pageToken', query.pageToken);
        const list = await gmailRequest('messages?' + params.toString()) as { messages?: Array<{ id: string }>; nextPageToken?: string; resultSizeEstimate?: number };
        const messages = await Promise.all((list.messages || []).map(async item => {
          const message = await gmailRequest('messages/' + encodeURIComponent(item.id) + '?format=full') as any;
          const headers = message.payload?.headers || [];
          return {
            id: message.id,
            threadId: message.threadId,
            snippet: message.snippet || '',
            subject: findHeader(headers, 'Subject') || '(no subject)',
            from: findHeader(headers, 'From'),
            to: findHeader(headers, 'To'),
            date: findHeader(headers, 'Date') || (message.internalDate ? new Date(Number(message.internalDate)).toISOString() : ''),
            messageId: findHeader(headers, 'Message-ID'),
            references: findHeader(headers, 'References'),
            body: extractMessageBody(message.payload),
            labels: message.labelIds || [],
            unread: (message.labelIds || []).includes('UNREAD'),
            important: (message.labelIds || []).includes('IMPORTANT'),
          };
        }));
        return json({ messages, nextPageToken: list.nextPageToken || null, resultSizeEstimate: list.resultSizeEstimate || 0 });
      } catch (e) { return error(e instanceof Error ? e.message : 'Could not load Gmail inbox.', 502); }
    },
  ],
  'GET /api/email/messages/:id': [
    requireAuth(), staffOnly,
    async ({ params }) => {
      try {
        const message = await gmailRequest('messages/' + encodeURIComponent(params.id) + '?format=full') as any;
        const headers = message.payload?.headers || [];
        return json({
          id: message.id, threadId: message.threadId, snippet: message.snippet || '',
          subject: findHeader(headers, 'Subject') || '(no subject)', from: findHeader(headers, 'From'),
          to: findHeader(headers, 'To'), date: findHeader(headers, 'Date'),
          messageId: findHeader(headers, 'Message-ID'), references: findHeader(headers, 'References'),
          body: extractMessageBody(message.payload), labels: message.labelIds || [],
          unread: (message.labelIds || []).includes('UNREAD'),
          important: (message.labelIds || []).includes('IMPORTANT'),
        });
      } catch (e) { return error(e instanceof Error ? e.message : 'Could not open this email.', 502); }
    },
  ],
  'POST /api/email/messages/:id/convert': [
    requireAuth(), staffOnly,
    async ({ params, body }) => {
      try {
        const gmailId = String(params.id || '').trim();
        if (!/^[A-Za-z0-9_-]+$/.test(gmailId)) return error('Invalid Gmail message reference.', 400);
        const inquiryId = 'gmail_' + gmailId;
        const [existing] = await db.get<Record<string, any>>(INQUIRY_TABLE, [inquiryId], { consistent: true });
        if (existing) {
          if (existing.sourceGmailMessageId !== gmailId) return error('This inquiry reference is already in use.', 409);
          return json({ alreadyConverted: true, inquiry: existing });
        }
        const data = bodyObject(body);
        const product = String(data.product || '').trim();
        if (!product) return error('Enter the product or service before creating the inquiry.', 400);
        const message = await gmailRequest('messages/' + encodeURIComponent(gmailId) + '?format=full') as any;
        const labels: string[] = message.labelIds || [];
        if (labels.includes('SENT')) return error('Only incoming emails can be converted into customer inquiries.', 400);
        const headers = message.payload?.headers || [];
        const from = findHeader(headers, 'From');
        const senderEmail = ((from.match(/<([^>]+)>/) || [null, from])[1] || '').trim();
        const senderName = from.replace(/<[^>]+>/, '').replace(/\"/g, '').trim();
        const now = new Date().toISOString();
        const record = {
          id: inquiryId,
          source: 'gmail',
          sourceGmailMessageId: gmailId,
          sourceGmailThreadId: String(message.threadId || ''),
          emailSubject: findHeader(headers, 'Subject') || '(no subject)',
          emailDate: findHeader(headers, 'Date') || (message.internalDate ? new Date(Number(message.internalDate)).toISOString() : ''),
          senderEmail,
          customerEmail: senderEmail,
          customerUserId: '',
          customerName: senderName,
          company: String(data.company || '').trim(),
          product,
          quantity: String(data.quantity || '').trim(),
          destination: String(data.destination || '').trim(),
          message: extractMessageBody(message.payload) || message.snippet || '',
          status: 'New',
          createdAt: now,
          updatedAt: now,
        };
        const [createdId] = await db.tx.add(INQUIRY_TABLE, [record]);
        if (!createdId) {
          const [duplicate] = await db.get<Record<string, any>>(INQUIRY_TABLE, [inquiryId], { consistent: true });
          if (duplicate && duplicate.sourceGmailMessageId === gmailId) return json({ alreadyConverted: true, inquiry: duplicate });
          return error('The inquiry could not be saved. Please retry after checking the inquiry list.', 500);
        }
        return json({ alreadyConverted: false, inquiry: { ...record, id: createdId } }, 201);
      } catch (e) {
        return error(e instanceof Error ? e.message : 'Email could not be converted into an inquiry.', 502);
      }
    },
  ],
  'POST /api/email/send': [
    requireAuth(), staffOnly,
    async ({ body }) => {
      try {
        const data = bodyObject(body);
        const to = String(data.to || '').trim();
        const subject = String(data.subject || '').trim();
        const messageText = String(data.body || '').trim();
        const recipientParts = to.split('@');
        const domain = recipientParts[1] || '';
        if (recipientParts.length !== 2 || !recipientParts[0] || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || /\s/.test(to)) {
          return error('Enter a valid recipient email address.', 400);
        }
        if (!messageText) return error('Email message cannot be empty.', 400);
        const safe = (value: string) => value.replace(/[\r\n]+/g, ' ').trim();
        const lines = [
          'To: ' + safe(to),
          'Subject: ' + safe(subject || '(no subject)'),
          'MIME-Version: 1.0',
          'Content-Type: text/plain; charset=UTF-8',
          'Content-Transfer-Encoding: base64',
        ];
        if (data.inReplyTo) lines.push('In-Reply-To: ' + safe(String(data.inReplyTo)));
        if (data.references) lines.push('References: ' + safe(String(data.references)));
        const messageBytes = new TextEncoder().encode(messageText);
        const messageBase64 = btoa(Array.from(messageBytes, byte => String.fromCharCode(byte)).join(''));
        const rawMessage = lines.join('\r\n') + '\r\n\r\n' + messageBase64;
        const payload: Record<string, unknown> = { raw: bytesToBase64Url(new TextEncoder().encode(rawMessage)) };
        if (data.threadId) payload.threadId = String(data.threadId);
        const sent = await gmailRequest('messages/send', 'POST', payload) as { id?: string; threadId?: string };
        return json({ sent: true, id: sent.id, threadId: sent.threadId });
      } catch (e) { return error(e instanceof Error ? e.message : 'Email could not be sent.', 502); }
    },
  ],
  'POST /api/email/messages/:id/action': [
    requireAuth(), staffOnly,
    async ({ params, body }) => {
      try {
        const action = String(bodyObject(body).action || '');
        const changes: Record<string, unknown> = {};
        if (action === 'read') changes.removeLabelIds = ['UNREAD'];
        else if (action === 'unread') changes.addLabelIds = ['UNREAD'];
        else if (action === 'important') changes.addLabelIds = ['IMPORTANT'];
        else if (action === 'unimportant') changes.removeLabelIds = ['IMPORTANT'];
        else if (action === 'archive') changes.removeLabelIds = ['INBOX'];
        else if (action === 'trash') changes.addLabelIds = ['TRASH'];
        else if (action === 'restore') { changes.removeLabelIds = ['TRASH']; changes.addLabelIds = ['INBOX']; }
        else return error('Unsupported email action.', 400);
        await gmailRequest('messages/' + encodeURIComponent(params.id) + '/modify', 'POST', changes);
        return json({ updated: true, action });
      } catch (e) { return error(e instanceof Error ? e.message : 'Email action failed.', 502); }
    },
  ],

  'GET /api/health': [async () => json({ ok: true, service: 'K.K International Trade Desk' })],
  'GET /api/session': [
    requireAuth(),
    async ({ user }) => {
      const email = user!.email || '';
      if (email.toLowerCase() === OWNER_EMAIL) {
        const ownerId = staffKey(OWNER_EMAIL);
        await db.tx.add(STAFF_TABLE, [{
          id: ownerId,
          email: OWNER_EMAIL,
          active: true,
          system: true,
          createdAt: new Date().toISOString(),
        }]);
        return json({ role: 'owner', email });
      }
      const isStaff = await hasStaffAccess(email);
      return json({ role: isStaff ? 'staff' : 'customer', email });
    },
  ],
  'GET /api/records/:kind': [
    requireAuth(), staffOnly,
    async ({ params }) => {
      try {
        const result = await db.list(tableFor(params.kind), { limit: 100 });
        return json({ items: result.items });
      } catch (e) {
        return error(e instanceof Error ? e.message : 'Unable to load records', 400);
      }
    },
  ],
  'POST /api/records/:kind': [
    requireAuth(), staffOnly,
    async ({ params, user, body }) => {
      try {
        const record = bodyObject(body);
        const name = String(record.name || '').trim();
        if (!name) return error('Name or reference is required', 400);
        const clean = { ...record, name, createdBy: user!.email || user!.userId, kind: params.kind, updatedAt: new Date().toISOString() };
        const [id] = await db.add(tableFor(params.kind), [clean]);
        if (!id) return error('Record could not be saved', 500);
        return json({ id, ...clean }, 201);
      } catch (e) {
        return error(e instanceof Error ? e.message : 'Unable to save record', 400);
      }
    },
  ],
  'DELETE /api/records/:kind/:id': [
    requireAuth(), staffOnly,
    async ({ params }) => {
      try {
        const [deleted] = await db.delete(tableFor(params.kind), [params.id]);
        if (!deleted) return error('Record not found', 404);
        return json({ deleted: true });
      } catch (e) {
        return error(e instanceof Error ? e.message : 'Unable to delete record', 400);
      }
    },
  ],
  'GET /api/staff': [
    requireAuth(), ownerOnly,
    async () => {
      const result = await db.list(STAFF_TABLE, { limit: 100 });
      return json({ items: result.items.filter(item => !item.system) });
    },
  ],
  'POST /api/staff': [
    requireAuth(), ownerOnly,
    async ({ body }) => {
      const email = String(bodyObject(body).email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid staff email address.', 400);
      if (email === OWNER_EMAIL) return error('The owner already has administrator access.', 400);
      const id = staffKey(email);
      const [existing] = await db.get<{ email: string; active: boolean }>(STAFF_TABLE, [id]);
      if (existing) {
        const [updated] = await db.tx.update(STAFF_TABLE, [{ id, record: { email, active: true, updatedAt: new Date().toISOString() } }], { patch: true });
        if (!updated) return error('Could not reactivate staff access.', 500);
      } else {
        const [created] = await db.tx.add(STAFF_TABLE, [{ id, email, active: true, createdAt: new Date().toISOString() }]);
        if (!created) return error('Staff member could not be added.', 500);
      }
      return json({ email, active: true }, 201);
    },
  ],
  'DELETE /api/staff/:id': [
    requireAuth(), ownerOnly,
    async ({ params }) => {
      if (params.id === staffKey(OWNER_EMAIL)) return error('The owner administrator cannot be removed.', 400);
      const [removed] = await db.delete(STAFF_TABLE, [params.id]);
      if (!removed) return error('Staff member not found.', 404);
      return json({ removed: true });
    },
  ],
  'POST /api/inquiries': [
    requireAuth(),
    async ({ user, body }) => {
      const data = bodyObject(body);
      const product = String(data.product || '').trim();
      if (!product) return error('Please enter the product or service you need.', 400);
      const record = {
        customerUserId: user!.userId,
        customerEmail: user!.email || '',
        customerName: String(data.customerName || user!.name || '').trim(),
        company: String(data.company || '').trim(),
        product,
        quantity: String(data.quantity || '').trim(),
        destination: String(data.destination || '').trim(),
        message: String(data.message || '').trim(),
        status: 'New',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const [id] = await db.add(INQUIRY_TABLE, [record]);
      if (!id) return error('Your inquiry could not be submitted. Please try again.', 500);
      return json({ id, ...record }, 201);
    },
  ],
  'GET /api/my-inquiries': [
    requireAuth(),
    async ({ user }) => {
      const result = await db.list(INQUIRY_TABLE, { limit: 100 });
      return json({ items: result.items.filter(item => item.customerUserId === user!.userId) });
    },
  ],
  'GET /api/inquiries': [
    requireAuth(), staffOnly,
    async () => {
      const result = await db.list(INQUIRY_TABLE, { limit: 100 });
      return json({ items: result.items });
    },
  ],

  'POST /api/ai/assist': [
    requireAuth(), staffOnly,
    async ({ body }) => {
      try {
        const data = bodyObject(body);
        const task = String(data.task || '');
        const inquiryId = String(data.inquiryId || '');
        if (!['triage', 'quote'].includes(task) || !inquiryId) return error('Choose an inquiry and a valid assistant task.', 400);
        const [inquiry] = await db.get<Record<string, any>>(INQUIRY_TABLE, [inquiryId]);
        if (!inquiry) return error('Inquiry not found.', 404);

        if (task === 'triage') {
          const result = await ai.generate({
            system: 'You are an experienced international trade inquiry coordinator for K.K International. Be concise, factual, and cautious. Never invent facts.',
            prompt: 'Analyze this customer inquiry. Return a short useful summary, priority, rationale and next action. Inquiry: ' + JSON.stringify({
              product: inquiry.product, quantity: inquiry.quantity, destination: inquiry.destination,
              company: inquiry.company, customerMessage: inquiry.message, status: inquiry.status,
            }),
            schema: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
                priority: { type: 'string', enum: ['High', 'Normal', 'Low'] },
                rationale: { type: 'string' },
                nextStep: { type: 'string' },
              },
              required: ['summary', 'priority', 'rationale', 'nextStep'],
            },
            maxTokens: 450,
            thinkingMode: 'FAST',
          });
          const analysis = parseAiObject(result.text);
          const update = {
            aiSummary: String(analysis.summary || ''),
            aiPriority: ['High', 'Normal', 'Low'].includes(String(analysis.priority)) ? String(analysis.priority) : 'Normal',
            aiRationale: String(analysis.rationale || ''),
            aiNextStep: String(analysis.nextStep || ''),
            aiAnalyzedAt: new Date().toISOString(),
          };
          const [saved] = await db.tx.update(INQUIRY_TABLE, [{ id: inquiryId, record: update }], { patch: true });
          if (!saved) return error('The inquiry analysis could not be saved.', 500);
          return json(update);
        }

        const productsResult = await db.list(tableFor('products'), { limit: 100 });
        const productInfo = productsResult.items.map((item: any) => ({
          name: item.name || '', category: item.category || '', sku: item.sku || '',
          country: item.country || '', unit: item.unit || '', notes: item.notes || '',
        }));
        const result = await ai.generate({
          system: 'You are a careful international trade quotation drafting assistant. Draft text for a human staff member to review. Never invent prices, stock, delivery dates, certifications, duties, shipping terms, or commitments. Use only supplied facts. If information is missing, mark it as needing confirmation.',
          prompt: 'Prepare a professional quotation draft response for this customer inquiry. Use relevant saved product catalogue details only when they clearly match. Do not create or guess a price; the staff member will enter the amount separately. Include a concise scope/specification summary, assumptions or missing details, and a clear invitation to confirm requirements. Inquiry: ' + JSON.stringify({
            product: inquiry.product, quantity: inquiry.quantity, destination: inquiry.destination,
            company: inquiry.company, customerMessage: inquiry.message,
          }) + ' Saved product catalogue: ' + JSON.stringify(productInfo),
          schema: {
            type: 'object',
            properties: {
              draftText: { type: 'string' },
              productMatch: { type: 'string' },
              pricingNote: { type: 'string' },
            },
            required: ['draftText', 'productMatch', 'pricingNote'],
          },
          maxTokens: 700,
          thinkingMode: 'FAST',
        });
        const draft = parseAiObject(result.text);
        return json({
          draftText: String(draft.draftText || ''),
          productMatch: String(draft.productMatch || 'No confirmed catalogue match'),
          pricingNote: String(draft.pricingNote || 'Enter and verify the quotation amount manually.'),
        });
      } catch (e) {
        return error(e instanceof Error ? e.message : 'The AI assistant is temporarily unavailable. Please try again.', 500);
      }
    },
  ],
  'PUT /api/inquiries/:id': [
    requireAuth(), staffOnly,
    async ({ params, body }) => {
      const data = bodyObject(body);
      const status = String(data.status || 'Under Review');
      const quotation = String(data.quotation || '');
      const currency = String(data.currency || 'USD');
      const response = String(data.response || '');
      const [updated] = await db.tx.update(INQUIRY_TABLE, [{
        id: params.id,
        record: { status, quotation, currency, response, updatedAt: new Date().toISOString() },
      }], { patch: true });
      if (!updated) return error('Inquiry not found or could not be updated.', 404);
      return json({ updated: true });
    },
  ],
  'DELETE /api/inquiries/:id': [
    requireAuth(), staffOnly,
    async ({ params }) => {
      const inquiryId = String(params.id || '').trim();
      if (!inquiryId || inquiryId.length > 256) return error('Invalid inquiry reference.', 400);
      const [removed] = await db.delete(INQUIRY_TABLE, [inquiryId]);
      if (!removed) return error('Inquiry not found or already deleted.', 404);
      return json({ deleted: true, id: inquiryId });
    },
  ],
});
