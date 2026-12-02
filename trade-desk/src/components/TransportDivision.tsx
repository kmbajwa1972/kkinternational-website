import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, ClipboardList, LayoutDashboard, Printer, Receipt, Save, Truck, Users } from 'lucide-react';

type Trip = {
  id?: string;
  name: string;
  vehicleNo: string;
  loadingDate: string;
  returnDate: string;
  route: string;
  weight: string;
  currency: string;
  dieselPump: string;
  dieselRoad: string;
  foodExpense: string;
  tollPlaza: string;
  motorwayChallan: string;
  billMarket: string;
  otherExpenses: string;
  miscellaneous: string;
  freight: string;
  advance: string;
  driverExp: string;
  notes: string;
  createdAt?: string;
};

const blankTrip: Trip = {
  name: '', vehicleNo: '', loadingDate: '', returnDate: '', route: '', weight: '',
  currency: 'PKR', dieselPump: '', dieselRoad: '', foodExpense: '', tollPlaza: '',
  motorwayChallan: '', billMarket: '', otherExpenses: '', miscellaneous: '',
  freight: '', advance: '', driverExp: '', notes: '',
};

const expenseFields: [keyof Trip, string][] = [
  ['dieselPump', 'Diesel (Pump)'], ['dieselRoad', 'Diesel (Road)'],
  ['foodExpense', 'Food Expense'], ['tollPlaza', 'Toll Plaza'],
  ['motorwayChallan', 'Motorway Challan'], ['billMarket', 'Bill Market'],
  ['otherExpenses', 'Other Expenses'], ['miscellaneous', 'Miscellaneous'],
];
const amount = (v: string | undefined) => Number(v || 0);
const money = (v: number, currency: string) => new Intl.NumberFormat('en-PK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(v);

export default function TransportDivision({ api, role = 'staff', email = '' }: { api: any; role?: string; email?: string }) {
  const isOwner = role === 'owner';
  const isPrimaryOwner = isOwner && email.toLowerCase() === 'kmbajwa1972@gmail.com';
  const [staffAccess, setStaffAccess] = useState<any[]>([]);
  const [ownerAccess, setOwnerAccess] = useState<any[]>([]);
  const [accessEmail, setAccessEmail] = useState('');
  const [accessRole, setAccessRole] = useState('staff');
  const [accessBusy, setAccessBusy] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [form, setForm] = useState<Trip>(blankTrip);
  const [editingId, setEditingId] = useState('');
  const [selected, setSelected] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeView, setActiveView] = useState('dashboard');

  const loadTrips = async () => {
    setLoading(true); setError('');
    try {
      const response = await api.get('/api/records/transport_trips');
      setTrips(response.data.items || []);
    } catch (e: any) {
      setError(e?.response?.data?.error || e.message || 'Could not load transport trip cards.');
    } finally { setLoading(false); }
  };
  useEffect(() => { loadTrips(); }, []);
  const loadAccess = async () => {
    if (!isOwner) return;
    setAccessBusy(true); setError('');
    try {
      const [staffResult, ownerResult] = await Promise.all([api.get('/api/staff'), api.get('/api/owners')]);
      setStaffAccess(staffResult.data.items || []); setOwnerAccess(ownerResult.data.items || []);
    } catch (e: any) { setError(e?.response?.data?.error || e.message || 'Could not load login access.'); }
    finally { setAccessBusy(false); }
  };
  useEffect(() => { if (activeView === 'access' && isOwner) loadAccess(); }, [activeView, role]);
  const grantAccess = async (e: React.FormEvent) => {
    e.preventDefault(); setAccessBusy(true); setError(''); setNotice('');
    try {
      await api.post(accessRole === 'owner' ? '/api/owners' : '/api/staff', { email: accessEmail });
      setAccessEmail(''); setNotice(accessRole === 'owner' ? 'Additional Owner access granted.' : 'Staff login access granted.'); await loadAccess();
    } catch (e: any) { setError(e?.response?.data?.error || e.message || 'Could not grant login access.'); }
    finally { setAccessBusy(false); }
  };
  const revokeAccess = async (kind: 'owner' | 'staff', item: any) => {
    if (!item.id || !window.confirm(`Revoke ${kind} access for ${item.email}?`)) return;
    setAccessBusy(true); setError('');
    try { await api.delete(`/api/${kind === 'owner' ? 'owners' : 'staff'}/${encodeURIComponent(item.id)}`); setNotice(`${kind === 'owner' ? 'Owner' : 'Staff'} access revoked.`); await loadAccess(); }
    catch (e: any) { setError(e?.response?.data?.error || e.message || 'Could not revoke access.'); }
    finally { setAccessBusy(false); }
  };

  const expenses = useMemo(() => expenseFields.reduce((sum, [key]) => sum + amount(form[key] as string), 0), [form]);
  const totalExpense = expenses + amount(form.driverExp);
  const balance = amount(form.freight) - amount(form.advance);
  const profit = amount(form.freight) - totalExpense;

  // Build independent financial summaries from the saved trip cards.
  // Existing cards are grouped by their actual trailer registration number.
  const trailerSummaries = useMemo(() => {
    const groups = new Map<string, Trip[]>();
    trips.forEach(trip => {
      const vehicleNo = (trip.vehicleNo || '').trim();
      if (!vehicleNo) return;
      const key = vehicleNo.toUpperCase();
      groups.set(key, [...(groups.get(key) || []), trip]);
    });
    return Array.from(groups.entries()).map(([vehicleNo, items]) => {
      const total = (t: Trip) => expenseFields.reduce((sum, [key]) => sum + amount(t[key] as string), 0) + amount(t.driverExp);
      const totals = [{
        currency: 'PKR',
        trips: items.length,
        freight: items.reduce((sum, t) => sum + amount(t.freight), 0),
        advance: items.reduce((sum, t) => sum + amount(t.advance), 0),
        balance: items.reduce((sum, t) => sum + (amount(t.freight) - amount(t.advance)), 0),
        expenses: items.reduce((sum, t) => sum + total(t), 0),
        profit: items.reduce((sum, t) => sum + amount(t.freight) - total(t), 0),
      }];
      return { vehicleNo, items, totals };
    }).sort((a, b) => a.vehicleNo.localeCompare(b.vehicleNo));
  }, [trips]);


  const reportMonths = useMemo(() => {
    const months = new Map<string, Trip[]>();
    trips.forEach(t => {
      const date = t.loadingDate || t.createdAt || '';
      const key = date.length >= 7 ? date.slice(0, 7) : 'Undated';
      months.set(key, [...(months.get(key) || []), t]);
    });
    return Array.from(months.entries()).map(([month, items]) => ({
      month,
      trips: items.length,
      freight: items.reduce((s,t) => s + amount(t.freight), 0),
      expenses: items.reduce((s,t) => s + expenseFields.reduce((x,[k]) => x + amount(t[k] as string),0) + amount(t.driverExp),0),
      profit: items.reduce((s,t) => s + amount(t.freight) - expenseFields.reduce((x,[k]) => x + amount(t[k] as string),0) - amount(t.driverExp),0),
    })).sort((a,b) => b.month.localeCompare(a.month));
  }, [trips]);



  const [trailerSearch, setTrailerSearch] = useState('');
  const [openedTrailer, setOpenedTrailer] = useState('');
  const [trailerRange, setTrailerRange] = useState('30');
  const openedTrailerTrips = useMemo(() => {
    if (!openedTrailer) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (Number(trailerRange) - 1));
    return trips.filter(t => {
      if ((t.vehicleNo || '').trim().toUpperCase() !== openedTrailer.toUpperCase()) return false;
      if (!t.loadingDate) return false;
      const tripDate = new Date(t.loadingDate + 'T00:00:00');
      return !Number.isNaN(tripDate.getTime()) && tripDate >= start && tripDate <= today;
    }).sort((a,b) => (b.loadingDate || '').localeCompare(a.loadingDate || ''));
  }, [trips, openedTrailer, trailerRange]);
  const openedTrailerTotals = useMemo(() => {
    const expense = (t: Trip) => expenseFields.reduce((sum,[key]) => sum + amount(t[key] as string),0) + amount(t.driverExp);
    return openedTrailerTrips.reduce((sum,t) => ({
      freight: sum.freight + amount(t.freight),
      advance: sum.advance + amount(t.advance),
      balance: sum.balance + amount(t.freight) - amount(t.advance),
      expenses: sum.expenses + expense(t),
      profit: sum.profit + amount(t.freight) - expense(t),
    }), { freight:0, advance:0, balance:0, expenses:0, profit:0 });
  }, [openedTrailerTrips]);

  const update = (key: keyof Trip, value: string) => setForm(old => ({ ...old, [key]: value, ...(key === 'vehicleNo' ? { name: value.trim() || old.name } : {}) }));
  const reset = () => { setForm(blankTrip); setEditingId(''); setError(''); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError(''); setNotice('');
    const vehicle = form.vehicleNo.trim();
    if (!vehicle) { setError('Enter the vehicle number.'); setLoading(false); return; }
    const payload = { ...form, name: vehicle, totalExpense, balance, profit };
    try {
      if (editingId) await api.put('/api/records/transport_trips/' + encodeURIComponent(editingId), payload);
      else await api.post('/api/records/transport_trips', payload);
      await loadTrips();
      setNotice(editingId ? 'Trip card updated successfully.' : 'Trip card saved successfully.');
      reset();
    } catch (e: any) {
      setError(e?.response?.data?.error || e.message || 'Could not save this trip card.');
    } finally { setLoading(false); }
  };
  const edit = (trip: Trip) => {
    setForm({ ...blankTrip, ...trip });
    setEditingId(trip.id || '');
    setSelected(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = async (trip: Trip) => {
    if (!trip.id || !window.confirm('Delete this transport trip card?')) return;
    setLoading(true); setError('');
    try { await api.delete('/api/records/transport_trips/' + encodeURIComponent(trip.id)); await loadTrips(); setNotice('Trip card deleted.'); if (selected?.id === trip.id) setSelected(null); }
    catch (e: any) { setError(e?.response?.data?.error || e.message || 'Could not delete this trip card.'); }
    finally { setLoading(false); }
  };
  const print = (trip: Trip) => { setSelected(trip); window.setTimeout(() => window.print(), 100); };

  const downloadReportPdf = () => {
    const lines = [
      'K.K. INTERNATIONAL - TRANSPORT DIVISION',
      'MONTHLY INCOME & EXPENSE REPORT',
      'Currency: PKR',
      'Generated: ' + new Date().toLocaleString('en-GB'),
      '',
      'MONTHLY SUMMARY',
      'Month             Trips       Freight (PKR)       Expenses (PKR)       Net Profit (PKR)',
      ...reportMonths.map(row => `${row.month.padEnd(17)} ${String(row.trips).padStart(5)} ${row.freight.toLocaleString('en-PK').padStart(19)} ${row.expenses.toLocaleString('en-PK').padStart(20)} ${row.profit.toLocaleString('en-PK').padStart(20)}`),
      '',
      'TRIP DETAIL',
      'Date          Trailer No.       Route / Station',
      'Freight (PKR)     Driver Exp (PKR)     Other Expenses (PKR)     Net Profit (PKR)',
      ...[...trips].sort((a,b) => (a.loadingDate || '').localeCompare(b.loadingDate || '')).flatMap(t => {
        const otherExpenses = expenseFields.reduce((sum,[key]) => sum + amount(t[key] as string),0);
        const driverExpense = amount(t.driverExp);
        const total = otherExpenses + driverExpense;
        const route = (t.route || '-').slice(0, 48);
        return [
          `${(t.loadingDate || '-').padEnd(14)} ${(t.vehicleNo || '-').padEnd(17)} ${route}`,
          `Freight: ${amount(t.freight).toLocaleString('en-PK')}     Driver: ${driverExpense.toLocaleString('en-PK')}     Other: ${otherExpenses.toLocaleString('en-PK')}     Profit: ${(amount(t.freight)-total).toLocaleString('en-PK')}`,
          ''
        ];
      }),
      '',
      'Driver expense is included in total expenses and net profit.'
    ];
    const safe = (value: string) => value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '-').split('\\').join('\\\\').split('(').join('\\(').split(')').join('\\)');
    const pageLines: string[][] = [];
    for (let i = 0; i < lines.length; i += 48) pageLines.push(lines.slice(i, i + 48));
    if (!pageLines.length) pageLines.push(['No transport records.']);
    const objects: string[] = [];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    const pageRefs: string[] = [];
    pageLines.forEach((pageLinesForPage, index) => {
      const pageId = 4 + index * 2;
      const contentId = pageId + 1;
      pageRefs.push(`${pageId} 0 R`);
      const commands = ['BT', '/F1 9 Tf', '42 800 Td', '12 TL'];
      pageLinesForPage.forEach((line, lineIndex) => {
        if (lineIndex > 0) commands.push('T*');
        commands.push(`(${safe(line)}) Tj`);
      });
      commands.push('ET');
      const stream = commands.join('\n');
      objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
      objects[contentId] = '<< /Length ' + new TextEncoder().encode(stream).length + ' >>\nstream\n' + stream + '\nendstream';
    });
    objects[2] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`;
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = new TextEncoder().encode(pdf).length;
      pdf += id + ' 0 obj\n' + objects[id] + '\nendobj\n';
    }
    const xrefOffset = new TextEncoder().encode(pdf).length;
    pdf += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n';
    for (let id = 1; id < objects.length; id++) pdf += String(offsets[id]).padStart(10,'0') + ' 00000 n \n';
    pdf += 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF';
    const blob = new Blob([new TextEncoder().encode(pdf)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'KK-International-Transport-Report.pdf';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };


  return <div className="transport-layout">
    <aside className="transport-sidebar">
      <div className="transport-sidebar-brand"><div className="transport-brand-mark"><Truck size={22}/></div><div><b>K.K. INTERNATIONAL</b><small>TRANSPORT DIVISION</small></div></div>
      <div className="transport-nav-label">WORKSPACE</div>
      <button type="button" className={activeView === 'dashboard' ? 'transport-nav-item active' : 'transport-nav-item'} onClick={() => setActiveView('dashboard')}><LayoutDashboard size={17}/> Dashboard</button>
      <button type="button" className={activeView === 'trips' ? 'transport-nav-item active' : 'transport-nav-item'} onClick={() => setActiveView('trips')}><ClipboardList size={17}/> Trip Cards</button>
      <button type="button" className={activeView === 'trailers' ? 'transport-nav-item active' : 'transport-nav-item'} onClick={() => setActiveView('trailers')}><Truck size={17}/> Trailer Accounts</button>
      <button type="button" className={activeView === 'reports' ? 'transport-nav-item active' : 'transport-nav-item'} onClick={() => setActiveView('reports')}><BarChart3 size={17}/> Reports</button>
      {isOwner && <button type="button" className={activeView === 'access' ? 'transport-nav-item active' : 'transport-nav-item'} onClick={() => setActiveView('access')}><Users size={17}/> Grant Login Access</button>}
      <div className="transport-sidebar-foot"><span>Separate accounts by trailer number</span></div>
    </aside>
    <main className="transport-main">
      <div className="transport-topbar">
        <div><span className="transport-topbar-kicker">K.K. INTERNATIONAL</span><b>{activeView === 'dashboard' ? 'Transport Dashboard' : activeView === 'trips' ? 'Trip Card Management' : activeView === 'trailers' ? 'Trailer Accounts' : activeView === 'access' ? 'Login Access Management' : 'Transport Reports'}</b></div>
        <button type="button" className="secondary" onClick={loadTrips} disabled={loading}><ClipboardList size={15}/> Refresh</button>
      </div>
      <div className="transport-content">
        <div className="page-heading"><div><p className="eyebrow">TRANSPORT OPERATIONS</p><h1>{activeView === 'dashboard' ? 'Dashboard' : activeView === 'trips' ? 'Trip Cards' : activeView === 'trailers' ? 'Trailer Accounts' : activeView === 'access' ? 'Grant Login Access' : 'Reports'}</h1><p className="muted">Manage each trailer's income, expenses and profit separately.</p></div></div>
        {error && <div className="alert">{error}</div>}{notice && <div className="notice">{notice}<button type="button" onClick={() => setNotice('')}>×</button></div>}
        {activeView === 'dashboard' && <>
          <section className="transport-dashboard">
            <div className="transport-dashboard-heading">
              <div><p className="eyebrow">SEPARATE FINANCIAL ACCOUNTS</p><h2>Trailer-wise Overview</h2><p className="muted">Each trailer is shown independently. No brother's income or expenses are combined with the other's.</p></div>
              <button type="button" className="primary" onClick={() => setActiveView('trips')}><Save size={15}/> Add Trip Card</button>
            </div>
            {loading && !trips.length ? <div className="empty-state">Loading trailer accounts…</div> : trailerSummaries.length ? <div className="transport-trailer-grid">
              {trailerSummaries.map(trailer => <article className="transport-trailer-card" key={trailer.vehicleNo}>
                <div className="transport-trailer-card-head"><div><span className="transport-label">TRAILER ACCOUNT</span><h3>{trailer.vehicleNo}</h3></div><span className="transport-trip-count">{trailer.items.length} {trailer.items.length === 1 ? 'trip' : 'trips'}</span></div>
                {trailer.totals.map(total => <div className="transport-currency-block" key={total.currency}>
                  <div className="transport-currency-title">PKR <span>{total.trips} trips</span></div>
                  <div className="transport-metric-grid">
                    <div><small>Freight Income</small><b>{money(total.freight,'PKR')}</b></div>
                    <div><small>Advance Received</small><b>{money(total.advance,'PKR')}</b></div>
                    <div><small>Balance Receivable</small><b>{money(total.balance,'PKR')}</b></div>
                    <div><small>Total Expenses</small><b>{money(total.expenses,'PKR')}</b></div>
                    <div className="profit-metric"><small>Net Profit</small><b>{money(total.profit,'PKR')}</b></div>
                  </div>
                </div>)}
              </article>)}
            </div> : <div className="empty-state transport-dashboard-empty">No trailer trip records found.</div>}
          </section>
          <section className="panel transport-trip-list">
            <div className="panel-head"><div><p className="eyebrow">LATEST RECORDS</p><h2>Recent Trips</h2></div><button type="button" className="secondary" onClick={() => setActiveView('trips')}>Open Trip Cards</button></div>
            
            {trips.length ? <div className="table-wrap"><table><thead><tr><th>Trailer No.</th><th>Loading Date</th><th>Route</th><th>Freight</th><th>Profit</th></tr></thead><tbody>{[...trips].sort((a,b) => (b.loadingDate || '').localeCompare(a.loadingDate || '')).slice(0,8).map(t=><tr key={t.id}><td><b>{t.vehicleNo || 'Unassigned'}</b></td><td>{t.loadingDate || '—'}</td><td>{t.route || '—'}</td><td>{money(amount(t.freight),'PKR')}</td><td>{money(amount(t.profit),'PKR')}</td></tr>)}</tbody></table></div> : <div className="empty-state">No saved trip cards yet.</div>}
          </section>
        </>}
        {activeView === 'trailers' && <>
          <section className="panel transport-trailer-lookup">
            <div className="panel-head"><div><p className="eyebrow">INDIVIDUAL TRAILER LEDGER</p><h2>Open Trailer No.</h2><p className="muted">Enter the registration number to view only that trailer's account.</p></div></div>
            <form className="transport-trailer-search" onSubmit={e => { e.preventDefault(); setOpenedTrailer(trailerSearch.trim()); }}>
              <label>Trailer Registration No.<input value={trailerSearch} onChange={e => setTrailerSearch(e.target.value)} placeholder="Enter trailer number" required /></label>
              <button type="submit" className="primary" disabled={!trailerSearch.trim()}>Open Trailer</button>
            </form>
            {openedTrailer && <>
              <div className="transport-opened-trailer-head">
                <div><span className="transport-label">OPEN TRAILER ACCOUNT</span><h3>{openedTrailer}</h3></div>
                <button type="button" className="secondary" onClick={() => { setOpenedTrailer(''); setTrailerSearch(''); }}>Close Account</button>
              </div>
              <div className="transport-period-picker">
                <span>Show records for</span>
                {['7','30','90'].map(days => <button type="button" key={days} className={trailerRange === days ? 'active' : ''} onClick={() => setTrailerRange(days)}>{days} Days</button>)}
              </div>
              <div className="transport-kpi-grid">
                <div><small>Trips</small><b>{openedTrailerTrips.length}</b></div>
                <div><small>Freight Income</small><b>{money(openedTrailerTotals.freight,'PKR')}</b></div>
                <div><small>Advance Received</small><b>{money(openedTrailerTotals.advance,'PKR')}</b></div>
                <div><small>Balance Receivable</small><b>{money(openedTrailerTotals.balance,'PKR')}</b></div>
                <div><small>Total Expenses</small><b>{money(openedTrailerTotals.expenses,'PKR')}</b></div>
                <div className="transport-kpi-profit"><small>Net Profit</small><b>{money(openedTrailerTotals.profit,'PKR')}</b></div>
              </div>
              <section className="panel transport-trip-list">
                <div className="panel-head"><div><p className="eyebrow">FILTERED TRIP HISTORY</p><h2>{trailerRange}-Day Trip Records</h2><p className="muted">Only records for {openedTrailer}, within the selected period.</p></div></div>
                {openedTrailerTrips.length ? <div className="table-wrap"><table><thead><tr><th>Trip Date</th><th>Route / Station</th><th>Weight</th><th>Freight</th><th>Advance</th><th>Expenses</th><th>Profit</th></tr></thead><tbody>{openedTrailerTrips.map(t => {
                  const tripExpense = expenseFields.reduce((sum,[key]) => sum + amount(t[key] as string),0) + amount(t.driverExp);
                  return <tr key={t.id}><td>{t.loadingDate || '—'}</td><td>{t.route || '—'}</td><td>{t.weight || '—'}</td><td>{money(amount(t.freight),'PKR')}</td><td>{money(amount(t.advance),'PKR')}</td><td>{money(tripExpense,'PKR')}</td><td>{money(amount(t.freight)-tripExpense,'PKR')}</td></tr>;
                })}</tbody></table></div> : <div className="empty-state">No trips for this trailer in the selected {trailerRange}-day period.</div>}
              </section>
            </>}
          </section>
        </>}
        {activeView === 'trips' && <>
              <form id="transport-trip-form" className="panel transport-form" onSubmit={save}>
      <div className="panel-head"><div><p className="eyebrow">TRIP RECORD</p><h2>{editingId ? 'Edit Trip Card' : 'New Trip Card'}</h2><p className="muted">Enter vehicle, route, dates and trip expenses.</p></div><span className="status">Internal fleet only</span></div>
      <div className="transport-section-title"><Truck size={17}/> Trip Details</div>
      <div className="form-grid">
        <label>Vehicle No.<input required value={form.vehicleNo} onChange={e=>update('vehicleNo',e.target.value)} placeholder="e.g. TKR-123"/></label>
        <label>Loading Date<input type="date" value={form.loadingDate} onChange={e=>update('loadingDate',e.target.value)}/></label>
        <label>Return Date<input type="date" value={form.returnDate} onChange={e=>update('returnDate',e.target.value)}/></label>
        <label>Weight<input value={form.weight} onChange={e=>update('weight',e.target.value)} placeholder="e.g. 25 MT"/></label>
        <label className="wide">Route / Station<input value={form.route} onChange={e=>update('route',e.target.value)} placeholder="Loading point → destination / station"/></label>
        <label>Currency<select value={form.currency} onChange={e=>update('currency',e.target.value)}><option>PKR</option><option>USD</option></select></label>
      </div>
      <div className="transport-section-title"><ClipboardList size={17}/> Expense Details</div>
      <div className="form-grid transport-expenses">
        {expenseFields.map(([key,label])=><label key={key}>{label}<input type="number" min="0" step="0.01" value={String(form[key] ?? '')} onChange={e=>update(key,e.target.value)} placeholder="0.00"/></label>)}
        <label>Driver Expense<input type="number" min="0" step="0.01" value={form.driverExp} onChange={e=>update('driverExp',e.target.value)} placeholder="0.00"/></label>
      </div>
      <div className="transport-total"><span>Total Expense (including Driver Exp)</span><strong>{money(totalExpense,form.currency)}</strong></div>
      <div className="transport-section-title"><CheckCircle2 size={17}/> Financial Summary</div>
      <div className="form-grid">
        <label>Freight<input type="number" min="0" step="0.01" value={form.freight} onChange={e=>update('freight',e.target.value)}/></label>
        <label>Advance<input type="number" min="0" step="0.01" value={form.advance} onChange={e=>update('advance',e.target.value)}/></label>
        <label>Balance (Freight − Advance)<input readOnly value={money(balance,form.currency)}/></label>
      </div>
      <div className="transport-profit"><span>Estimated Trip Profit</span><strong>{money(profit,form.currency)}</strong></div>
      <label className="transport-notes">Notes<textarea rows={2} value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Optional trip notes"/></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={reset}>Clear</button><button className="primary" disabled={loading}><Save size={16}/>{loading ? 'Saving…' : editingId ? 'Update Trip Card' : 'Save Card'}</button></div>
    </form>
              <section className="panel transport-trip-list">
      <div className="panel-head"><div><p className="eyebrow">FLEET HISTORY</p><h2>Saved Trip Cards</h2><p className="muted">Review, edit or print previously saved trips.</p></div><span className="status">{trips.length} trips</span></div>
      {loading && !trips.length ? <div className="empty-state">Loading trip cards…</div> : trips.length ? <div className="table-wrap"><table><thead><tr><th>Vehicle No.</th><th>Loading Date</th><th>Return Date</th><th>Route / Station</th><th>Weight</th><th>Freight</th><th>Profit</th><th>Actions</th></tr></thead><tbody>{trips.map(t=><tr key={t.id}><td><b>{t.vehicleNo}</b></td><td>{t.loadingDate || '—'}</td><td>{t.returnDate || '—'}</td><td>{t.route || '—'}</td><td>{t.weight || '—'}</td><td>{money(amount(t.freight),t.currency || 'PKR')}</td><td>{money(amount(t.profit),t.currency || 'PKR')}</td><td><div className="transport-row-actions"><button type="button" className="secondary" onClick={()=>edit(t)}>Edit</button>{isOwner && <button type="button" className="secondary" onClick={()=>print(t)}><Printer size={14}/> Print</button>}<button type="button" className="delete-btn" onClick={()=>remove(t)}>Delete</button></div></td></tr>)}</tbody></table></div> : <div className="empty-state"><div className="empty-icon"><Truck size={22}/></div><b>No trip cards yet</b><p>Save the first trip card above to start the fleet record.</p></div>}
    </section>
        </>}
        {activeView === 'access' && isOwner && <section className="panel transport-trip-list">
          <div className="panel-head"><div><p className="eyebrow">ACCOUNT PERMISSIONS</p><h2>Grant Login Access</h2><p className="muted">Add an email address and select its role. The user signs in with this same email.</p></div><button type="button" className="secondary" onClick={loadAccess} disabled={accessBusy}>Refresh</button></div>
          <form className="transport-trailer-search" onSubmit={grantAccess}>
            <label>Email address<input required type="email" value={accessEmail} onChange={e=>setAccessEmail(e.target.value)} placeholder="person@example.com" /></label>
            <label>Access role<select value={accessRole} onChange={e=>setAccessRole(e.target.value)}><option value="staff">Staff</option>{isPrimaryOwner && <option value="owner">Additional Owner</option>}</select></label>
            <button type="submit" className="primary" disabled={accessBusy || !accessEmail.trim()}>Grant Access</button>
          </form>
          <div className="transport-section-title"><Users size={17}/> Owners</div>
          {ownerAccess.map(item=><div className="staff-row" key={item.id}><div><b>{item.email}</b><small>{item.primary ? 'Primary Owner · Full control' : 'Additional Owner · Full Transport Portal access'}</small></div><span className="status paid">{item.primary ? 'Primary Owner' : 'Owner'}</span>{isPrimaryOwner && !item.primary && <button type="button" className="delete-btn" disabled={accessBusy} onClick={()=>revokeAccess('owner',item)}>Revoke</button>}</div>)}
          <div className="transport-section-title"><Users size={17}/> Staff</div>
          {staffAccess.map(item=><div className="staff-row" key={item.id}><div><b>{item.email}</b><small>Transport and operational access · {item.active ? 'Active' : 'Inactive'}</small></div><span className="status">Staff</span><button type="button" className="delete-btn" disabled={accessBusy} onClick={()=>revokeAccess('staff',item)}>Revoke</button></div>)}
          {accessBusy && <p className="muted">Updating access list…</p>}
          <p className="muted">Staff cannot generate or print trip-card PDFs. Only the Primary Owner can add or remove additional Owners.</p>
        </section>}
        {activeView === 'reports' && <section className="panel transport-trip-list">
          <div className="panel-head"><div><p className="eyebrow">MONTHLY PERFORMANCE</p><h2>Income & Expense Reports</h2><p className="muted">Monthly figures calculated from saved trip cards, in PKR.</p></div><button type="button" className="primary" onClick={downloadReportPdf}>Download PDF</button></div>
          {reportMonths.length ? <div className="table-wrap"><table><thead><tr><th>Month</th><th>Trips</th><th>Freight Income</th><th>Total Expenses</th><th>Net Profit</th></tr></thead><tbody>{reportMonths.map(row=><tr key={row.month}><td><b>{row.month}</b></td><td>{row.trips}</td><td>{money(row.freight,'PKR')}</td><td>{money(row.expenses,'PKR')}</td><td>{money(row.profit,'PKR')}</td></tr>)}</tbody></table></div> : <div className="empty-state">No trip records available for reporting.</div>}
        </section>}
      </div>
    </main>
        {selected && <div className="transport-print-only"><div className="transport-print-head"><h1>K.K. INTERNATIONAL</h1><h2>TRANSPORT DIVISION · TRIP CARD</h2></div><div className="transport-print-grid"><div><b>Vehicle No.</b><span>{selected.vehicleNo}</span></div><div><b>Loading Date</b><span>{selected.loadingDate || '—'}</span></div><div><b>Return Date</b><span>{selected.returnDate || '—'}</span></div><div><b>Route / Station</b><span>{selected.route || '—'}</span></div><div><b>Weight</b><span>{selected.weight || '—'}</span></div></div><h3>Expense Details</h3><table><tbody>{expenseFields.map(([key,label])=><tr key={key}><td>{label}</td><td>{money(amount(selected[key] as string),selected.currency)}</td></tr>)}<tr><td>Driver Exp</td><td>{money(amount(selected.driverExp),selected.currency)}</td></tr><tr><th>Total Expense</th><th>{money(amount(selected.totalExpense),selected.currency)}</th></tr></tbody></table><h3>Financial Summary</h3><table><tbody><tr><td>Freight</td><td>{money(amount(selected.freight),selected.currency)}</td></tr><tr><td>Advance</td><td>{money(amount(selected.advance),selected.currency)}</td></tr><tr><td>Balance</td><td>{money(amount(selected.balance),selected.currency)}</td></tr><tr><th>Profit</th><th>{money(amount(selected.profit),selected.currency)}</th></tr></tbody></table><p>{selected.notes || ''}</p></div>}
  </div>;
}
