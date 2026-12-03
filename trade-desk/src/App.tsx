import { useEffect, useMemo, useState } from 'react';
import { auth } from './lib/auth';
import { api } from './lib/api';
import { supabase } from './lib/supabase';
import TransportDivision from './components/TransportDivision';
import {
  Anchor, Archive, ArrowDownToLine, ArrowLeft, ArrowUpRight, BarChart3, Boxes, Building2,
  BrainCircuit, CheckCircle2, CircleDollarSign, FileText, Globe2, LayoutDashboard,
  LogOut, Mail, Menu, Package, Plus, Reply, Search, Send, Sparkles, Trash2, Truck, Users, Wallet, X
} from 'lucide-react';

const OWNER_EMAIL = 'kmbajwa1972@gmail.com';
const modules = [
  { key: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { key: 'suppliers', label: 'Suppliers', icon: Building2 },
  { key: 'buyers', label: 'Buyers', icon: Users },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'payments', label: 'Payments', icon: Wallet },
  { key: 'import-sales', label: 'Import & Local Sales', icon: Boxes },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'inquiries', label: 'Customer inquiries', icon: FileText },
  { key: 'purchase-rfqs', label: 'Internal Purchase RFQs', icon: FileText },
];
const emptyForm = { name: '', country: '', contact: '', email: '', category: '', sku: '', quantity: '', unit: 'MT', currency: 'USD', amount: '', status: 'Pending', reference: '', origin: '', destination: '', date: '', notes: '' };
const labels = { suppliers: 'Supplier', buyers: 'Buyer', products: 'Product', payments: 'Payment' };
const money = (n, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(n || 0));

function SupplierQuotationPage() {
  const token = window.location.pathname.split('/').filter(Boolean).pop() || '';
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({ amount:'', unitPrice:'', currency:'USD', deliveryDays:'', validity:'', paymentTerms:'', notes:'' });
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  useEffect(() => { let active=true; api.get('/api/supplier-quotation/'+token).then(r=>{if(!active)return;setData(r.data);if(r.data.quote)setDraft(x=>({...x,...r.data.quote}));}).catch(e=>{if(active)setMessage(e.message||'This quotation link is unavailable.');}).finally(()=>{if(active)setBusy(false);}); return ()=>{active=false;}; }, [token]);
  const submit = async e => { e.preventDefault(); setBusy(true);setMessage('');try{await api.post('/api/supplier-quotation/'+token,draft);setData(x=>({...x,submitted:true,quote:draft}));setMessage('Your quotation has been submitted successfully. Thank you.');}catch(e){setMessage(e.message||'Could not submit quotation.');}finally{setBusy(false);} };
  if(busy&&!data&&!message)return <main className="login-screen"><section className="panel">Loading supplier quotation…</section></main>;
  if(!data)return <main className="login-screen"><section className="panel"><h1>Supplier quotation link</h1><p>{message||'This link is unavailable.'}</p></section></main>;
  const rfq=data.rfq;
  return <main className="login-screen"><section className="panel" style={{width:'min(760px,94vw)',margin:'32px auto'}}>
    <p className="eyebrow">K.K. INTERNATIONAL · SUPPLIER RESPONSE</p><h1>Submit your quotation</h1><p className="muted">Hello {data.supplierName}. This private link is for your company only.</p>
    <div className="quote-box"><h2>{rfq.product}</h2><p><b>RFQ:</b> {rfq.reference}</p><p><b>Quantity:</b> {rfq.quantity} {rfq.unit}</p><p><b>Destination:</b> {rfq.destination||'Not specified'}</p><p><b>Required delivery:</b> {rfq.requiredDate||'Please advise'}</p>{rfq.specification&&<p><b>Specification:</b> {rfq.specification}</p>}{rfq.notes&&<p><b>Buyer notes:</b> {rfq.notes}</p>}{(rfq.attachments||[]).length>0&&<div><b>RFQ documents</b>{rfq.attachments.map(file=><p key={file.path}><a href={file.url} target="_blank" rel="noreferrer" download>{file.name}</a></p>)}</div>}</div>
    {data.submitted&&<p className="notice">A quotation has already been submitted. You may update it before the link expires.</p>}
    <form className="form-grid" onSubmit={submit}>
      <label>Total quoted amount<input required type="number" min="0.01" step="any" value={draft.amount} onChange={e=>setDraft(x=>({...x,amount:e.target.value}))}/></label>
      <label>Currency<select value={draft.currency} onChange={e=>setDraft(x=>({...x,currency:e.target.value}))}>{['USD','EUR','PKR','CNY','MYR','TRY','AED','GBP','BRL'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Unit price<input required type="number" min="0.000001" step="any" value={draft.unitPrice} onChange={e=>setDraft(x=>({...x,unitPrice:e.target.value}))}/></label>
      <label>Delivery days<input required type="number" min="0" step="1" value={draft.deliveryDays} onChange={e=>setDraft(x=>({...x,deliveryDays:e.target.value}))}/></label>
      <label>Quotation validity<input required value={draft.validity} onChange={e=>setDraft(x=>({...x,validity:e.target.value}))} placeholder="e.g. 15 days"/></label>
      <label>Payment terms<input required value={draft.paymentTerms} onChange={e=>setDraft(x=>({...x,paymentTerms:e.target.value}))} placeholder="e.g. 30% advance, balance against documents"/></label>
      <label className="wide">Additional notes<textarea rows="3" value={draft.notes} onChange={e=>setDraft(x=>({...x,notes:e.target.value}))}/></label>
      <div className="wide"><button className="primary" disabled={busy}>{busy?'Submitting…':'Submit quotation'}</button></div>
    </form>{message&&<p className="notice">{message}</p>}<small className="muted">Link expires: {new Date(data.expiresAt).toLocaleString()}</small>
  </section></main>;
}

function App() {
  const [user, setUser] = useState(undefined);
  const [role, setRole] = useState('');
  const [entryMode, setEntryMode] = useState('choice');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginLinkSent, setLoginLinkSent] = useState(false);
  const [loginCode, setLoginCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [section, setSection] = useState(() => localStorage.getItem('kki-portal-mode') === 'transport' ? 'transport' : 'dashboard');
  const [records, setRecords] = useState({});
  const [inquiries, setInquiries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingRecordId, setEditingRecordId] = useState('');
  const [importTab, setImportTab] = useState('import_purchases');
  const [importForm, setImportForm] = useState({});
  const [paymentTab, setPaymentTab] = useState('register');
  const [paymentForm, setPaymentForm] = useState({ category:'Import purchase', sourceKey:'', party:'', amount:'', currency:'PKR', date:new Date().toISOString().slice(0,10), method:'Bank', bankReference:'', notes:'' });
  const [mobileNav, setMobileNav] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [inquiryDraft, setInquiryDraft] = useState({ customerName: '', company: '', product: '', quantity: '', destination: '', message: '' });
  const [quoteDrafts, setQuoteDrafts] = useState({});
  const [rfqDraft, setRfqDraft] = useState({ product:'', specification:'', quantity:'', unit:'MT', destination:'', requiredDate:'', currency:'USD', notes:'', supplierIds:[] });
  const [editingRfqId, setEditingRfqId] = useState('');
  const [rfqAttachments, setRfqAttachments] = useState([]);
  const [rfqFiles, setRfqFiles] = useState([]);
  const [rfqRemovedAttachments, setRfqRemovedAttachments] = useState([]);
  const [rfqQuotes, setRfqQuotes] = useState({});
  const [rfqBusy, setRfqBusy] = useState('');
  const [aiBusy, setAiBusy] = useState('');
  const currencies = ['USD', 'PKR', 'EUR', 'GBP', 'CNY', 'MYR', 'AED', 'SAR', 'TRY'];
  const [gmailStatus, setGmailStatus] = useState(null);
  const [gmailBusy, setGmailBusy] = useState(false);

  const [emailMessages, setEmailMessages] = useState([]);
  const [emailNextPageToken, setEmailNextPageToken] = useState(null);
  const [emailSelected, setEmailSelected] = useState(null);
  const [emailDraft, setEmailDraft] = useState({ to: '', subject: '', body: '' });
  const [emailCompose, setEmailCompose] = useState(false);
  const [emailQuery, setEmailQuery] = useState('in:inbox');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [emailAttachmentBusy, setEmailAttachmentBusy] = useState('');
  const [emailInquiryOpen, setEmailInquiryOpen] = useState(false);
  const [emailInquiryDraft, setEmailInquiryDraft] = useState({ company: '', product: '', quantity: '', destination: '' });

  const [dashboardRange, setDashboardRange] = useState('90');
  const [dashboardCurrency, setDashboardCurrency] = useState('PKR');
  const [reportPeriod, setReportPeriod] = useState('monthly');

  useEffect(() => {
    let active = true;
    const unsubscribe = auth.onAuthStateChange(current => {
      if (!active) return;
      setUser(current);
      if (!current) {
        setRole('');
        return;
      }
      // Supabase processes the email-link callback asynchronously. React to
      // INITIAL_SESSION / SIGNED_IN so the app doesn't remain on the login card.
      void api.get('/api/session').then(response => {
        if (active) setRole(response.data.role);
      }).catch(e => {
        if (!active) return;
        setError(e?.response?.data?.error || e.message || 'Could not verify account access.');
        setRole('denied');
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loadStaffData = async () => {
    setLoading(true);
    setError('');
    try {
      const keys = ['suppliers', 'buyers', 'products', 'payments', 'import_purchases', 'import_expenses', 'stock_receipts', 'local_sales', 'purchase_rfqs'];
      const results = await Promise.all(keys.map(async key => [key, (await api.get('/api/records/' + key)).data.items || []]));
      setRecords(Object.fromEntries(results));
      const inquiryResult = await api.get('/api/inquiries');
      setInquiries(inquiryResult.data.items || []);
      if (role === 'owner') {
        const staffResult = await api.get('/api/staff');
        setStaff(staffResult.data.items || []);
      }
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Could not load the trade desk.');
    } finally { setLoading(false); }
  };
  const loadCustomerData = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/api/my-inquiries');
      setInquiries(response.data.items || []);
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Could not load your portal.');
    } finally { setLoading(false); }
  };
  useEffect(() => {
    if ((role === 'owner' || role === 'staff') && localStorage.getItem('kki-portal-mode') === 'transport') {
      setSection('transport');
    }
    if (role === 'owner' || role === 'staff') loadStaffData();
    if (role === 'customer') loadCustomerData();
    if (role === 'owner') refreshGmailStatus();
  }, [role]);

  const refreshGmailStatus = async () => {
    setGmailBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await api.get('/api/email/google/status');
      setGmailStatus(response.data);
      setNotice(response.data.connected ? 'Gmail connection is active.' : response.data.configured ? 'Google credentials are ready. Gmail is not connected yet.' : 'Google Gmail setup needs attention.');
    } catch (e) {
      const message = e?.response?.data?.error || e.message || 'Could not check Gmail connection.';
      setGmailStatus({ configured: false, connected: false, error: message });
      setError('Gmail status check failed: ' + message);
    } finally {
      setGmailBusy(false);
    }
  };

  const loadEmails = async (query = emailQuery, append = false, pageToken = null) => {
    setEmailLoading(true); setError('');
    try {
      const page = pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '';
      const response = await api.get('/api/email/messages?maxResults=5&q=' + encodeURIComponent(query) + page);
      setEmailMessages(old => append ? [...old, ...(response.data.messages || [])] : (response.data.messages || []));
      setEmailNextPageToken(response.data.nextPageToken || null);
      if (!append) setEmailSelected(null);
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not load Gmail messages.'); }
    finally { setEmailLoading(false); }
  };
  const openEmail = async id => {
    setEmailLoading(true); setError('');
    try {
      const response = await api.get('/api/email/messages/' + encodeURIComponent(id));
      setEmailSelected(response.data);
      if (response.data.unread) {
        await api.post('/api/email/messages/' + encodeURIComponent(id) + '/action', { action: 'read' });
        setEmailMessages(old => old.map(item => item.id === id ? { ...item, unread: false } : item));
      }
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not open this email.'); }
    finally { setEmailLoading(false); }
  };
  const downloadEmailAttachment = async file => {
    if (!emailSelected || !file?.partId) return;
    setEmailAttachmentBusy(file.partId); setError('');
    try {
      const response = await api.get('/api/email/messages/' + encodeURIComponent(emailSelected.id) + '/attachments/' + encodeURIComponent(file.partId));
      const encoded = String(response.data.data || '').replace(/-/g, '+').replace(/_/g, '/');
      const binary = atob(encoded + '='.repeat((4 - encoded.length % 4) % 4));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const blob = new Blob([bytes], { type: response.data.mimeType || file.mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = response.data.filename || file.filename || 'attachment';
      document.body.appendChild(link); link.click(); link.remove();
      URL.revokeObjectURL(url);
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Attachment download failed.'); }
    finally { setEmailAttachmentBusy(''); }
  };
  const sendEmail = async e => {
    e.preventDefault(); setEmailSending(true); setError('');
    try {
      await api.post('/api/email/send', { ...emailDraft, ...(emailSelected && emailCompose ? { threadId: emailSelected.threadId, inReplyTo: emailSelected.messageId, references: [emailSelected.references, emailSelected.messageId].filter(Boolean).join(' ') } : {}) });
      setNotice('Email sent successfully through Gmail.');
      setEmailCompose(false); setEmailDraft({ to: '', subject: '', body: '' }); setEmailSelected(null);
      await loadEmails('in:sent');
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Email could not be sent.'); }
    finally { setEmailSending(false); }
  };
  const replyToEmail = () => {
    if (!emailSelected) return;
    const address = (emailSelected.from.match(/<([^>]+)>/) || [null, emailSelected.from])[1] || '';
    setEmailDraft({ to: address, subject: emailSelected.subject.startsWith('Re:') ? emailSelected.subject : 'Re: ' + emailSelected.subject, body: '\\n\\n--- Original message ---\\n' + emailSelected.body });
    setEmailCompose(true);
  };
  const emailAction = async action => {
    if (!emailSelected) return;
    setEmailLoading(true); setError('');
    try {
      await api.post('/api/email/messages/' + encodeURIComponent(emailSelected.id) + '/action', { action });
      setNotice(action === 'trash' ? 'Email moved to Gmail Trash. It is not permanently deleted.' : 'Email updated.');
      setEmailSelected(null); await loadEmails(emailQuery);
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Email action failed.'); }
    finally { setEmailLoading(false); }
  };

  const startEmailInquiry = () => {
    if (!emailSelected || (emailSelected.labels || []).includes('SENT')) return;
    const senderName = emailSelected.from.replace(/<[^>]+>/, '').replace(/\"/g, '').trim();
    setEmailInquiryDraft({ company: senderName, product: '', quantity: '', destination: '' });
    setEmailInquiryOpen(true);
    setError('');
  };
  const convertEmailToInquiry = async e => {
    e.preventDefault();
    if (!emailSelected) return;
    setEmailSending(true);
    setError('');
    try {
      const response = await api.post('/api/email/messages/' + encodeURIComponent(emailSelected.id) + '/convert', emailInquiryDraft);
      setNotice(response.data.alreadyConverted ? 'This email was already converted to a customer inquiry.' : 'Email converted to a new customer inquiry.');
      setEmailInquiryOpen(false);
      await loadStaffData();
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Email could not be converted to an inquiry.');
    } finally { setEmailSending(false); }
  };

  const connectGmail = async () => {
    setGmailBusy(true); setError('');
    try {
      const response = await api.get('/api/email/google/start');
      const authorizationUrl = response.data.authorizationUrl;
      if (!authorizationUrl || !authorizationUrl.startsWith('https://accounts.google.com/')) throw new Error('Google authorization link was not returned.');
      window.location.assign(authorizationUrl);
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Could not start Google authorization.');
      setGmailBusy(false);
    }
  };

  const all = Object.values(records).flat();
  const dashboardRecords = useMemo(() => {
    const cutoff = dashboardRange === 'all' ? null : new Date(Date.now() - Number(dashboardRange) * 86400000);
    const grouped = Object.fromEntries(Object.entries(records).map(([kind, items]) => [kind, (items || []).filter(record => {
      if (!cutoff) return true;
      const rawDate = record.createdAt || record.date;
      if (!rawDate) return true;
      const parsed = new Date(rawDate);
      return Number.isNaN(parsed.getTime()) || parsed >= cutoff;
    })]));
    const safeGrouped = {
      suppliers: [],
      buyers: [],
      products: [],
      payments: [],
      import_purchases: [], import_expenses: [], stock_receipts: [], local_sales: [],
      ...grouped,
    };
    return { ...safeGrouped, all: Object.entries(grouped).flatMap(([kind, items]) => items.map(record => ({ ...record, recordType: kind }))) };
  }, [records, dashboardRange]);
  const dashboardInquiries = (inquiries || []).filter(item => dashboardRange === 'all' || !item.createdAt || new Date(item.createdAt) >= new Date(Date.now() - Number(dashboardRange) * 86400000));
  const dashboardTrend = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - (5 - index));
    const next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const count = dashboardRecords.all.filter(record => { const rawDate = record.createdAt || record.date; if (!rawDate) return false; const parsed = new Date(rawDate); return !Number.isNaN(parsed.getTime()) && parsed >= date && parsed < next; }).length;
    return { label: date.toLocaleDateString('en', { month: 'short' }), count };
  }), [dashboardRecords]);
  const dashboardTrendMax = Math.max(1, ...dashboardTrend.map(item => item.count));
  const dashboardCountries = useMemo(() => {
    const counts = {};
    dashboardRecords.all.forEach(record => { const country = String(record.country || record.destination || record.origin || '').trim(); if (country) counts[country] = (counts[country] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [dashboardRecords]);
  const dashboardCountryMax = Math.max(1, ...dashboardCountries.map(item => item[1]));
  const filtered = useMemo(() => (records[section] || []).filter(r => JSON.stringify(r).toLowerCase().includes(search.toLowerCase())), [records, section, search]);

  const importTabs = [
    { key: 'import_purchases', label: 'Import purchases', fields: [['name','Import / invoice reference','text'],['supplier','Foreign supplier','text'],['product','Product','text'],['quantity','Quantity','number'],['unit','Unit (MT, KG, PCS)','text'],['invoiceCurrency','Invoice currency','text'],['invoiceAmount','Foreign invoice amount','number'],['bankPkrAmount','Bank converted amount (PKR)','number'],['bankReference','Bank / LC reference','text'],['date','Invoice date','date'],['notes','Notes','text']] },
    { key: 'import_expenses', label: 'Import expenses', fields: [['purchaseRef','Import invoice reference','text'],['lcChargesPKR','L/C charges (PKR)','number'],['freightPKR','Freight (PKR)','number'],['insurancePKR','Insurance (PKR)','number'],['customsDutyPKR','Customs duty (PKR)','number'],['clearingPKR','Clearing (PKR)','number'],['portChargesPKR','Port charges (PKR)','number'],['transportationPKR','Transportation (PKR)','number'],['otherExpensesPKR','Other expenses (PKR)','number'],['date','Payment date','date'],['notes','Notes','text']] },
    { key: 'stock_receipts', label: 'Goods received', fields: [['purchaseRef','Import invoice reference','text'],['product','Product','text'],['quantity','Received quantity','number'],['unit','Unit (MT, KG, PCS)','text'],['date','Receipt date','date'],['notes','Warehouse / notes','text']] },
    { key: 'local_sales', label: 'Local sales', fields: [['name','Sales invoice number','text'],['buyer','Local buyer','text'],['product','Product','text'],['quantity','Quantity sold','number'],['unit','Unit (MT, KG, PCS)','text'],['unitPricePKR','Sale price per unit (PKR)','number'],['date','Sale date','date'],['notes','Notes','text']] },
  ];
  const currentImportTab = importTabs.find(t => t.key === importTab) || importTabs[0];
  const importStock = useMemo(() => {
    const stock = {};
    (records.stock_receipts || []).forEach(r => { const k=String(r.product||'').trim().toLowerCase(); if(k) stock[k]=(stock[k]||0)+Number(r.quantity||0); });
    (records.local_sales || []).forEach(r => { const k=String(r.product||'').trim().toLowerCase(); if(k) stock[k]=(stock[k]||0)-Number(r.quantity||0); });
    return Object.entries(stock).map(([product,quantity])=>({product,quantity}));
  }, [records]);
  const expenseInvoiceRef = String(importForm.purchaseRef || '').trim().toLowerCase();
  const linkedImportPurchase = (records.import_purchases || []).find(r => String(r.name || '').trim().toLowerCase() === expenseInvoiceRef);
  const bankConvertedAmountPKR = Number(linkedImportPurchase?.bankPkrAmount || 0);
  const savedExpensesPKR = (records.import_expenses || [])
    .filter(r => String(r.purchaseRef || r.name || '').trim().toLowerCase() === expenseInvoiceRef)
    .reduce((sum, r) => sum + Number(r.totalExpensesPKR ?? r.amountPKR ?? 0), 0);
  const currentExpensesPKR = ['lcChargesPKR','freightPKR','insurancePKR','customsDutyPKR','clearingPKR','portChargesPKR','transportationPKR','otherExpensesPKR']
    .reduce((sum, key) => sum + Number(importForm[key] || 0), 0);
  const consignmentTotalCostPKR = bankConvertedAmountPKR + savedExpensesPKR + currentExpensesPKR;
  const localSaleTotalPKR = Number(importForm.quantity || 0) * Number(importForm.unitPricePKR || 0);
  const localSaleReceivedPKR = Number(importForm.receivedPKR || 0);
  const localSaleBalancePKR = localSaleTotalPKR - localSaleReceivedPKR;
  const paymentLedger = records.payments || [];
  const linkedPaymentTotal = (type, id) => paymentLedger.filter(p => p.sourceType === type && String(p.sourceId) === String(id)).reduce((sum,p) => sum + Number(p.amount || 0), 0);
  const paymentObligations = useMemo(() => {
    const payables = [];
    (records.import_purchases || []).forEach(item => {
      const total = Number(item.bankPkrAmount || 0), paid = linkedPaymentTotal('import_purchases', item.id);
      if (total > 0) payables.push({ key:'import_purchases:'+item.id, sourceType:'import_purchases', sourceId:item.id, category:'Import purchase', direction:'outgoing', party:item.supplier||'Supplier not specified', reference:item.name||'Import purchase', currency:'PKR', total, paid, balance:Math.max(0,total-paid) });
    });
    (records.import_expenses || []).forEach(item => {
      const total = Number(item.totalExpensesPKR ?? item.amountPKR ?? 0), paid = linkedPaymentTotal('import_expenses', item.id);
      if (total > 0) {
        const purchase = (records.import_purchases || []).find(p => String(p.name||'').trim().toLowerCase() === String(item.purchaseRef||item.name||'').trim().toLowerCase());
        payables.push({ key:'import_expenses:'+item.id, sourceType:'import_expenses', sourceId:item.id, category:'Import expense', direction:'outgoing', party:purchase?.supplier||'Service provider / expense', reference:item.purchaseRef||item.name||'Import expense', currency:'PKR', total, paid, balance:Math.max(0,total-paid) });
      }
    });
    const receivables = [];
    (records.local_sales || []).forEach(item => {
      const total=Number(item.amountPKR||0), ledgerReceived=linkedPaymentTotal('local_sales',item.id);
      const openingReceived=Math.max(0,Number(item.receivedPKR||0)-ledgerReceived), received=openingReceived+ledgerReceived;
      if(total>0) receivables.push({key:'local_sales:'+item.id,sourceType:'local_sales',sourceId:item.id,category:'Local sale',direction:'incoming',party:item.buyer||'Buyer not specified',reference:item.name||'Sales invoice',currency:'PKR',total,paid:received,balance:Math.max(0,total-received)});
    });
    return {payables,receivables};
  }, [records]);
  const paymentSourceOptions = [...paymentObligations.payables,...paymentObligations.receivables].filter(x=>x.balance>0);
  const reportData = useMemo(() => {
    const now = new Date();
    let start;
    let end;
    if (reportPeriod === 'monthly') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    } else if (reportPeriod === 'quarterly') {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      start = new Date(now.getFullYear(), quarterStartMonth, 1);
      end = new Date(now.getFullYear(), quarterStartMonth + 3, 1);
    } else {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear() + 1, 0, 1);
    }
    const inRange = item => {
      const raw = item.date || item.createdAt;
      if (!raw) return false;
      const date = new Date(raw);
      return !Number.isNaN(date.getTime()) && date >= start && date < end;
    };
    const sum = (items, field) => (items || []).filter(inRange).reduce((total, item) => total + Number(item[field] || 0), 0);
    const purchases = (records.import_purchases || []).filter(inRange);
    const expenses = (records.import_expenses || []).filter(inRange);
    const sales = (records.local_sales || []).filter(inRange);
    const receipts = (records.stock_receipts || []).filter(inRange);
    const purchasePKR = purchases.reduce((total, item) => total + Number(item.bankPkrAmount || 0), 0);
    const expensesPKR = expenses.reduce((total, item) => total + Number(item.totalExpensesPKR ?? item.amountPKR ?? 0), 0);
    return {
      label: reportPeriod === 'monthly' ? start.toLocaleDateString('en-US', {month:'long',year:'numeric'}) : reportPeriod === 'quarterly' ? 'Q' + (Math.floor(now.getMonth()/3)+1) + ' ' + now.getFullYear() : String(now.getFullYear()),
      purchasePKR, expensesPKR, consignmentPKR: purchasePKR + expensesPKR,
      salesPKR: sum(sales,'amountPKR'), receivedPKR: sum(sales,'receivedPKR'), balancePKR: sum(sales,'balancePKR'),
      saleCount: sales.length, receiptCount: receipts.length,
      receivedQuantity: receipts.reduce((total,item)=>total+Number(item.quantity||0),0),
    };
  }, [records, reportPeriod]);

  const saveImportRecord = async e => {
    e.preventDefault(); setLoading(true); setError('');
    const payload = { ...importForm, name: ['import_expenses','stock_receipts'].includes(importTab) ? String(importForm.purchaseRef||'').trim() : String(importForm.name||'').trim(), createdAt: new Date().toISOString() };
    if (!payload.name) { setError(['import_expenses','stock_receipts'].includes(importTab) ? 'Enter the import invoice reference.' : 'Enter a reference or invoice number.'); setLoading(false); return; }
    if (importTab === 'local_sales') {
      const available = importStock.find(x=>x.product===String(payload.product||'').trim().toLowerCase())?.quantity || 0;
      if (Number(payload.quantity||0) <= 0 || Number(payload.quantity||0) > available) { setError('Sale quantity exceeds available stock. Available: '+available); setLoading(false); return; }
      payload.amountPKR = Number(payload.quantity||0) * Number(payload.unitPricePKR||0);
      payload.receivedPKR = Number(payload.receivedPKR||0);
      payload.balancePKR = payload.amountPKR - payload.receivedPKR;
    }
    if (importTab === 'import_purchases') { payload.quantity=Number(payload.quantity||0); payload.invoiceAmount=Number(payload.invoiceAmount||0); payload.bankPkrAmount=Number(payload.bankPkrAmount||0); }
    if (importTab === 'import_expenses') { ['lcChargesPKR','freightPKR','insurancePKR','customsDutyPKR','clearingPKR','portChargesPKR','transportationPKR','otherExpensesPKR'].forEach(key => { payload[key] = Number(payload[key] || 0); }); payload.totalExpensesPKR = ['lcChargesPKR','freightPKR','insurancePKR','customsDutyPKR','clearingPKR','portChargesPKR','transportationPKR','otherExpensesPKR'].reduce((sum,key) => sum + payload[key], 0); }
    if (importTab === 'stock_receipts') payload.quantity=Number(payload.quantity||0);
    try {
      await api.post('/api/records/'+importTab,payload);
      setImportForm({}); await loadStaffData(); setNotice(currentImportTab.label+' record saved.');
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not save this record.'); }
    finally { setLoading(false); }
  };

  const savePayment = async e => {
    e.preventDefault(); setLoading(true); setError('');
    const source=paymentSourceOptions.find(item=>item.key===paymentForm.sourceKey), amount=Number(paymentForm.amount||0);
    if(!amount||amount<=0){setError('Enter a payment amount greater than zero.');setLoading(false);return;}
    if(paymentForm.category!=='Other business payment'&&!source){setError('Select an outstanding invoice or expense first.');setLoading(false);return;}
    if(source&&amount>source.balance+0.000001){setError('Payment cannot exceed the outstanding balance of '+money(source.balance,source.currency)+'.');setLoading(false);return;}
    const payload={name:source?.party||paymentForm.party||'Other business payment',party:source?.party||paymentForm.party||'',direction:source?.direction||(paymentForm.category==='Local sale'?'incoming':'outgoing'),category:source?.category||paymentForm.category,sourceType:source?.sourceType||'',sourceId:source?.sourceId||'',reference:source?.reference||'',amount,currency:source?.currency||paymentForm.currency||'PKR',date:paymentForm.date||new Date().toISOString().slice(0,10),method:paymentForm.method||'Bank',bankReference:paymentForm.bankReference||'',status:!source?'Paid':amount+0.000001>=source.balance?'Paid':'Partially Paid',notes:paymentForm.notes||'',createdAt:new Date().toISOString()};
    try{
      await api.post('/api/records/payments',payload);
      if(source?.sourceType==='local_sales'){
        const sale=(records.local_sales||[]).find(item=>String(item.id)===String(source.sourceId));
        if(sale){const nextReceived=Number(sale.receivedPKR||0)+amount;await api.put('/api/records/local_sales/'+sale.id,{...sale,receivedPKR:nextReceived,balancePKR:Math.max(0,Number(sale.amountPKR||0)-nextReceived)});}
      }
      setPaymentForm({category:'Import purchase',sourceKey:'',party:'',amount:'',currency:'PKR',date:new Date().toISOString().slice(0,10),method:'Bank',bankReference:'',notes:''});
      await loadStaffData();setNotice(source?.direction==='incoming'?'Customer receipt recorded and linked to the sales invoice.':'Payment recorded and linked to the selected record.');
    }catch(e){setError(e?.response?.data?.error||e.message||'Could not save payment.');}
    finally{setLoading(false);}
  };
  const updateForm = (key, value) => setForm(old => ({ ...old, [key]: value }));
  const signIn = mode => {
    localStorage.setItem('kki-portal-mode', mode);
    sessionStorage.setItem('kki-entry-mode', mode);
    setSection(mode === 'transport' ? 'transport' : 'dashboard');
    setEntryMode(mode);
    setLoginLinkSent(false);
    setError('');
  };
  const sendLoginLink = async e => {
    e.preventDefault();
    setError('');
    try {
      await auth.signInWithRedirect(loginEmail);
      setLoginLinkSent(true);
      setNotice('A sign-in code has been sent. Enter the 8-digit code from your email below.');
    } catch (e) { setError(e.message || 'Unable to send the sign-in link. Please retry.'); }
  };
  const verifyLoginCode = async e => {
    e.preventDefault();
    setError('');
    setVerifyingCode(true);
    try {
      await auth.verifyEmailCode(loginEmail, loginCode);
      setNotice('Code verified. Opening your secure workspace…');
    } catch (e) {
      setError(e.message || 'The code is invalid or has expired. Request a new code.');
    } finally {
      setVerifyingCode(false);
    }
  };
  const signOut = async () => { await auth.signOut(); localStorage.removeItem('kki-portal-mode'); sessionStorage.removeItem('kki-entry-mode'); setSection('dashboard'); setUser(null); setRole(''); setEntryMode('choice'); setInquiries([]); setRecords({}); };
  const saveRecord = async e => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const payload={ ...form, amount: Number(form.amount || 0), quantity: Number(form.quantity || 0) };
      if(editingRecordId) {
        const existing=(records[section]||[]).find(x=>x.id===editingRecordId);
        await api.put('/api/records/' + section + '/' + encodeURIComponent(editingRecordId), {...existing,...payload,updatedAt:new Date().toISOString()});
      } else {
        await api.post('/api/records/' + section, {...payload,createdAt:new Date().toISOString()});
      }
      setModal(false); setForm(emptyForm); setEditingRecordId(''); await loadStaffData(); setNotice(editingRecordId?'Company information updated successfully.':'Record saved successfully.');
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not save record.'); }
    finally { setLoading(false); }
  };
  const editCompanyRecord = record => {
    setForm({...emptyForm,...record});
    setEditingRecordId(record.id);
    setModal(true);
    setError('');
    setNotice('Edit company information. Changes will be saved to the existing supplier record.');
  };
  const removeRecord = async (kind, id) => {
    if (!window.confirm('Delete this record permanently?')) return;
    try { await api.delete('/api/records/' + kind + '/' + id); await loadStaffData(); }
    catch (e) { setError(e?.response?.data?.error || 'Could not delete record.'); }
  };
  const exportCsv = () => {
    const rows = records[section] || [];
    const cols = ['name','country','contact','email','category','sku','quantity','unit','currency','amount','status','reference','origin','destination','date','notes'];
    const csv = [cols.join(','), ...rows.map(r => cols.map(k => '"' + String(r[k] ?? '').replaceAll('"', '""') + '"').join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = section + '.csv'; a.click(); URL.revokeObjectURL(url);
  };
  const submitInquiry = async e => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      await api.post('/api/inquiries', inquiryDraft);
      setInquiryDraft({ customerName: '', company: '', product: '', quantity: '', destination: '', message: '' });
      await loadCustomerData(); setNotice('Your inquiry has been sent to K.K International.');
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not submit inquiry.'); }
    finally { setLoading(false); }
  };
  const addStaff = async e => {
    e.preventDefault(); setLoading(true); setError('');
    try { await api.post('/api/staff', { email: staffEmail }); setStaffEmail(''); await loadStaffData(); setNotice('Staff access has been enabled.'); }
    catch (e) { setError(e?.response?.data?.error || e.message || 'Could not add staff member.'); }
    finally { setLoading(false); }
  };
  const removeStaff = async id => {
    if (!window.confirm('Remove this staff member’s access?')) return;
    try { await api.delete('/api/staff/' + id); await loadStaffData(); }
    catch (e) { setError(e?.response?.data?.error || e.message || 'Could not remove staff access.'); }
  };

  const createPurchaseRfq = async e => {
    e.preventDefault(); setRfqBusy('create'); setError('');
    const suppliers=(records.suppliers||[]).filter(x=>rfqDraft.supplierIds.includes(String(x.id)));
    if(!suppliers.length){setError('Select at least one supplier.');setRfqBusy('');return;}
    const editing=(records.purchase_rfqs||[]).find(x=>x.id===editingRfqId);
    const reference=editing?.reference||('PRFQ-'+new Date().toISOString().slice(0,10).replaceAll('-','')+'-'+String(Date.now()).slice(-5));
    const payload={...(editing||{}),name:reference,reference,...rfqDraft,quantity:Number(rfqDraft.quantity),supplierIds:suppliers.map(x=>String(x.id)),suppliers:suppliers.map(x=>({id:String(x.id),name:x.name,email:x.email||''}))};
    try{
      let saved;
      if(editing){saved=await api.put('/api/records/purchase_rfqs/'+encodeURIComponent(editing.id),payload);}
      else {saved=await api.post('/api/records/purchase_rfqs', {...payload,attachments:[],quotations:[],sentTo:[],status:'Draft',createdAt:new Date().toISOString(),createdBy:user.email});}
      const rfqId=editing?.id||saved.data.id;
      if(!rfqId)throw new Error('RFQ was saved but its record ID was not returned.');
      const uploaded=[];
      for(const file of rfqFiles){
        const signed=await api.post('/api/rfq-attachments/sign',{rfqId,filename:file.name,contentType:file.type,size:file.size});
        const {error:uploadError}=await supabase.storage.from('rfq-attachments').uploadToSignedUrl(signed.data.path,signed.data.token,file,{contentType:file.type});
        if(uploadError)throw uploadError;
        uploaded.push({path:signed.data.path,name:file.name,size:file.size,mimeType:file.type});
      }
      const attachmentMetadata=[...rfqAttachments.map(({url,...item})=>item),...uploaded];
      if(uploaded.length||rfqRemovedAttachments.length||!editing){
        await api.put('/api/records/purchase_rfqs/'+encodeURIComponent(rfqId),{...payload,attachments:attachmentMetadata});
      }
      if(rfqRemovedAttachments.length)await api.post('/api/rfq-attachments/remove',{rfqId,paths:rfqRemovedAttachments});
      setRfqDraft({product:'',specification:'',quantity:'',unit:'MT',destination:'',requiredDate:'',currency:'USD',notes:'',supplierIds:[]});
      setRfqAttachments([]);setRfqFiles([]);setRfqRemovedAttachments([]);setEditingRfqId('');
      await loadStaffData();setNotice('RFQ '+reference+(uploaded.length?' saved with '+uploaded.length+' attachment(s).':editing?' updated.':' created.'));
    }
    catch(e){setError(e?.response?.data?.error||e.message||'Could not save RFQ.');}finally{setRfqBusy('');}
  };
  const editPurchaseRfq = rfq => {
    if((rfq.sentTo||[]).length || (rfq.quotations||[]).length || rfq.status==='Approved'){
      setError('Only RFQs with no supplier emails sent or quotations received can be edited.');return;
    }
    setRfqDraft({product:rfq.product||'',specification:rfq.specification||'',quantity:String(rfq.quantity??''),unit:rfq.unit||'MT',destination:rfq.destination||'',requiredDate:rfq.requiredDate||'',currency:rfq.currency||'USD',notes:rfq.notes||'',supplierIds:(rfq.suppliers||[]).map(s=>String(s.id))});
    setRfqAttachments(rfq.attachments||[]);setRfqFiles([]);setRfqRemovedAttachments([]);
    setEditingRfqId(rfq.id);setError('');setNotice('Editing '+rfq.reference+'. Update the fields above and save changes.');
    window.scrollTo({top:0,behavior:'smooth'});
  };
  const cancelEditPurchaseRfq = () => {
    setRfqDraft({product:'',specification:'',quantity:'',unit:'MT',destination:'',requiredDate:'',currency:'USD',notes:'',supplierIds:[]});
    setEditingRfqId('');setRfqAttachments([]);setRfqFiles([]);setRfqRemovedAttachments([]);
  };
  const deletePurchaseRfq = async rfq => {
    const sentCount=(rfq.sentTo||[]).length;
    const warning=sentCount
      ? 'Delete '+rfq.reference+' permanently? '+sentCount+' supplier email(s) have already been sent. Their private quotation links will stop working, but sent emails cannot be recalled.'
      : 'Delete '+rfq.reference+' permanently? This also removes its private quotation links.';
    if(!window.confirm(warning))return;
    setRfqBusy(rfq.id);setError('');
    try{
      await api.delete('/api/records/purchase_rfqs/'+encodeURIComponent(rfq.id));
      if(editingRfqId===rfq.id)cancelEditPurchaseRfq();
      await loadStaffData();setNotice('RFQ '+rfq.reference+' deleted. Any supplier links for it are no longer valid.');
    }catch(e){setError(e?.response?.data?.error||e.message||'Could not delete RFQ.');}
    finally{setRfqBusy('');}
  };

  const sendPurchaseRfq = async rfq => {
    const sent=[...(rfq.sentTo||[])],failed=[];
    const targets=(rfq.suppliers||[]).filter(x=>x.email&&!sent.some(y=>y.supplierId===x.id));
    if(!targets.length){setError('No unsent supplier email addresses are available. Check the supplier records.');return;}
    if(!window.confirm('Generate private quotation links and email this RFQ separately to '+targets.length+' supplier(s)?'))return;
    setRfqBusy(rfq.id);setError('');
    try {
      const generated=await api.post('/api/purchase-rfqs/'+encodeURIComponent(rfq.id)+'/supplier-links',{baseUrl:window.location.origin,excludeSupplierIds:sent.map(x=>String(x.supplierId))});
      for(const link of generated.data.links){
        const supplier=(rfq.suppliers||[]).find(x=>String(x.id)===link.supplierId);
        if(!supplier||sent.some(x=>x.supplierId===link.supplierId))continue;
        const subject='Request for Quotation - '+rfq.reference+' - '+rfq.product;
        const body='Dear '+supplier.name+',\\n\\nPlease submit your quotation using your private supplier link below.\\n\\n'+link.url+'\\n\\nRFQ: '+rfq.reference+'\\nProduct: '+rfq.product+'\\nQuantity: '+rfq.quantity+' '+rfq.unit+'\\nDestination: '+(rfq.destination||'Please advise')+'\\n\\nPlease complete all quotation fields through the link. This link is private to your company and expires in 30 days.\\n\\nRegards,\\nK.K. International';
        try{await api.post('/api/email/send',{to:supplier.email,subject,body});sent.push({supplierId:supplier.id,supplierName:supplier.name,email:supplier.email,sentAt:new Date().toISOString()});}
        catch(e){failed.push(supplier.name+': '+(e?.response?.data?.error||e.message||'Send failed'));}
      }
      await api.put('/api/records/purchase_rfqs/'+encodeURIComponent(rfq.id),{...rfq,sentTo:sent,status:sent.length?'Sent to suppliers':rfq.status});
      await loadStaffData();setNotice(sent.length+' supplier quotation link email(s) sent.');if(failed.length)setError(failed.join(' | '));
    } catch(e){setError(e?.response?.data?.error||e.message||'Could not generate supplier links.');} finally{setRfqBusy('');}
  };
  const saveRfqQuote = async (rfq,supplier) => {
    const d=rfqQuotes[rfq.id+':'+supplier.id]||{};
    const quote={supplierId:supplier.id,supplierName:supplier.name,email:supplier.email||'',amount:Number(d.amount||0),currency:d.currency||rfq.currency||'USD',unitPrice:Number(d.unitPrice||0),deliveryDays:d.deliveryDays||'',validity:d.validity||'',paymentTerms:d.paymentTerms||'',notes:d.notes||'',receivedAt:new Date().toISOString()};
    const quotations=[...(rfq.quotations||[]).filter(x=>x.supplierId!==supplier.id),quote];
    setRfqBusy(rfq.id);
    try{await api.put('/api/records/purchase_rfqs/'+encodeURIComponent(rfq.id),{...rfq,quotations,status:'Quotations received'});await loadStaffData();setNotice('Quotation saved.');}
    catch(e){setError(e?.response?.data?.error||e.message||'Could not save quotation.');}finally{setRfqBusy('');}
  };
  const approveRfqSupplier = async (rfq,quote) => {
    if(!window.confirm('Approve '+quote.supplierName+' and create a linked Import Purchase record?'))return;
    setRfqBusy(rfq.id);
    try{
      await api.post('/api/records/import_purchases',{name:rfq.reference,supplier:quote.supplierName,supplierId:quote.supplierId,product:rfq.product,quantity:rfq.quantity,unit:rfq.unit,invoiceCurrency:quote.currency,invoiceAmount:quote.amount,bankPkrAmount:0,date:new Date().toISOString().slice(0,10),sourceRfqId:rfq.id,sourceRfqReference:rfq.reference,approvedQuotation:quote,notes:'Created from approved Purchase RFQ. Enter actual bank-converted PKR amount when confirmed.'});
      await api.put('/api/records/purchase_rfqs/'+encodeURIComponent(rfq.id),{...rfq,status:'Approved',approvedSupplierId:quote.supplierId,approvedSupplier:quote.supplierName,approvedQuotation:quote,linkedImportReference:rfq.reference,approvedAt:new Date().toISOString()});
      await loadStaffData();setNotice('Approved supplier linked to Import Purchases. Enter the actual bank-converted PKR amount when confirmed.');
    }catch(e){setError(e?.response?.data?.error||e.message||'Could not approve and link supplier.');}finally{setRfqBusy('');}
  };

  const saveQuote = async inquiry => {
    const draft = quoteDrafts[inquiry.id] || {};
    try {
      await api.put('/api/inquiries/' + inquiry.id, { status: draft.status || 'Under Review', quotation: draft.quotation ?? inquiry.quotation ?? '', currency: draft.currency || inquiry.currency || 'USD', response: draft.response ?? inquiry.response ?? '' });
      await loadStaffData(); setNotice('Inquiry response updated for the customer.');
    } catch (e) { setError(e?.response?.data?.error || e.message || 'Could not update inquiry.'); }
  };
  const deleteInquiry = async inquiry => {
    const confirmed = window.confirm('Delete this customer inquiry permanently from the Trade Desk? The original Gmail email, if any, will not be deleted.');
    if (!confirmed) return;
    setError('');
    try {
      await api.delete('/api/inquiries/' + encodeURIComponent(inquiry.id));
      setQuoteDrafts(old => {
        const next = { ...old };
        delete next[inquiry.id];
        return next;
      });
      await loadStaffData();
      setNotice('Customer inquiry deleted from the Trade Desk. Any original Gmail email remains unchanged.');
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Could not delete inquiry.');
    }
  };
  const updateQuote = (id, key, value) => setQuoteDrafts(old => ({ ...old, [id]: { ...(old[id] || {}), [key]: value } }));
  const runInquiryAssistant = async (inquiry, task) => {
    const busyKey = inquiry.id + ':' + task;
    setAiBusy(busyKey); setError('');
    try {
      const result = await api.post('/api/ai/assist', { task, inquiryId: inquiry.id });
      if (task === 'quote') {
        setQuoteDrafts(old => ({ ...old, [inquiry.id]: { ...(old[inquiry.id] || {}), response: result.data.draftText, status: old[inquiry.id]?.status || 'Under Review' } }));
        setNotice('AI quotation draft prepared. Review the wording and enter a verified price before sending it to the customer.');
      } else {
        await loadStaffData();
        setNotice('AI inquiry summary and priority saved. Please review the suggested next step.');
      }
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'The AI assistant could not complete this task. Please retry.');
    } finally { setAiBusy(''); }
  };


  if (window.location.pathname.startsWith('/supplier-quote/')) return <SupplierQuotationPage />;
  if (user === undefined) return <div className="loading-screen">Preparing your secure workspace…</div>;
  if (!user) return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-card-top">
          <a className="back-main-link" href="https://kkinternational.com.pk/"><ArrowLeft size={15} /> Go to Main Page</a>
        </div>
        <div className="brand-mark"><img className="brand-logo" src="https://kkinternational.com.pk/assets/kk-globe-logo.png" alt="K.K International logo" /></div>
        <p className="eyebrow">K.K INTERNATIONAL</p>
        <h1>International trade, managed clearly.</h1>
        <p className="muted">A secure workspace for our team and a dedicated service portal for customers.</p>
        <div className="entry-choice">
          <button className={'entry-option ' + (entryMode === 'customer' ? 'selected' : '')} onClick={() => signIn('customer')}><Users size={20}/><span><b>Customer Portal</b><small>Submit inquiries and view quotations</small></span><ArrowUpRight size={16}/></button>
          <button className={'entry-option ' + (entryMode === 'staff' ? 'selected' : '')} onClick={() => signIn('staff')}><Building2 size={20}/><span><b>Import/Export Portal</b><small>Owner and approved staff access</small></span><ArrowUpRight size={16}/></button>
          <button className={'entry-option ' + (entryMode === 'transport' ? 'selected' : '')} onClick={() => signIn('transport')}><Truck size={20}/><span><b>Transport Portal</b><small>Transport Division · Trip cards and fleet records</small></span><ArrowUpRight size={16}/></button>
        </div>
        {entryMode !== 'choice' && <form className="stack-form" onSubmit={sendLoginLink} style={{marginTop: '18px'}}><label>Email address<input type="email" required autoComplete="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="you@company.com" /></label><button className="primary full" disabled={!loginEmail.trim() || loginLinkSent}>{loginLinkSent ? 'Verification code sent' : 'Send verification code'}</button>{loginLinkSent && <><label>8-digit email code<input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={loginCode} onChange={e => setLoginCode(e.target.value.replace(/\\D/g, '').slice(0, 8))} placeholder="Enter 8-digit code" /></label><button type="button" className="primary full" disabled={loginCode.length !== 8 || verifyingCode} onClick={verifyLoginCode}>{verifyingCode ? 'Verifying…' : 'Verify code and sign in'}</button></>}<small>Use the email address approved for your account. Staff access is granted only by the owner.</small></form>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="muted">{notice}</p>}
        <small>Sign in securely with an email verification code. Staff access is granted only by the owner.</small>
      </div>
    </div>
  );
  if (role === 'denied') return <div className="login-screen"><div className="login-card"><h1>Access could not be verified</h1><p className="muted">{error || 'Please try again.'}</p><button className="primary full" onClick={signOut}>Sign out</button></div></div>;
  if (!role) return <div className="loading-screen">Checking your account permissions…</div>;

  if (section === 'transport' && (role === 'owner' || role === 'staff')) return (
    <div className="transport-portal-shell" style={{minHeight:'100vh',background:'#f4f6f8',color:'#17212b'}}>
      <header style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'18px 4vw',background:'#102b3f',color:'#fff',boxShadow:'0 2px 12px rgba(0,0,0,.12)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <img src="https://kkinternational.com.pk/assets/kk-globe-logo.png" alt="K.K International" style={{width:46,height:46,objectFit:'contain',background:'#fff',borderRadius:8,padding:4}} />
          <div><b style={{display:'block',letterSpacing:'.08em'}}>K.K. INTERNATIONAL</b><span style={{fontSize:12,opacity:.8}}>TRANSPORT DIVISION</span></div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <span style={{fontSize:13,opacity:.9}}>{user.name || user.email}</span>
          <button className="secondary" onClick={signOut}><LogOut size={15}/> Sign out</button>
        </div>
      </header>
      <main style={{maxWidth:1440,margin:'0 auto',padding:'28px 4vw 56px'}}>
        <TransportDivision api={api} role={role} email={user.email || ''} />
      </main>
    </div>
  );

  if (role === 'customer') return (
    <div className="customer-shell">
      <header className="customer-topbar"><div className="brand"><div className="brand-mark"><img className="brand-logo" src="https://kkinternational.com.pk/assets/kk-globe-logo.png" alt="K.K International logo" /></div><div><b>K.K. INTERNATIONAL</b><small>CUSTOMER PORTAL</small></div></div><div className="top-user"><span>{user.name || user.email}</span><button className="secondary" onClick={signOut}><LogOut size={15}/> Sign out</button></div></header>
      <main className="customer-content">
        <div className="page-heading"><div><p className="eyebrow">CUSTOMER SERVICES</p><h1>Welcome to your trade portal</h1><p className="muted">Send a product inquiry and follow your quotation or response here.</p></div></div>
        {error && <div className="alert">{error}</div>}{notice && <div className="notice">{notice}<button onClick={() => setNotice('')}><X size={14}/></button></div>}
        <div className="customer-grid">
          <section className="panel"><div className="panel-head"><div><h2>Request a quotation</h2><p className="muted">Tell us what you need. Our team will review your request.</p></div></div>
            <form onSubmit={submitInquiry} className="stack-form">
              <label>Your name<input value={inquiryDraft.customerName} onChange={e => setInquiryDraft({...inquiryDraft, customerName:e.target.value})} placeholder={user.name || 'Contact name'}/></label>
              <label>Company<input value={inquiryDraft.company} onChange={e => setInquiryDraft({...inquiryDraft, company:e.target.value})} placeholder="Company name"/></label>
              <label>Product / service needed<input required value={inquiryDraft.product} onChange={e => setInquiryDraft({...inquiryDraft, product:e.target.value})} placeholder="e.g. Textile yarn, rice, machinery"/></label>
              <div className="form-grid"><label>Quantity / specification<input value={inquiryDraft.quantity} onChange={e => setInquiryDraft({...inquiryDraft, quantity:e.target.value})} placeholder="e.g. 1 x 20ft container"/></label><label>Destination country<input value={inquiryDraft.destination} onChange={e => setInquiryDraft({...inquiryDraft, destination:e.target.value})} placeholder="Country"/></label></div>
              <label>Additional details<textarea rows="4" value={inquiryDraft.message} onChange={e => setInquiryDraft({...inquiryDraft, message:e.target.value})} placeholder="Specifications, target price, delivery requirements…"/></label>
              <button className="primary" disabled={loading}><Plus size={16}/> {loading ? 'Sending…' : 'Submit inquiry'}</button>
            </form>
          </section>
          <section className="panel"><div className="panel-head"><div><h2>My inquiries</h2><p className="muted">Your requests and quotation updates</p></div><button className="secondary" onClick={loadCustomerData}>Refresh</button></div>
            {loading ? <div className="empty-state">Loading…</div> : inquiries.length ? <div className="inquiry-list">{inquiries.slice().reverse().map(item => <article className="inquiry-card" key={item.id}><div className="inquiry-title"><b>{item.product}</b><span className="status">{item.status || 'New'}</span></div><p className="muted">{item.company || item.customerName || 'Customer'} · {item.quantity || 'Quantity not specified'} · {item.destination || 'Destination not specified'}</p><small>Submitted {new Date(item.createdAt).toLocaleDateString()}</small>{item.quotation ? <div className="quote-box"><small>Quotation from K.K International</small><b>{money(item.quotation, item.currency || 'USD')}</b>{item.response && <p>{item.response}</p>}</div> : <p className="muted">Our team will review your inquiry and update this page.</p>}</article>)}</div> : <div className="empty-state"><div className="empty-icon"><FileText size={22}/></div><b>No inquiries yet</b><p>Submit a quotation request and it will appear here.</p></div>}
          </section>
        </div>
      </main>
    </div>
  );

  const active = modules.find(m => m.key === section);
  return (
    <div className="shell">
      <aside className={'sidebar ' + (mobileNav ? 'open' : '')}>
        <div className="brand"><div className="brand-mark"><img className="brand-logo" src="https://kkinternational.com.pk/assets/kk-globe-logo.png" alt="K.K International logo" /></div><div><b>K.K. INTERNATIONAL</b><small>IMPORT/EXPORT PORTAL</small></div><button className="icon-btn close-nav" onClick={() => setMobileNav(false)}><X/></button></div>
        <div className="workspace-label">IMPORT/EXPORT PORTAL</div>
        <nav>{modules.map(item => { const Icon = item.icon; return <button key={item.key} className={'nav-item ' + (section === item.key ? 'active' : '')} onClick={() => {setSection(item.key);setSearch('');setMobileNav(false);}}><Icon size={18}/><span>{item.label}</span></button>; })}{(role === 'owner' || role === 'staff') && <button className={'nav-item ' + (section === 'email' ? 'active' : '')} onClick={() => {setSection('email');loadEmails();setMobileNav(false);}}><Globe2 size={18}/><span>Email Centre</span></button>}{role === 'owner' && <button className={'nav-item ' + (section === 'staff' ? 'active' : '')} onClick={() => {setSection('staff');setMobileNav(false);}}><Users size={18}/><span>Staff access</span></button>}</nav>
        <div className="sidebar-bottom"><div className="secure-note"><CheckCircle2 size={16}/><span>{role === 'owner' ? 'Owner administrator' : 'Authorized staff account'}</span></div><button className="nav-item" onClick={signOut}><LogOut size={18}/>Sign out</button></div>
      </aside>
      {mobileNav && <div className="scrim" onClick={() => setMobileNav(false)}/>}
      <main className="main">
        <header className="topbar"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}><Menu/></button><div className="crumb">Import/Export Portal <span>/</span> {section === 'staff' ? 'Staff access' : section === 'email' ? 'Email Centre' : active?.label}</div><div className="top-user"><span className="avatar">{(user.name || user.email || 'K').slice(0,1).toUpperCase()}</span><span>{user.name || user.email}</span></div></header>
        <div className="content">
          {error && <div className="alert">{error}<button onClick={() => setError('')}><X size={15}/></button></div>}{notice && <div className="notice">{notice}<button onClick={() => setNotice('')}><X size={14}/></button></div>}
          {section === 'transport' ? <TransportDivision api={api} /> : section === 'email' ? <>
            <div className="page-heading"><div><p className="eyebrow">WORLDWIDE BUSINESS COMMUNICATIONS</p><h1>Email Centre</h1><p className="muted">Manage business correspondence through your connected Gmail account.</p></div>{role === 'owner' && <button className="secondary" onClick={refreshGmailStatus} disabled={gmailBusy}>{gmailBusy ? 'Checking Gmail…' : 'Refresh status'}</button>}</div>
            {role === 'owner' && <section className="panel email-connect-panel">
              <div className="email-connect-icon"><Globe2 size={25}/></div>
              <div className="email-connect-copy"><p className="eyebrow">GOOGLE WORKSPACE CONNECTION</p><h2>Connect business Gmail</h2><p className="muted">Authorize <b>kkimpakistan@gmail.com</b> to let the Trade Desk access business messages and send replies. Google will ask you to review and approve the requested permissions.</p>
                {gmailStatus ? <div className="email-status-line"><span className={'status ' + (gmailStatus.connected ? 'paid' : '')}>{gmailStatus.connected ? 'Gmail connected' : gmailStatus.configured ? 'Ready to connect' : 'Setup needs attention'}</span>{gmailStatus.error && <small>{gmailStatus.error}</small>}</div> : <p className="muted">Checking connection status…</p>}
                {gmailStatus?.connected ? <p className="email-success">Gmail is connected securely. Your inbox and sending workspace are available below.</p> : <button className="primary" onClick={connectGmail} disabled={gmailBusy || !gmailStatus?.configured}><Globe2 size={16}/>{gmailBusy ? 'Opening Google…' : 'Connect Gmail with Google'}</button>}
                {!gmailStatus?.configured && gmailStatus && <p className="email-help">The Google credentials are not currently available to this app. Please contact the app owner to check configuration.</p>}
                <p className="email-help">Connection account: kkimpakistan@gmail.com · Sender display name: K.K International</p>
              </div>
            </section>}

            <div className="page-heading"><div><p className="eyebrow">WORLDWIDE BUSINESS COMMUNICATIONS</p><h1>Email Centre</h1><p className="muted">Read, compose and reply using your connected K.K International Gmail account.</p></div><button className="secondary" onClick={() => loadEmails()} disabled={emailLoading}>{emailLoading ? 'Refreshing…' : 'Refresh inbox'}</button></div>
            <section className="panel email-workspace">
              <div className="email-toolbar">
                <div className="email-tabs">
                  {['in:inbox','in:sent','is:starred','in:anywhere'].map((query, index) => <button key={query} className={emailQuery === query ? 'selected' : ''} onClick={() => { setEmailQuery(query); loadEmails(query); }}>{['Inbox','Sent','Starred','All mail'][index]}</button>)}
                </div>
                <button className="primary" onClick={() => { setEmailSelected(null); setEmailDraft({to:'',subject:'',body:''}); setEmailCompose(true); }}> <Plus size={15}/> Compose</button>
              </div>
              {emailCompose ? <form className="email-compose" onSubmit={sendEmail}>
                <div className="email-compose-head"><h2>{emailSelected ? 'Reply to message' : 'New email'}</h2><button type="button" className="secondary" onClick={() => setEmailCompose(false)}>Close</button></div>
                <label>To<input type="email" required value={emailDraft.to} onChange={e=>setEmailDraft(old=>({...old,to:e.target.value}))} placeholder="recipient@example.com"/></label>
                <label>Subject<input required value={emailDraft.subject} onChange={e=>setEmailDraft(old=>({...old,subject:e.target.value}))}/></label>
                <label>Message<textarea required rows="8" value={emailDraft.body} onChange={e=>setEmailDraft(old=>({...old,body:e.target.value}))} placeholder="Write your business email…"/></label>
                <button className="primary" disabled={emailSending}>{emailSending ? 'Sending…' : <><Send size={15}/> Send email</>}</button>
              </form> : <div className="email-layout">
                <div className="email-list">
                  {emailLoading ? <div className="empty-state">Loading Gmail messages…</div> : emailMessages.length ? emailMessages.map(item=><button key={item.id} className={'email-row ' + (emailSelected?.id === item.id ? 'active' : '') + (item.unread ? ' unread' : '')} onClick={() => openEmail(item.id)}>
                    <span className="email-row-top"><b>{item.from || 'Unknown sender'}</b><small>{item.date ? new Date(item.date).toLocaleDateString() : ''}</small></span>
                    <strong>{item.subject}</strong><span>{item.snippet}</span>{item.attachmentCount > 0 && <small className="email-attachment-indicator">📎 {item.attachmentCount} attachment{item.attachmentCount === 1 ? '' : 's'}</small>}
                    {item.important && <small className="email-important">Important</small>}
                  </button>) : <div className="empty-state"><b>No messages found</b><p>Try refreshing or selecting another mailbox.</p></div>}
                  {emailNextPageToken && <div className="email-load-more"><button className="secondary" disabled={emailLoading} onClick={() => loadEmails(emailQuery, true, emailNextPageToken)}>{emailLoading ? "Loading…" : "Load next 5 emails"}</button></div>}
                </div>
                <div className="email-reading">
                  {emailSelected ? <>
                    <div className="email-reading-head"><div><h2>{emailSelected.subject}</h2><p className="muted">From: {emailSelected.from}</p><p className="muted">To: {emailSelected.to} · {emailSelected.date}</p></div><button className="secondary" onClick={replyToEmail}><Reply size={14}/> Reply</button></div>
                    <div className="email-body">{emailSelected.body || emailSelected.snippet || 'This message has no plain-text body.'}</div>
                    {(emailSelected.attachments || []).length > 0 && <section className="email-attachments"><h3>Attachments ({emailSelected.attachments.length})</h3>{emailSelected.attachments.map(file=><div className="email-attachment" key={file.partId}><div><b>📎 {file.filename}</b><small>{file.mimeType} · {file.size ? (file.size < 1024*1024 ? Math.max(1,Math.round(file.size/1024))+' KB' : (file.size/1024/1024).toFixed(1)+' MB') : 'Size unavailable'}</small></div><button type="button" className="secondary" disabled={emailAttachmentBusy===file.partId} onClick={()=>downloadEmailAttachment(file)}>{emailAttachmentBusy===file.partId ? 'Preparing…' : 'Download'}</button></div>)}</section>}
                    {!emailInquiryOpen && !(emailSelected.labels || []).includes('SENT') && <div className="email-actions"><button className="primary" onClick={startEmailInquiry}><FileText size={14}/> Convert to Customer Inquiry</button></div>}
                    {emailInquiryOpen && <form className="email-compose" onSubmit={convertEmailToInquiry}>
                      <div className="email-compose-head"><h2>Convert email to customer inquiry</h2><button type="button" className="secondary" onClick={() => setEmailInquiryOpen(false)}>Cancel</button></div>
                      <p className="email-help">Sender, subject, original message and email date will be saved automatically from Gmail.</p>
                      <label>Customer / company<input value={emailInquiryDraft.company} onChange={e => setEmailInquiryDraft(old => ({ ...old, company: e.target.value }))} placeholder="Customer or company name" /></label>
                      <label>Product or service<input required value={emailInquiryDraft.product} onChange={e => setEmailInquiryDraft(old => ({ ...old, product: e.target.value }))} placeholder="Enter the requested product" /></label>
                      <label>Quantity<input value={emailInquiryDraft.quantity} onChange={e => setEmailInquiryDraft(old => ({ ...old, quantity: e.target.value }))} placeholder="As stated by the sender" /></label>
                      <label>Destination<input value={emailInquiryDraft.destination} onChange={e => setEmailInquiryDraft(old => ({ ...old, destination: e.target.value }))} placeholder="Country / destination, if known" /></label>
                      <button className="primary" disabled={emailSending}>{emailSending ? 'Converting…' : 'Confirm and create inquiry'}</button>
                    </form>}
                    <div className="email-actions">
                      <button className="secondary" onClick={() => emailAction(emailSelected.important ? 'unimportant' : 'important')}>{emailSelected.important ? 'Remove importance' : 'Mark important'}</button>
                      <button className="secondary" onClick={() => emailAction('archive')}><Archive size={14}/> Archive</button>
                      <button className="secondary" onClick={() => emailAction('trash')}><Trash2 size={14}/> Move to trash</button>
                    </div>
                  </> : <div className="empty-state"><Mail size={24}/><b>Select an email</b><p>Choose a message from your Gmail inbox to read or reply.</p></div>}
                </div>
              </div>}
            </section>

          </> : section === 'dashboard' ? <>
            <div className="page-heading dashboard-heading"><div><p className="eyebrow">K.K. INTERNATIONAL · TRADE DESK</p><h1>Trade Desk Overview</h1><p className="muted">Your central workspace for suppliers, buyers, products, payments, import purchases, expenses, inventory, local sales, customer inquiries and business reports.</p></div><div className="dashboard-controls"><select aria-label="Dashboard date range" value={dashboardRange} onChange={e=>setDashboardRange(e.target.value)}><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option><option value="all">All records</option></select><button className="secondary" onClick={loadStaffData}>Refresh data</button></div></div>
            <div className="stat-grid overview-menu-stats">
              <Stat icon={Building2} label="Suppliers" value={(records.suppliers||[]).length} hint="Supplier records"/>
              <Stat icon={Users} label="Buyers" value={(records.buyers||[]).length} hint="Buyer records"/>
              <Stat icon={Package} label="Products" value={(records.products||[]).length} hint="Product catalogue"/>
              <Stat icon={Wallet} label="Payments" value={dashboardRecords.payments.length} hint="Payment records in selected range"/>
              <Stat icon={Boxes} label="Import & Local Sales" value={dashboardRecords.import_purchases.length + dashboardRecords.import_expenses.length + dashboardRecords.stock_receipts.length + dashboardRecords.local_sales.length} hint="Purchase, expense, receipt and sales entries"/>
              <Stat icon={FileText} label="Customer inquiries" value={inquiries.length} hint={dashboardInquiries.filter(x=>!['Quoted','Closed'].includes(String(x.status||''))).length+' awaiting action in selected range'}/>
              <Stat icon={BarChart3} label="Reports" value="3" hint="Monthly · Quarterly · Annually"/>
            </div>
            <div className="dashboard-grid advanced-grid"><section className="panel"><div className="panel-head"><div><h2>Trade activity trend</h2><p className="muted">Records added in each of the last six months</p></div></div><div className="trend-chart">{dashboardTrend.map(item=><div className="trend-column" key={item.label}><b>{item.count}</b><div className="trend-track"><span style={{height:(item.count?Math.max(8,item.count/dashboardTrendMax*100):0)+'%'}}/></div><small>{item.label}</small></div>)}</div><div className="chart-legend">Record count only — not sales revenue</div></section><section className="panel"><div className="panel-head"><div><h2>Operational status</h2><p className="muted">Click a line to open its existing module</p></div></div><div className="status-metrics">{[['Payments not marked paid',dashboardRecords.payments.filter(x=>!['Paid','Completed'].includes(String(x.status||''))).length,'payments'],['Inquiries to review',dashboardInquiries.filter(x=>!['Quoted','Closed'].includes(String(x.status||''))).length,'inquiries']].map(([label,value,key])=><button className="status-metric" key={key} onClick={()=>setSection(key)}><span>{label}</span><b>{value}</b><ArrowUpRight size={14}/></button>)}</div></section></div>
            <div className="dashboard-grid advanced-grid"><section className="panel"><div className="panel-head"><div><h2>Business footprint</h2><p className="muted">Countries in your existing partner and trade records</p></div></div>{dashboardCountries.length?<div className="country-list">{dashboardCountries.slice(0,6).map(([country,count])=><div className="country-row" key={country}><span>{country}</span><div className="country-track"><i style={{width:(count/dashboardCountryMax*100)+'%'}}/></div><b>{count}</b></div>)}</div>:<Empty title="No country data yet" text="Country and route information will appear as records are completed."/>}</section><section className="panel"><div className="panel-head"><div><h2>Financial records</h2><p className="muted">Select a currency; no automatic conversion is applied.</p></div><select aria-label="Financial reporting currency" value={dashboardCurrency} onChange={e=>setDashboardCurrency(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></div><div className="finance-lines"><div><span>Payment records</span><b>{money(dashboardRecords.payments.filter(x=>(x.currency||'USD')===dashboardCurrency).reduce((s,r)=>s+Number(r.amount||0),0),dashboardCurrency)}</b></div><div><span>Payments not marked paid</span><b>{money(dashboardRecords.payments.filter(x=>(x.currency||'USD')===dashboardCurrency&&!['Paid','Completed'].includes(String(x.status||''))).reduce((s,r)=>s+Number(r.amount||0),0),dashboardCurrency)}</b></div></div><p className="footnote light-footnote">Totals reflect entered record amounts only. They are not audited revenue, profit or cash-flow figures.</p></section></div>
            <div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Recent trade records</h2><p className="muted">Latest entries in the shared workspace</p></div></div>{all.length ? <div className="activity-list">{all.slice(-7).reverse().map((r,i)=><div className="activity-row" key={r.id||i}><div className="activity-icon"><FileText size={17}/></div><div className="activity-main"><b>{r.name||r.reference||'Business record'}</b><small>{r.kind||'Record'} · {r.country||r.destination||'No location'}</small></div><span className="status">{r.status||'Saved'}</span></div>)}</div> : <Empty title="Your workspace is ready" text="Add suppliers, buyers and products to begin."/ >}</section><section className="panel"><div className="panel-head"><div><h2>Quick actions</h2><p className="muted">Start a common task</p></div></div><div className="quick-actions">{[['suppliers','Add supplier',Building2],['buyers','Add buyer',Users],['inquiries','Review inquiries',FileText]].map(([key,label,Icon])=><button key={key} onClick={()=>{setSection(key);if(key!=='inquiries'){setForm(emptyForm);setModal(true);}}}><Icon size={17}/>{label}<ArrowUpRight size={15}/></button>)}</div></section></div>
            <section className="panel summary-panel"><div><p className="eyebrow">FINANCIAL SNAPSHOT</p><h2>Recorded transaction values</h2><p className="muted">Different currencies are not converted automatically.</p></div><div className="currency-summary"><div><small>USD entries</small><b>{money(all.filter(r=>r.currency==='USD').reduce((s,r)=>s+Number(r.amount||0),0))}</b></div><div><small>PKR entries</small><b>{money(all.filter(r=>r.currency==='PKR').reduce((s,r)=>s+Number(r.amount||0),0),'PKR')}</b></div></div></section>
          </> : section === 'payments' ? <>
            <div className="page-heading"><div><p className="eyebrow">CASH & SETTLEMENT MANAGEMENT</p><h1>Payments</h1><p className="muted">Outstanding supplier payments, customer receipts and completed settlements. Linked entries update invoice balances without duplicating costs or sales.</p></div><button className="secondary" onClick={loadStaffData}>Refresh</button></div>
            <div className="subnav-tabs">{[['register','Payment Register'],['payables','Payables'],['receivables','Receivables'],['paid','Paid'],['received','Received']].map(([key,label])=><button key={key} className={paymentTab===key?'active':''} onClick={()=>setPaymentTab(key)}>{label}</button>)}</div>
            <div className="stat-grid">
              <Stat icon={Wallet} label="Total payables" value={money(paymentObligations.payables.reduce((n,x)=>n+x.balance,0),'PKR')} hint={paymentObligations.payables.filter(x=>x.balance>0).length+' outstanding records'}/>
              <Stat icon={CircleDollarSign} label="Total receivables" value={money(paymentObligations.receivables.reduce((n,x)=>n+x.balance,0),'PKR')} hint={paymentObligations.receivables.filter(x=>x.balance>0).length+' customer balances'}/>
              <Stat icon={CheckCircle2} label="Payments recorded" value={paymentLedger.filter(x=>x.direction==='outgoing').length} hint="Outgoing settlements"/>
              <Stat icon={ArrowDownToLine} label="Receipts recorded" value={paymentLedger.filter(x=>x.direction==='incoming').length} hint="Customer receipts"/>
            </div>
            {paymentTab==='register' ? <div className="import-sales-grid">
              <section className="panel"><h2>Record a payment or receipt</h2><p className="muted">Choose an outstanding invoice. Supplier or buyer name and balance are loaded from its saved record.</p>
                <form className="form-grid" onSubmit={savePayment}>
                  <label>Transaction type<select value={paymentForm.category} onChange={e=>setPaymentForm(old=>({...old,category:e.target.value,sourceKey:'',amount:''}))}><option>Import purchase</option><option>Import expense</option><option>Local sale</option><option>Other business payment</option></select></label>
                  <label className="wide">Outstanding invoice / expense<select required={paymentForm.category!=='Other business payment'} disabled={paymentForm.category==='Other business payment'} value={paymentForm.sourceKey} onChange={e=>setPaymentForm(old=>({...old,sourceKey:e.target.value,amount:''}))}><option value="">Select record</option>{paymentSourceOptions.filter(x=>paymentForm.category==='Other business payment'||x.category===(paymentForm.category==='Local sale'?'Local sale':paymentForm.category==='Import expense'?'Import expense':'Import purchase')).map(item=><option key={item.key} value={item.key}>{item.party} — {item.reference} — Balance: {money(item.balance,item.currency)}</option>)}</select></label>
                  {paymentForm.category==='Other business payment'&&<label>Payee / party<input required value={paymentForm.party} onChange={e=>setPaymentForm(old=>({...old,party:e.target.value}))} placeholder="Enter payee name"/></label>}
                  <label>Amount<input required type="number" min="0.01" step="any" value={paymentForm.amount} onChange={e=>setPaymentForm(old=>({...old,amount:e.target.value}))} placeholder="Enter amount"/></label>
                  <label>Currency<select value={paymentForm.currency} onChange={e=>setPaymentForm(old=>({...old,currency:e.target.value}))} disabled={!!paymentForm.sourceKey}>{['PKR','USD','EUR','GBP','CNY','MYR','AED','SAR','TRY'].map(c=><option key={c}>{c}</option>)}</select></label>
                  <label>Payment / receipt date<input required type="date" value={paymentForm.date} onChange={e=>setPaymentForm(old=>({...old,date:e.target.value}))}/></label>
                  <label>Payment method<select value={paymentForm.method} onChange={e=>setPaymentForm(old=>({...old,method:e.target.value}))}>{['Bank','Cash','LC','Online transfer','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
                  <label>Bank / transaction reference<input value={paymentForm.bankReference} onChange={e=>setPaymentForm(old=>({...old,bankReference:e.target.value}))} placeholder="Optional reference"/></label>
                  <label className="wide">Notes<textarea rows="2" value={paymentForm.notes} onChange={e=>setPaymentForm(old=>({...old,notes:e.target.value}))} placeholder="Additional details"/></label>
                  {paymentForm.sourceKey&&(()=>{const item=paymentSourceOptions.find(x=>x.key===paymentForm.sourceKey);return item?<div className="wide consignment-cost-summary"><div><span>Party</span><b>{item.party}</b></div><div><span>Invoice total</span><b>{money(item.total,item.currency)}</b></div><div><span>Already paid / received</span><b>{money(item.paid,item.currency)}</b></div><div className="consignment-total"><span>Outstanding balance</span><b>{money(item.balance,item.currency)}</b></div></div>:null})()}
                  <div className="wide"><button className="primary" disabled={loading}>{loading?'Saving…':'Save '+(paymentForm.category==='Local sale'?'Receipt':'Payment')}</button></div>
                </form>
              </section>
              <section className="panel"><h2>Recent payment activity</h2>{paymentLedger.length?<div className="activity-list">{paymentLedger.slice().reverse().slice(0,12).map(item=><div className="activity-row" key={item.id}><div className="activity-main"><b>{item.party||item.name||'Payment'}</b><small>{item.reference||item.category||'Other'} · {item.date||''} · {item.method||'—'}</small></div><span className="status">{item.direction==='incoming'?'+ ':'− '}{money(item.amount,item.currency||'PKR')}</span></div>)}</div>:<Empty title="No payments recorded" text="Saved payments and receipts will appear here."/ >}</section>
            </div> : <section className="panel table-panel">
              <div className="panel-head"><div><h2>{paymentTab==='payables'?'Outstanding supplier payments':paymentTab==='receivables'?'Outstanding customer receivables':paymentTab==='paid'?'Completed outgoing payments':'Customer receipts received'}</h2><p className="muted">{paymentTab==='payables'?'Import purchase and import expense balances.':paymentTab==='receivables'?'Unpaid balances from local sales invoices.':'Saved payment history from the payment register.'}</p></div></div>
              {paymentTab==='payables'||paymentTab==='receivables'?(()=>{const rows=(paymentTab==='payables'?paymentObligations.payables:paymentObligations.receivables).filter(x=>x.balance>0);return rows.length?<div className="table-wrap"><table><thead><tr><th>Supplier / Buyer</th><th>Type</th><th>Invoice reference</th><th>Invoice total</th><th>Paid / received</th><th>Balance due</th></tr></thead><tbody>{rows.map(item=><tr key={item.key}><td><b>{item.party}</b></td><td>{item.category}</td><td>{item.reference}</td><td>{money(item.total,item.currency)}</td><td>{money(item.paid,item.currency)}</td><td><b>{money(item.balance,item.currency)}</b></td></tr>)}</tbody></table></div>:<Empty title="No outstanding balances" text="All linked records are settled, or no invoices have been entered yet."/ >})():(()=>{const rows=paymentLedger.filter(item=>paymentTab==='paid'?item.direction==='outgoing'&&item.status==='Paid':item.direction==='incoming');return rows.length?<div className="table-wrap"><table><thead><tr><th>Party</th><th>Type</th><th>Invoice reference</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead><tbody>{rows.slice().reverse().map(item=><tr key={item.id}><td><b>{item.party||item.name}</b></td><td>{item.category||'—'}</td><td>{item.reference||'—'}</td><td>{item.date||'—'}</td><td>{item.method||'—'}</td><td>{money(item.amount,item.currency||'PKR')}</td><td><span className="status">{item.status||'Recorded'}</span></td></tr>)}</tbody></table></div>:<Empty title={paymentTab==='paid'?'No completed payments yet':'No receipts received yet'} text="Saved transactions will appear here."/ >})()}
            </section>}
          </> : section === 'reports' ? <>
            <div className="page-heading"><div><p className="eyebrow">BUSINESS & FINANCIAL REPORTING</p><h1>Reports</h1><p className="muted">Financial and stock activity for the selected reporting period. All import and local-sales figures are shown in PKR.</p></div><button className="secondary" onClick={loadStaffData}>Refresh data</button></div>
            <div className="subnav-tabs report-period-tabs">{[['monthly','Monthly'],['quarterly','Quarterly'],['annually','Annually']].map(([key,label])=><button key={key} className={reportPeriod===key?'active':''} onClick={()=>setReportPeriod(key)}>{label}</button>)}</div>
            <section className="panel report-period-heading"><div><h2>{reportData.label} report</h2><p className="muted">Based on transaction dates recorded in the Trade Desk.</p></div></section>
            <div className="stat-grid reports-stat-grid">
              <Stat icon={Package} label="Bank-converted imports" value={money(reportData.purchasePKR,'PKR')} hint="Actual bank PKR amounts"/>
              <Stat icon={Wallet} label="Import expenses" value={money(reportData.expensesPKR,'PKR')} hint="Recorded expense entries"/>
              <Stat icon={CircleDollarSign} label="Import total recorded cost" value={money(reportData.consignmentPKR,'PKR')} hint="Imports plus expenses"/>
              <Stat icon={BarChart3} label="Local sales" value={money(reportData.salesPKR,'PKR')} hint={reportData.saleCount+' sales invoices'}/>
              <Stat icon={Wallet} label="Amount received" value={money(reportData.receivedPKR,'PKR')} hint="Customer payments recorded"/>
              <Stat icon={CircleDollarSign} label="Sales balance" value={money(reportData.balancePKR,'PKR')} hint="Outstanding from local sales"/>
            </div>
            <section className="panel report-detail-panel"><div className="panel-head"><div><h2>Stock activity</h2><p className="muted">Goods receipts recorded during {reportData.label}.</p></div></div><div className="finance-lines"><div><span>Goods receipt entries</span><b>{reportData.receiptCount}</b></div><div><span>Total quantity received</span><b>{reportData.receivedQuantity.toLocaleString('en-PK',{maximumFractionDigits:3})}</b></div></div><p className="footnote light-footnote">These reports summarize saved entries only. Import expenses are shown separately from bank-converted purchase amounts; no landed-cost allocation, inventory valuation, cost of goods sold, or profit calculation is applied.</p></section>
          </> : section === 'import-sales' ? <>
            <div className="page-heading"><div><p className="eyebrow">INVENTORY & DOMESTIC TRADE</p><h1>Import & Local Sales</h1><p className="muted">Record import costs using the actual PKR bank conversion, receive goods into stock, and record local sales.</p></div><button className="secondary" onClick={loadStaffData}>Refresh</button></div>
            <div className="subnav-tabs">{importTabs.map(tab=><button key={tab.key} className={importTab===tab.key?'active':''} onClick={()=>{setImportTab(tab.key);setImportForm({});setError('');}}>{tab.label}</button>)}<button className={importTab==='inventory'?'active':''} onClick={()=>{setImportTab('inventory');setError('');}}>Inventory</button></div>
            {importTab==='inventory' ? <section className="panel table-panel"><div className="panel-head"><div><h2>Available stock</h2><p className="muted">Received quantities less recorded local sales.</p></div></div>{importStock.length?<div className="table-wrap"><table><thead><tr><th>Product</th><th>Available quantity</th></tr></thead><tbody>{importStock.map(x=><tr key={x.product}><td>{x.product}</td><td>{x.quantity}</td></tr>)}</tbody></table></div>:<Empty title="No stock received yet" text="Save a goods receipt to begin tracking inventory."/>}</section> : <div className="import-sales-grid"><section className="panel"><h2>{currentImportTab.label}</h2><p className="muted">{importTab==='import_purchases'?'Keep the foreign invoice amount for reference and enter the bank-confirmed PKR amount separately.':importTab==='import_expenses'?'Record import expense amounts in PKR; payment status is tracked separately in Payments.':importTab==='stock_receipts'?'Only goods physically received should be added to inventory.':'Record local customer sales in PKR. Sales are checked against available stock.'}</p><form className="form-grid" onSubmit={saveImportRecord}>{currentImportTab.fields.map(([key,label,type])=><label key={key} className={key==='notes'?'wide':''}>{label}{importTab==='import_expenses' && key==='purchaseRef' ? <select required value={importForm.purchaseRef||''} onChange={e=>setImportForm(old=>({...old,purchaseRef:e.target.value}))}><option value=''>Select import invoice</option>{(records.import_purchases||[]).map(p=><option key={p.id||p.name} value={p.name}>{p.name} — {p.supplier||'Supplier'} — {money(p.bankPkrAmount,'PKR')}</option>)}</select> : importTab==='import_purchases' && key==='supplier' ? <select required value={importForm.supplierId||''} onChange={e=>{const selected=(records.suppliers||[]).find(item=>String(item.id)===e.target.value);setImportForm(old=>({...old,supplierId:selected?.id||'',supplier:selected?.name||''}));}}><option value=''>Select foreign supplier</option>{(records.suppliers||[]).map(item=><option key={item.id||item.name} value={item.id}>{item.name}{item.country?' — '+item.country:''}</option>)}</select> : importTab==='local_sales' && key==='buyer' ? <select required value={importForm.buyerId||''} onChange={e=>{const selected=(records.buyers||[]).find(item=>String(item.id)===e.target.value);setImportForm(old=>({...old,buyerId:selected?.id||'',buyer:selected?.name||''}));}}><option value=''>Select local buyer</option>{(records.buyers||[]).map(item=><option key={item.id||item.name} value={item.id}>{item.name}{item.country?' — '+item.country:''}</option>)}</select> : importTab==='stock_receipts' && key==='product' ? <select required value={importForm.productId||''} onChange={e=>{const selected=(records.products||[]).find(item=>String(item.id)===e.target.value);setImportForm(old=>({...old,productId:selected?.id||'',product:selected?.name||''}));}}><option value=''>Select product</option>{(records.products||[]).map(item=><option key={item.id||item.name} value={item.id}>{item.name}{item.sku?' — '+item.sku:''}</option>)}</select> : <input required={['name','product','quantity','bankPkrAmount','amountPKR','unitPricePKR'].includes(key)} type={type} min={type==='number'?'0':undefined} step={type==='number'?'any':undefined} value={importForm[key]||''} onChange={e=>setImportForm(old=>({...old,[key]:e.target.value}))} placeholder={label}/>}</label>)}{importTab==='local_sales' && <div className="wide local-sales-payment-summary"><div><span>Total amount</span><b>Rs. {localSaleTotalPKR.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><label><span>Amount received (PKR)</span><input type="number" min="0" step="any" value={importForm.receivedPKR||''} onChange={e=>setImportForm(old=>({...old,receivedPKR:e.target.value}))} placeholder="Amount received"/></label><div className="local-sales-balance"><span>Balance</span><b>Rs. {localSaleBalancePKR.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div></div>}{importTab==='import_expenses' && <div className="wide consignment-cost-summary"><div><span>Bank converted amount</span><b>= Rs. {bankConvertedAmountPKR.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div><span>Total expenses</span><b>= Rs. {(savedExpensesPKR + currentExpensesPKR).toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div className="consignment-total"><span>TOTAL COST OF CONSIGNMENT</span><b>= Rs. {consignmentTotalCostPKR.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div></div>}<div className="wide"><button className="primary" disabled={loading}>{loading?'Saving…':'Save '+currentImportTab.label}</button></div></form></section><section className="panel"><h2>Recent {currentImportTab.label.toLowerCase()}</h2>{(records[importTab]||[]).length?<div className="activity-list">{(records[importTab]||[]).slice(0,8).map(r=><div className="activity-row" key={r.id}><div className="activity-main"><b>{importTab==='import_expenses'?(r.purchaseRef||r.name):r.name}</b><small>{r.product||r.buyer||r.purchaseRef||''} · {r.date||''}</small></div><span className="status">{importTab==='import_purchases'?money(r.bankPkrAmount,'PKR'):importTab==='import_expenses'?money(r.totalExpensesPKR ?? r.amountPKR,'PKR'):importTab==='local_sales'?money(r.amountPKR,'PKR'):String(r.quantity||'')+' '+(r.unit||'')}</span></div>)}</div>:<Empty title="No records yet" text="Your saved entries will appear here."/>}</section></div>}</>
          : section === 'purchase-rfqs' ? (<>
            <div className="page-heading"><div><p className="eyebrow">PRIVATE PROCUREMENT WORKSPACE</p><h1>Internal Purchase RFQs</h1><p className="muted">Separate from customer inquiries. Only authorized Owners and Staff can access this register.</p></div><button className="secondary" onClick={loadStaffData}>Refresh</button></div>
            <section className="panel"><h2>{editingRfqId?'Edit RFQ':'Create RFQ'}</h2><form className="form-grid" onSubmit={createPurchaseRfq}>
              <label>Product / Material<input required value={rfqDraft.product} onChange={e=>setRfqDraft(x=>({...x,product:e.target.value}))}/></label>
              <label>Quantity<input required type="number" min="0.001" step="any" value={rfqDraft.quantity} onChange={e=>setRfqDraft(x=>({...x,quantity:e.target.value}))}/></label>
              <label>Unit<select value={rfqDraft.unit} onChange={e=>setRfqDraft(x=>({...x,unit:e.target.value}))}>{['MT','KG','PCS','BAGS','CONTAINERS'].map(x=><option key={x}>{x}</option>)}</select></label>
              <label>Currency<select value={rfqDraft.currency} onChange={e=>setRfqDraft(x=>({...x,currency:e.target.value}))}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label>
              <label>Destination / Port<input value={rfqDraft.destination} onChange={e=>setRfqDraft(x=>({...x,destination:e.target.value}))}/></label>
              <label>Required delivery date<input type="date" value={rfqDraft.requiredDate} onChange={e=>setRfqDraft(x=>({...x,requiredDate:e.target.value}))}/></label>
              <label className="wide">Specification<textarea rows="2" value={rfqDraft.specification} onChange={e=>setRfqDraft(x=>({...x,specification:e.target.value}))}/></label>
              <label className="wide">Select suppliers (Ctrl-click for multiple)<select multiple size="5" value={rfqDraft.supplierIds} onChange={e=>setRfqDraft(x=>({...x,supplierIds:Array.from(e.target.selectedOptions).map(o=>o.value)}))}>{(records.suppliers||[]).map(x=><option key={x.id} value={String(x.id)}>{x.name}{x.country?' — '+x.country:''}{x.email?' · '+x.email:' · Email missing'}</option>)}</select></label>
              <label className="wide">Notes<textarea rows="2" value={rfqDraft.notes} onChange={e=>setRfqDraft(x=>({...x,notes:e.target.value}))}/></label>
              <div className="wide panel">
                <h3>Attach PDF or images</h3>
                <p className="muted">Up to 5 files per RFQ · PDF, JPG, PNG or WEBP · Maximum 10 MB per file. Suppliers receive secure download links.</p>
                <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e=>{const chosen=Array.from(e.target.files||[]);const allowed=['application/pdf','image/jpeg','image/png','image/webp'];const valid=chosen.filter(f=>allowed.includes(f.type)&&f.size>0&&f.size<=10*1024*1024);if(valid.length!==chosen.length)setError('Only PDF/JPG/PNG/WEBP files up to 10 MB each are allowed.');if(rfqAttachments.length+rfqFiles.length+valid.length>5){setError('A maximum of 5 attachments is allowed per RFQ.');}else setRfqFiles(old=>[...old,...valid]);e.target.value='';}}/>
                {rfqAttachments.map(file=><div className="staff-row" key={file.path}><a href={file.url||'#'} target="_blank" rel="noreferrer">{file.name}</a><button type="button" className="delete-btn" onClick={()=>{setRfqRemovedAttachments(old=>[...old,file.path]);setRfqAttachments(old=>old.filter(x=>x.path!==file.path));}}>Remove</button></div>)}
                {rfqFiles.map((file,index)=><div className="staff-row" key={file.name+file.size+index}><span>{file.name} · {(file.size/1024/1024).toFixed(2)} MB (new)</span><button type="button" className="delete-btn" onClick={()=>setRfqFiles(old=>old.filter((_,i)=>i!==index))}>Remove</button></div>)}
              </div>
              <div className="wide ai-actions"><button className="primary" disabled={rfqBusy==='create'}>{rfqBusy==='create'?'Saving…':editingRfqId?'Save RFQ Changes':'Create Internal RFQ'}</button>{editingRfqId&&<button type="button" className="secondary" onClick={cancelEditPurchaseRfq}>Cancel Edit</button>}</div>
            </form></section>
            <section className="panel"><div className="panel-head"><div><h2>RFQ Register</h2><p className="muted">Supplier emails are sent individually. Record replies and compare quotations below.</p></div><span className="status">{(records.purchase_rfqs||[]).length} RFQs</span></div>
              {(records.purchase_rfqs||[]).length ? [...records.purchase_rfqs].sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')).map(rfq=><article className="panel inquiry-card" key={rfq.id}>
                <div className="inquiry-title"><div><b>{rfq.reference} · {rfq.product}</b><small>{rfq.quantity} {rfq.unit} · {rfq.destination||'Destination not set'}</small></div><span className="status">{rfq.status}</span></div>
                {rfq.specification&&<p>{rfq.specification}</p>}{(rfq.attachments||[]).length>0&&<p className="muted">Attachments: {(rfq.attachments||[]).map(file=><a key={file.path} href={file.url||'#'} target="_blank" rel="noreferrer"> {file.name} </a>)}</p>}<p className="muted">Suppliers: {(rfq.suppliers||[]).map(x=>x.name).join(', ')} · Emails sent: {(rfq.sentTo||[]).length}</p>
                <div className="ai-actions">{!(rfq.sentTo||[]).length&&!(rfq.quotations||[]).length&&rfq.status!=='Approved'&&<button className="secondary" disabled={!!rfqBusy} onClick={()=>editPurchaseRfq(rfq)}>Edit RFQ</button>}<button className="delete-btn" disabled={!!rfqBusy} onClick={()=>deletePurchaseRfq(rfq)}><Trash2 size={15}/> Delete RFQ</button></div>
                <button className="primary" disabled={rfqBusy===rfq.id} onClick={()=>sendPurchaseRfq(rfq)}>Send RFQ individually to suppliers</button>
                <h3>Quotation comparison</h3>
                {(rfq.quotations||[]).length>0 && <div className="table-wrap"><table><thead><tr><th>Supplier</th><th>Total quote</th><th>Unit price</th><th>Delivery</th><th>Validity</th><th>Payment terms</th></tr></thead><tbody>{(rfq.quotations||[]).slice().sort((a,b)=>a.currency===b.currency?Number(a.amount)-Number(b.amount):a.currency.localeCompare(b.currency)).map(q=><tr key={q.supplierId}><td><b>{q.supplierName}</b></td><td>{q.currency} {Number(q.amount||0).toLocaleString()}</td><td>{Number(q.unitPrice||0).toLocaleString()}</td><td>{q.deliveryDays||'—'} days</td><td>{q.validity||'—'}</td><td>{q.paymentTerms||'—'}</td></tr>)}</tbody></table></div>}
                {(rfq.suppliers||[]).map(supplier=>{const q=(rfq.quotations||[]).find(x=>x.supplierId===supplier.id);const key=rfq.id+':'+supplier.id;return <div className="panel" key={supplier.id}>
                  <b>{supplier.name}</b><small className="muted"> · {supplier.email||'Email missing'} · {(rfq.sentTo||[]).some(x=>x.supplierId===supplier.id)?'Sent':'Not sent'}</small>
                  {q&&<p>{q.currency} {Number(q.amount||0).toLocaleString()} total · {Number(q.unitPrice||0).toLocaleString()} per unit · Delivery {q.deliveryDays||'—'} days · Validity {q.validity||'—'} · {q.paymentTerms||'Terms not entered'}</p>}
                  <p className="muted">{q?'Quotation received through the supplier link.':'Waiting for supplier to submit through their private link.'}</p>
                  {q&&<div className="ai-actions"><button className="primary" disabled={rfqBusy===rfq.id||rfq.status==='Approved'} onClick={()=>approveRfqSupplier(rfq,q)}>Approve & link to Import Purchases</button></div>}
                </div>})}
                {rfq.linkedImportReference&&<p className="notice">Linked Import Purchase: {rfq.linkedImportReference} · Supplier: {rfq.approvedSupplier}</p>}
              </article>) : <Empty title="No internal Purchase RFQs" text="Create the first supplier RFQ above."/>}
            </section>
          </>) : section === 'inquiries' ? <>
            <div className="page-heading"><div><p className="eyebrow">CUSTOMER RELATIONS</p><h1>Customer inquiries</h1><p className="muted">Review requests and send quotation updates to customer accounts.</p></div><button className="secondary" onClick={loadStaffData}>Refresh</button></div>
            {inquiries.length ? <div className="inquiry-list staff-inquiries">{inquiries.slice().reverse().map(item=><article className="panel inquiry-card" key={item.id}><div className="inquiry-title"><div><b>{item.product}</b><small>{item.company||item.customerName||'Customer'} · {item.customerEmail}</small></div><span className="status">{item.status||'New'}</span></div><p className="muted">Quantity: {item.quantity||'Not specified'} · Destination: {item.destination||'Not specified'}</p>{item.message && <blockquote>{item.message}</blockquote>}{item.aiSummary && <div className="quote-box ai-analysis"><div className="inquiry-title"><small>AI inquiry analysis</small><span className="status">{item.aiPriority || 'Normal'} priority</span></div><p>{item.aiSummary}</p><small>Reason: {item.aiRationale}</small><p><b>Suggested next step:</b> {item.aiNextStep}</p></div>}<div className="form-grid quote-fields"><label>Status<select value={quoteDrafts[item.id]?.status ?? item.status ?? 'New'} onChange={e=>updateQuote(item.id,'status',e.target.value)}>{['New','Under Review','Quoted','In Progress','Closed'].map(s=><option key={s}>{s}</option>)}</select></label><label>Quotation amount<input type="number" min="0" step="0.01" value={quoteDrafts[item.id]?.quotation ?? item.quotation ?? ''} onChange={e=>updateQuote(item.id,'quotation',e.target.value)}/></label><label>Currency<select value={quoteDrafts[item.id]?.currency ?? item.currency ?? 'USD'} onChange={e=>updateQuote(item.id,'currency',e.target.value)}>{['USD','PKR','MYR','EUR','CNY','TRY'].map(c=><option key={c}>{c}</option>)}</select></label><label className="wide">Response / quotation notes<textarea rows="2" value={quoteDrafts[item.id]?.response ?? item.response ?? ''} onChange={e=>updateQuote(item.id,'response',e.target.value)} placeholder="Add quotation details or a message for the customer"/></label></div><div className="ai-actions"><button className="secondary" disabled={!!aiBusy} onClick={()=>runInquiryAssistant(item,'triage')}><BrainCircuit size={15}/>{aiBusy===item.id+':triage'?'Analyzing…':'AI summarize & prioritize'}</button><button className="secondary" disabled={!!aiBusy} onClick={()=>runInquiryAssistant(item,'quote')}><Sparkles size={15}/>{aiBusy===item.id+':quote'?'Drafting…':'AI draft quotation'}</button></div><div className="ai-actions"><button className="primary" onClick={()=>saveQuote(item)}><CheckCircle2 size={16}/> Save customer update</button><button className="delete-btn" onClick={()=>deleteInquiry(item)}><Trash2 size={15}/> Delete inquiry</button></div></article>)}</div> : <div className="panel"><Empty title="No customer inquiries" text="New customer requests will appear here."/></div>}
          </> : section === 'staff' ? <>
            <div className="page-heading"><div><p className="eyebrow">ACCESS CONTROL</p><h1>Staff access</h1><p className="muted">Only you can add or remove accounts from the internal workspace.</p></div></div>
            <section className="panel"><h2>Authorize a staff email</h2><p className="muted">The staff member signs in with this exact email. Access is limited to the internal trade desk.</p><form className="inline-form" onSubmit={addStaff}><input required type="email" value={staffEmail} onChange={e=>setStaffEmail(e.target.value)} placeholder="staff@company.com"/><button className="primary" disabled={loading}><Plus size={16}/> Add staff</button></form><div className="staff-row"><div><b>{OWNER_EMAIL}</b><small>Owner administrator · Full access</small></div><span className="status paid">Owner</span></div>{staff.map(item=><div className="staff-row" key={item.id}><div><b>{item.email}</b><small>Authorized staff · {item.active?'Active':'Inactive'}</small></div><button className="delete-btn" onClick={()=>removeStaff(item.id)}>Remove access</button></div>)}</section>
          </> : <>
            <div className="page-heading"><div><p className="eyebrow">TRADE RECORDS</p><h1>{active?.label}</h1><p className="muted">Shared records for authorized K.K International staff.</p></div><button className="primary" onClick={()=>{setForm(emptyForm);setModal(true);}}><Plus size={17}/> Add {labels[section]}</button></div>
            <section className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={17}/><input placeholder={'Search '+active?.label.toLowerCase()+'…'} value={search} onChange={e=>setSearch(e.target.value)}/></div><button className="secondary" onClick={exportCsv}><ArrowDownToLine size={16}/> Export CSV</button></div>{loading?<div className="empty-state">Loading records…</div>:filtered.length?<div className="table-wrap"><table><thead><tr><th>Name / Reference</th><th>Country / Route</th><th>Category / Details</th><th>Amount</th><th>Status</th><th/></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><b>{r.name||r.reference||'—'}</b><small>{r.email||r.sku||r.date||''}</small></td><td>{r.country||[r.origin,r.destination].filter(Boolean).join(' → ')||'—'}</td><td>{r.category||r.notes||(r.quantity?r.quantity+' '+r.unit:'—')}</td><td>{r.amount?money(r.amount,r.currency||'USD'):'—'}</td><td><span className="status">{r.status||'Active'}</span></td><td><div className="ai-actions">{section==='suppliers'&&<button className="secondary" onClick={()=>editCompanyRecord(r)}>Edit company</button>}<button className="delete-btn" onClick={()=>removeRecord(section,r.id)}>Delete</button></div></td></tr>)}</tbody></table></div>:<Empty title={'No '+active?.label.toLowerCase()+' yet'} text="Add your first record to get started."/ >}</section>
          </>}
        </div>
      </main>
      {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false);}}><form className="modal" onSubmit={saveRecord}><div className="modal-head"><div><p className="eyebrow">{editingRecordId?'EDIT SAVED COMPANY':'NEW RECORD'}</p><h2>{editingRecordId?'Edit company information':'Add '+labels[section]}</h2></div><button type="button" className="icon-btn" onClick={()=>{setModal(false);setEditingRecordId('');setForm(emptyForm);}}><X/></button></div><div className="form-grid"><label>{'Name'}<input required value={form.name} onChange={e=>updateForm('name',e.target.value)} placeholder={section==='products'?'e.g. NPK 20-20-20':'Company or record name'}/></label><label>Country<input value={form.country} onChange={e=>updateForm('country',e.target.value)}/></label><label>Contact person / phone<input value={form.contact} onChange={e=>updateForm('contact',e.target.value)}/></label><label>Email<input type="email" value={form.email} onChange={e=>updateForm('email',e.target.value)}/></label><label>Category<input value={form.category} onChange={e=>updateForm('category',e.target.value)}/></label><label>SKU / Product code<input value={form.sku} onChange={e=>updateForm('sku',e.target.value)}/></label><label>Quantity<input type="number" min="0" value={form.quantity} onChange={e=>updateForm('quantity',e.target.value)}/></label><label>Unit<select value={form.unit} onChange={e=>updateForm('unit',e.target.value)}>{['MT','KG','PCS','Container','Lot'].map(x=><option key={x}>{x}</option>)}</select></label><label>Amount<input type="number" min="0" step="0.01" value={form.amount} onChange={e=>updateForm('amount',e.target.value)}/></label><label>Currency<select value={form.currency} onChange={e=>updateForm('currency',e.target.value)}>{['USD','PKR','MYR','EUR','CNY','TRY'].map(x=><option key={x}>{x}</option>)}</select></label><label>Status<select value={form.status} onChange={e=>updateForm('status',e.target.value)}>{['Pending','Confirmed','In Transit','Delivered','Completed','Paid','Partially Paid','Cancelled'].map(x=><option key={x}>{x}</option>)}</select></label><label>Reference / invoice number<input value={form.reference} onChange={e=>updateForm('reference',e.target.value)}/></label><label>Origin<input value={form.origin} onChange={e=>updateForm('origin',e.target.value)}/></label><label>Destination<input value={form.destination} onChange={e=>updateForm('destination',e.target.value)}/></label><label>Date<input type="date" value={form.date} onChange={e=>updateForm('date',e.target.value)}/></label><label className="wide">Notes<textarea rows="3" value={form.notes} onChange={e=>updateForm('notes',e.target.value)}/></label></div><div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setModal(false);setEditingRecordId('');setForm(emptyForm);}}>Cancel</button><button className="primary" disabled={loading}>{loading?'Saving…':editingRecordId?'Update company record':'Save record'}</button></div></form></div>}
    </div>
  );
}
function Stat({icon:Icon,label,value,hint}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={19}/></div><strong>{value}</strong><small>{hint}</small></div>; }
function Empty({title,text}) { return <div className="empty-state"><div className="empty-icon"><Boxes size={22}/></div><b>{title}</b><p>{text}</p></div>; }
export default App;
