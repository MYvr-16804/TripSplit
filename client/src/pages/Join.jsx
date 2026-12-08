import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, saveSession, sessions } from '../api.js';
import { fmtWall } from '../util.js';

export default function Join() {
  const { code } = useParams();
  const nav = useNavigate();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/join/${code}`).then((i) => {
      if (sessions()[i.id]) return nav(`/t/${i.id}`, { replace: true });
      setInfo(i);
    }).catch((e) => setErr(e.message));
  }, [code]);

  const join = async (body) => {
    setBusy(true); setErr('');
    try {
      const r = await api(`/join/${code}`, { method: 'POST', body });
      saveSession(r.tripId, { token: r.token, memberId: r.memberId, name: info.name });
      nav(`/t/${r.tripId}`);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  const unclaimed = info?.members.filter((m) => !m.claimed) || [];
  return (
    <div className="center-page">
      <div className="card join-card">
        <div className="brand dark"><span className="logo">🧭</span> TripSplit</div>
        {!info && !err && <div className="skeleton tall" />}
        {err && !info && (<><div className="alert error">{err}</div><Link to="/" className="btn">Go home</Link></>)}
        {info && (
          <>
            <p className="muted small">You're invited to</p>
            <h1>{info.name}</h1>
            <p className="route-line">{info.route.join(' → ')}</p>
            <p className="muted small">{fmtWall(info.startDate, false)} to {fmtWall(info.endDate, false)} · {info.members.length} people</p>
            {err && <div className="alert error">{err}</div>}
            <form className="form" onSubmit={(e) => { e.preventDefault(); join({ name }); }}>
              <label>Your name<input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neha" maxLength={40} /></label>
              <button className="btn primary lg block" disabled={busy}>{busy ? 'Joining…' : 'Join trip'}</button>
              <p className="muted small">Your join time is recorded, so you won't be charged for expenses from before you joined.</p>
            </form>
            {unclaimed.length > 0 && (
              <div className="claim">
                <p className="small"><b>Already on the list?</b> Pick your name to continue on this device:</p>
                <div className="chips">
                  {unclaimed.map((m) => <button key={m.id} className="chip" disabled={busy} onClick={() => join({ claimId: m.id })}>I'm {m.name}</button>)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
