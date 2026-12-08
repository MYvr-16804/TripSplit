import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, NavLink, Routes, Route, Link } from 'react-router-dom';
import { api, tokenFor, forgetSession, saveSession } from '../api.js';
import { fmtWall } from '../util.js';
import Overview from '../tabs/Overview.jsx';
import RouteTab from '../tabs/RouteTab.jsx';
import Expenses from '../tabs/Expenses.jsx';
import People from '../tabs/People.jsx';
import Insights from '../tabs/Insights.jsx';
import ExpenseSheet from '../components/ExpenseSheet.jsx';
import InviteSheet from '../components/InviteSheet.jsx';

export default function Trip() {
  const { id } = useParams();
  const nav = useNavigate();
  const [trip, setTrip] = useState(null);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState(null);
  const [sheet, setSheet] = useState(null); // {type:'expense', expense?} | {type:'invite'}
  const [live, setLive] = useState(false);
  const versionRef = useRef(0);

  const notify = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind, k: Date.now() });
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 3500); return () => clearTimeout(t); } }, [toast]);

  const load = useCallback(async () => {
    try {
      const t = await api(`/trips/${id}`, { tripId: id });
      versionRef.current = t.version;
      setTrip(t);
      saveSession(id, { name: t.name });
      setErr('');
    } catch (e) { setErr(e.message); if (e.status === 403 || e.status === 404) setTrip(null); }
  }, [id]);

  // initial load + real-time updates via Server-Sent Events, with polling as a fallback
  useEffect(() => {
    if (!tokenFor(id)) { setErr('You are not a member of this trip on this device. Ask for the invite link.'); return; }
    load();
    let es, poll;
    const startPoll = () => { clearInterval(poll); poll = setInterval(() => { if (!document.hidden) load(); }, 4000); };
    try {
      es = new EventSource(`/api/trips/${id}/events?token=${encodeURIComponent(tokenFor(id))}`);
      es.onopen = () => { setLive(true); clearInterval(poll); };
      es.onmessage = (m) => { const { version } = JSON.parse(m.data); if (version !== versionRef.current) load(); };
      es.onerror = () => { setLive(false); es.close(); startPoll(); };
    } catch { startPoll(); }
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { es?.close(); clearInterval(poll); window.removeEventListener('focus', onFocus); };
  }, [id, load]);

  const op = useCallback(async (body, okMsg) => {
    try {
      const t = await api(`/trips/${id}/ops`, { method: 'POST', body, tripId: id });
      versionRef.current = t.version;
      setTrip(t);
      if (okMsg) notify(okMsg);
      return true;
    } catch (e) {
      notify(e.message, 'error');
      if (e.status === 400) load();
      return false;
    }
  }, [id, load, notify]);

  if (err && !trip) {
    return (
      <div className="center-page"><div className="card join-card">
        <div className="brand dark"><span className="logo">🧭</span> TripSplit</div>
        <div className="alert error">{err}</div>
        <div className="row"><Link to="/" className="btn primary" onClick={() => forgetSession(id)}>Go home</Link><button className="btn" onClick={load}>Retry</button></div>
      </div></div>
    );
  }
  if (!trip) return <LoadingTrip />;

  const me = trip.members.find((m) => m.id === trip.me);
  const ctx = { trip, me, isAdmin: me?.role === 'admin', op, notify, openExpense: (expense) => setSheet({ type: 'expense', expense }), openInvite: () => setSheet({ type: 'invite' }) };
  const tabs = [['', '🏠', 'Home'], ['route', '🗺️', 'Route'], ['expenses', '🧾', 'Expenses'], ['people', '👥', 'People'], ['insights', '📊', 'Settle']];

  return (
    <div className="trip">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="icon-btn" onClick={() => nav('/')} aria-label="Home">←</button>
          <div className="tt">
            <div className="tt-name">{trip.name} {trip.status === 'closed' && <span className="badge dark">Closed</span>}</div>
            <div className="tt-sub">{fmtWall(trip.startDate, false)} – {fmtWall(trip.endDate, false)} · {trip.members.length} people <span className={`dot ${live ? 'on' : ''}`} title={live ? 'Live sync on' : 'Syncing by refresh'} /></div>
          </div>
          <button className="btn small light" onClick={ctx.openInvite}>Invite</button>
        </div>
        <nav className="tabs desktop-only">
          {tabs.map(([p, i, l]) => <NavLink key={p} end to={`/t/${id}/${p}`} className="tab">{i} {l}</NavLink>)}
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route index element={<Overview {...ctx} />} />
          <Route path="route" element={<RouteTab {...ctx} />} />
          <Route path="expenses" element={<Expenses {...ctx} />} />
          <Route path="people" element={<People {...ctx} />} />
          <Route path="insights" element={<Insights {...ctx} />} />
        </Routes>
      </main>

      {trip.status === 'open' && <button className="fab" onClick={() => ctx.openExpense(null)} aria-label="Add expense">＋<span>Expense</span></button>}

      <nav className="bottom-nav mobile-only">
        {tabs.map(([p, i, l]) => <NavLink key={p} end to={`/t/${id}/${p}`} className="bn"><span>{i}</span>{l}</NavLink>)}
      </nav>

      {sheet?.type === 'expense' && <ExpenseSheet {...ctx} expense={sheet.expense} onClose={() => setSheet(null)} />}
      {sheet?.type === 'invite' && <InviteSheet trip={trip} onClose={() => setSheet(null)} notify={notify} />}
      {toast && <div key={toast.k} className={`toast ${toast.kind}`}>{toast.msg}</div>}
    </div>
  );
}

function LoadingTrip() {
  return (
    <div className="trip">
      <header className="topbar"><div className="topbar-inner"><div className="skeleton line" style={{ width: 200 }} /></div></header>
      <main className="container"><div className="skeleton tall" /><div className="skeleton tall" /><p className="muted center">Loading trip… (the free server may take ~30s to wake up)</p></main>
    </div>
  );
}
