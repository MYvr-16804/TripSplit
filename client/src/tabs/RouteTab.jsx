import { useState } from 'react';
import { Sheet } from '../components/ui.jsx';
import RouteMap from '../components/RouteMap.jsx';
import { MODE_META, fmtWall } from '../util.js';

export default function RouteTab({ trip, op }) {
  const [edit, setEdit] = useState(null); // {stop} or {afterId, new:true}
  const stops = trip.stops;

  const legMode = (a, b) => trip.legs[`${a.id}>${b.id}`] || 'car';
  const gmaps = (a, b) => {
    const mode = MODE_META[legMode(a, b)].gmaps;
    const loc = (s) => (s.lat != null ? `${s.lat},${s.lng}` : s.name);
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(loc(a))}&destination=${encodeURIComponent(loc(b))}${mode ? `&travelmode=${mode}` : ''}`;
  };

  return (
    <div className="stack">
      <RouteMap trip={trip} op={op} />
      <section className="card">
        <div className="row between"><h2>Route · {stops.length} stops</h2><button className="btn small" onClick={() => setEdit({ new: true, afterId: stops[stops.length - 2].id })}>＋ Add stop</button></div>
        <ol className="route">
          {stops.map((s, i) => (
            <li key={s.id}>
              <div className="stop">
                <div className={`stop-dot ${i === 0 ? 'start' : i === stops.length - 1 ? 'end' : ''}`}>{i === 0 ? 'A' : i === stops.length - 1 ? 'B' : i}</div>
                <div className="stop-body" onClick={() => setEdit({ stop: s })}>
                  <div className="stop-name">{s.name} <small className="muted">{i === 0 ? 'Origin' : i === stops.length - 1 ? 'Destination' : 'Stop'}</small></div>
                  <div className="stop-meta">
                    {s.arrival && <span>Arrive {fmtWall(s.arrival)}</span>}
                    {s.departure && <span>Leave {fmtWall(s.departure)}</span>}
                    {s.stayHours != null && <span>Stay {s.stayHours >= 24 ? `${+(s.stayHours / 24).toFixed(1)} days` : `${s.stayHours} h`}</span>}
                  </div>
                  {s.notes && <div className="stop-notes">{s.notes}</div>}
                </div>
                <div className="stop-actions">
                  <button className="icon-btn" disabled={i === 0} onClick={() => op({ op: 'moveStop', id: s.id, toIndex: i - 1 })} aria-label="Move up">↑</button>
                  <button className="icon-btn" disabled={i === stops.length - 1} onClick={() => op({ op: 'moveStop', id: s.id, toIndex: i + 1 })} aria-label="Move down">↓</button>
                </div>
              </div>
              {i < stops.length - 1 && (
                <div className="leg">
                  <div className="leg-line" />
                  <select value={legMode(s, stops[i + 1])} onChange={(e) => op({ op: 'setLegMode', fromId: s.id, toId: stops[i + 1].id, mode: e.target.value }, `Travel mode updated`)} aria-label={`Travel mode from ${s.name} to ${stops[i + 1].name}`}>
                    {Object.entries(MODE_META).map(([k, m]) => <option key={k} value={k}>{m.icon} {m.label}</option>)}
                  </select>
                  <a className="small" href={gmaps(s, stops[i + 1])} target="_blank" rel="noreferrer">Directions ↗</a>
                  <button className="link-btn small" onClick={() => setEdit({ new: true, afterId: s.id })}>＋ stop here</button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      {edit && <StopSheet trip={trip} op={op} edit={edit} onClose={() => setEdit(null)} canDelete={stops.length > 2} />}
    </div>
  );
}

function StopSheet({ trip, op, edit, onClose, canDelete }) {
  const s = edit.stop || {};
  const [f, setF] = useState({ name: s.name || '', arrival: s.arrival || '', departure: s.departure || '', stayHours: s.stayHours ?? '', notes: s.notes || '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const after = edit.afterId && trip.stops.find((x) => x.id === edit.afterId);

  const autoStay = () => {
    if (f.arrival && f.departure) {
      const h = (new Date(f.departure) - new Date(f.arrival)) / 3600000;
      if (h >= 0) setF({ ...f, stayHours: String(Math.round(h * 10) / 10) });
    }
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const fields = { ...f, stayHours: f.stayHours === '' ? null : Number(f.stayHours) };
    const ok = edit.new
      ? await op({ op: 'addStop', afterId: edit.afterId, stop: fields }, `Added ${f.name}`)
      : await op({ op: 'updateStop', id: s.id, fields: { ...fields, ...(f.name !== s.name ? { lat: null, lng: null } : {}) } }, 'Stop updated');
    setBusy(false);
    if (ok) onClose();
  };
  const remove = async () => { setBusy(true); if (await op({ op: 'removeStop', id: s.id }, `Removed ${s.name}`)) onClose(); setBusy(false); };

  return (
    <Sheet title={edit.new ? 'Add a stop' : `Edit ${s.name}`} onClose={onClose}
      footer={<>
        {!edit.new && canDelete && <button className="btn danger" onClick={remove} disabled={busy}>Remove</button>}
        <button form="stop-form" className="btn primary grow" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </>}>
      {after && <p className="muted small">Inserted after <b>{after.name}</b>. Everyone sees the new order instantly.</p>}
      <form id="stop-form" className="form" onSubmit={save}>
        <label>Place<input required autoFocus value={f.name} onChange={set('name')} placeholder="e.g. Ajmer" maxLength={80} /></label>
        <div className="grid2">
          <label>Arrival<input type="datetime-local" value={f.arrival} onChange={set('arrival')} onBlur={autoStay} /></label>
          <label>Departure<input type="datetime-local" value={f.departure} onChange={set('departure')} onBlur={autoStay} /></label>
        </div>
        <label>Duration of stay (hours)<input type="number" min="0" step="0.5" value={f.stayHours} onChange={set('stayHours')} /></label>
        <label>Notes<textarea rows={3} value={f.notes} onChange={set('notes')} placeholder="Hotel address, things to see, food to try…" maxLength={1000} /></label>
      </form>
    </Sheet>
  );
}
