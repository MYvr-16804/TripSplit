import { useState } from 'react';
import { Avatar, Sheet } from '../components/ui.jsx';
import { fmtWall, money } from '../util.js';

export default function People({ trip, me, isAdmin, op, openInvite }) {
  const [edit, setEdit] = useState(null);
  const [adding, setAdding] = useState(false);
  const bal = Object.fromEntries(trip.analysis.balances.map((b) => [b.memberId, b]));
  return (
    <div className="stack">
      <section className="card">
        <div className="row between"><h2>People · {trip.members.length}</h2><button className="btn small primary" onClick={openInvite}>Invite</button></div>
        <div className="list">
          {trip.members.map((m) => (
            <div key={m.id} className="person-row">
              <Avatar m={m} size={40} />
              <div className="grow">
                <div><b>{m.name}</b>{m.id === me.id && ' (you)'} {m.role === 'admin' && <span className="badge">Admin</span>} {m.leftAt && <span className="badge gray">Left</span>} {!m.claimed && <span className="badge gray" title="Added by the admin and hasn't opened the trip yet">Not joined on a device</span>}</div>
                <div className="muted small">Joined {fmtWall(m.joinedAt)}{m.leftAt && ` · left ${fmtWall(m.leftAt)}`}</div>
                <div className="muted small">Paid {money(bal[m.id].paid, trip.currency)} · share {money(bal[m.id].consumed, trip.currency)}</div>
              </div>
              {(isAdmin || m.id === me.id) && <button className="btn small" onClick={() => setEdit(m)}>Edit</button>}
            </div>
          ))}
        </div>
        {isAdmin && <button className="btn block" onClick={() => setAdding(true)}>＋ Add someone without the app</button>}
      </section>
      <section className="card info">
        <h3>How fair splitting works</h3>
        <ul className="small">
          <li>People are included by default only in expenses dated <b>after they joined</b> and <b>before they left</b>.</li>
          <li>The admin can still include someone in an earlier expense (e.g. a hotel they will use).</li>
          <li>Mark someone as left from a time, and later expenses won't charge them.</li>
        </ul>
      </section>
      {edit && <MemberSheet trip={trip} m={edit} isAdmin={isAdmin} self={edit.id === me.id} op={op} onClose={() => setEdit(null)} />}
      {adding && <AddSheet trip={trip} op={op} onClose={() => setAdding(false)} />}
    </div>
  );
}

function MemberSheet({ trip, m, isAdmin, self, op, onClose }) {
  const [name, setName] = useState(m.name);
  const [joinedAt, setJoinedAt] = useState(m.joinedAt);
  const [left, setLeft] = useState(!!m.leftAt);
  const [leftAt, setLeftAt] = useState(m.leftAt || trip.now);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { op: 'updateMember', memberId: m.id };
    if (name !== m.name) body.name = name;
    if (isAdmin) {
      if (joinedAt !== m.joinedAt) body.joinedAt = joinedAt;
      const nl = left ? leftAt : null;
      if (nl !== m.leftAt) body.leftAt = nl;
    }
    const ok = Object.keys(body).length > 2 ? await op(body, 'Saved') : true;
    setBusy(false);
    if (ok) onClose();
  };
  const role = async () => { setBusy(true); if (await op({ op: 'updateMember', memberId: m.id, role: m.role === 'admin' ? 'member' : 'admin' }, 'Role updated')) onClose(); setBusy(false); };
  return (
    <Sheet title={`Edit ${m.name}`} onClose={onClose} footer={<>
      {isAdmin && <button className="btn" onClick={role} disabled={busy}>{m.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>}
      <button form="mform" className="btn primary grow" disabled={busy}>Save</button>
    </>}>
      <form id="mform" className="form" onSubmit={save}>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
        {isAdmin ? (
          <>
            <label>Joined the trip at<input type="datetime-local" value={joinedAt} onChange={(e) => e.target.value && setJoinedAt(e.target.value)} /></label>
            <label className="toggle"><input type="checkbox" checked={left} onChange={(e) => setLeft(e.target.checked)} /><span>Left the trip early<small>Not charged for expenses after this time</small></span></label>
            {left && <label>Left at<input type="datetime-local" value={leftAt} onChange={(e) => e.target.value && setLeftAt(e.target.value)} /></label>}
          </>
        ) : self && <p className="muted small">Only the admin can change join and leave times.</p>}
      </form>
    </Sheet>
  );
}

function AddSheet({ trip, op, onClose }) {
  const [name, setName] = useState('');
  const [joinedAt, setJoinedAt] = useState(trip.now);
  const [busy, setBusy] = useState(false);
  const save = async (e) => { e.preventDefault(); setBusy(true); if (await op({ op: 'addMember', name, joinedAt }, `Added ${name}`)) onClose(); setBusy(false); };
  return (
    <Sheet title="Add a person" onClose={onClose} footer={<button form="aform" className="btn primary grow" disabled={busy}>Add</button>}>
      <form id="aform" className="form" onSubmit={save}>
        <p className="muted small">For friends who won't use the app. They can claim their name later from the invite link.</p>
        <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></label>
        <label>Joined at<input type="datetime-local" value={joinedAt} onChange={(e) => e.target.value && setJoinedAt(e.target.value)} /></label>
      </form>
    </Sheet>
  );
}
