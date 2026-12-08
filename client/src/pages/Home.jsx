import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, saveSession, sessions, tz } from '../api.js';
import { CURRENCIES } from '../util.js';

const today = () => new Date().toLocaleDateString('en-CA');

export default function Home() {
  const nav = useNavigate();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [f, setF] = useState({ name: '', yourName: '', origin: '', destination: '', startDate: today(), endDate: today(), currency: 'INR' });
  const my = Object.entries(sessions()).sort((a, b) => b[1].savedAt - a[1].savedAt);

  const go = async (kind, fn) => {
    setErr(''); setBusy(kind);
    try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const demo = () => go('demo', async () => {
    const r = await api('/demo', { method: 'POST', body: { tz: tz() } });
    saveSession(r.tripId, { token: r.token, memberId: r.memberId, name: 'Rajasthan Trip (demo)' });
    nav(`/t/${r.tripId}`);
  });
  const create = (e) => { e.preventDefault(); go('create', async () => {
    const r = await api('/trips', { method: 'POST', body: { ...f, tz: tz() } });
    saveSession(r.tripId, { token: r.token, memberId: r.memberId, name: f.name });
    nav(`/t/${r.tripId}`);
  }); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="home">
      <header className="hero">
        <div className="brand"><span className="logo">🧭</span> TripSplit</div>
        <h1>Plan the route together.<br /><span>Split the costs fairly.</span></h1>
        <p>Multi-stop trips, friends who join late or leave early, and a settle-up plan with the fewest payments.</p>
        <div className="hero-actions">
          <button className="btn primary lg" onClick={demo} disabled={!!busy}>{busy === 'demo' ? 'Loading demo…' : '✨ Try the demo trip'}</button>
          <a className="btn ghost lg light" href="#create">Create a trip</a>
        </div>
        <div className="hero-strip">
          <span>🚆 Delhi</span><i /><span>🚕 Jaipur</span><i /><span>🚕 Ajmer</span><i /><span>🚌 Pushkar</span><i /><span>🏁 Udaipur</span>
        </div>
      </header>

      <main className="container narrow">
        {err && <div className="alert error">{err}</div>}

        {my.length > 0 && (
          <section className="card">
            <h2>Your trips</h2>
            <div className="list">
              {my.map(([id, s]) => (
                <Link key={id} to={`/t/${id}`} className="list-row link">
                  <span>🧳 {s.name || 'Trip'}</span><span className="muted">Open →</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="card">
          <h2>Join a trip</h2>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (code.trim()) nav(`/join/${code.trim().toUpperCase()}`); }}>
            <input placeholder="Enter 6-letter join code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} style={{ textTransform: 'uppercase' }} />
            <button className="btn primary" disabled={!code.trim()}>Join</button>
          </form>
        </section>

        <section className="card" id="create">
          <h2>Create a new trip</h2>
          <form className="form" onSubmit={create}>
            <label>Trip name<input required value={f.name} onChange={set('name')} placeholder="Goa with the gang" maxLength={80} /></label>
            <label>Your name<input required value={f.yourName} onChange={set('yourName')} placeholder="Aman" maxLength={40} /></label>
            <div className="grid2">
              <label>Origin<input required value={f.origin} onChange={set('origin')} placeholder="Delhi" /></label>
              <label>Destination<input required value={f.destination} onChange={set('destination')} placeholder="Udaipur" /></label>
              <label>Start date<input type="date" required value={f.startDate} onChange={set('startDate')} /></label>
              <label>End date<input type="date" required min={f.startDate} value={f.endDate} onChange={set('endDate')} /></label>
            </div>
            <label>Base currency
              <select value={f.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <button className="btn primary lg block" disabled={!!busy}>{busy === 'create' ? 'Creating…' : 'Create trip'}</button>
          </form>
        </section>

        <section className="features">
          {[
            ['🗺️', 'Multi-stop routes', 'Add, reorder and insert stops anywhere, with a travel mode for every leg and a live map.'],
            ['👥', 'Late joiners handled', 'People are only charged for expenses after they join and before they leave.'],
            ['⚡', 'Live for everyone', 'Changes sync instantly to every member’s phone.'],
            ['🤝', 'Fewest payments', 'Debts are simplified so the group settles with the minimum transfers.'],
          ].map(([i, t, d]) => (
            <div key={t} className="feature"><div className="fi">{i}</div><b>{t}</b><p>{d}</p></div>
          ))}
        </section>
        <footer className="foot">Built for PromptWars × GDG IIT Patna</footer>
      </main>
    </div>
  );
}
