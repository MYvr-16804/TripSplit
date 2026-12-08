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
  const create = (e) => { e.preventDefault(); go('create', async () => {
    const r = await api('/trips', { method: 'POST', body: { ...f, budget: f.budget ? Number(f.budget) * 100 : undefined, tz: tz() } });
    saveSession(r.tripId, { token: r.token, memberId: r.memberId, name: f.name });
    nav(`/t/${r.tripId}`);
  }); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="home">
      <header className="hero">
        <div className="brand"><span className="logo">🧭</span> TripSplit</div>
        <h1>Everyone in the car.<br /><span>Nobody doing maths at the end.</span></h1>
        <p>Map out the stops, pile your friends in, and log who paid for what along the way. When you're home, you get one short list of who sends money to whom.</p>
        <div className="hero-actions">
          <a className="btn primary lg" href="#create">Start a trip</a>
        </div>
        <div className="hero-strip">
          <span>🚩 Start</span><i /><span>🚆 by train</span><i /><span>📍 a stop or three</span><i /><span>🚕 by cab</span><i /><span>🏁 Destination</span>
        </div>
      </header>

      <main className="container narrow">
        {err && <div className="alert error">{err}</div>}

        {my.length > 0 && (
          <section className="card">
            <h2>Pick up where you left off</h2>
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
          <h2>Got a code from a friend?</h2>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (code.trim()) nav(`/join/${code.trim().toUpperCase()}`); }}>
            <input placeholder="6-letter code, e.g. K7PQ2M" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} style={{ textTransform: 'uppercase' }} />
            <button className="btn primary" disabled={!code.trim()}>Join</button>
          </form>
        </section>

        <section className="card" id="create">
          <h2>Start a trip</h2>
          <form className="form" onSubmit={create}>
            <label>Trip name<input required value={f.name} onChange={set('name')} placeholder="e.g. Monsoon Konkan run" maxLength={80} /></label>
            <label>Your name<input required value={f.yourName} onChange={set('yourName')} placeholder="What should the group call you?" maxLength={40} /></label>
            <div className="grid2">
              <label>Origin<input required value={f.origin} onChange={set('origin')} placeholder="Leaving from" /></label>
              <label>Destination<input required value={f.destination} onChange={set('destination')} placeholder="Going to" /></label>
              <label>Start date<input type="date" required value={f.startDate} onChange={set('startDate')} /></label>
              <label>End date<input type="date" required min={f.startDate} value={f.endDate} onChange={set('endDate')} /></label>
            </div>
            <div className="grid2">
              <label>Base currency
                <select value={f.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <label>Budget (optional)<input inputMode="numeric" value={f.budget || ''} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/[^\d]/g, '') })} placeholder="e.g. 40000" /></label>
            </div>
            <button className="btn primary lg block" disabled={!!busy}>{busy === 'create' ? 'Setting things up…' : 'Create trip & get invite link'}</button>
          </form>
        </section>

        <section className="features">
          {[
            ['🛣️', 'Plans change. So does the route.', 'Squeeze in a detour between two stops, switch the bus to a train, drag things around. Everyone sees it.'],
            ['🙋', 'Joined on day three?', "You only pay for what happened after you showed up. Leave early and you're off the hook from then on."],
            ['📱', 'Same trip on every phone', 'Someone logs the dinner bill and it shows up for the rest of the car a few seconds later.'],
            ['💸', 'Fewer UPI requests', 'All the IOUs get netted out, so the group settles with as few transfers as possible.'],
          ].map(([i, t, d]) => (
            <div key={t} className="feature"><div className="fi">{i}</div><b>{t}</b><p>{d}</p></div>
          ))}
        </section>
        <footer className="foot">TripSplit · made for road trips, train trips and everything in between</footer>
      </main>
    </div>
  );
}
