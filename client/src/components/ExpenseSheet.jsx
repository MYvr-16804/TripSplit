import { useMemo, useState } from 'react';
import { Sheet, Avatar } from './ui.jsx';
import { CATEGORY_META, money, toMinor } from '../util.js';
import { isActiveAt, equalSplit } from '../../../server/logic.js';

export default function ExpenseSheet({ trip, me, isAdmin, op, expense, payer, onClose }) {
  const editing = !!expense;
  const [title, setTitle] = useState(expense?.title || '');
  const [amount, setAmount] = useState(expense ? String(expense.amount / 100) : '');
  const [category, setCategory] = useState(expense?.category || 'food');
  const [at, setAt] = useState(expense?.at || trip.now);
  const [paidBy, setPaidBy] = useState(expense?.paidBy || payer?.id || me.id);
  const [touched, setTouched] = useState(editing);
  const [picked, setPicked] = useState(expense?.participants || null);
  const [splitType, setSplitType] = useState(expense?.splitType || 'equal');
  const [exact, setExact] = useState(() => Object.fromEntries(Object.entries(expense?.exact || {}).map(([k, v]) => [k, String(v / 100)])));
  const [fixed, setFixed] = useState(expense?.fixed || false);
  const [notes, setNotes] = useState(expense?.notes || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const eligible = useMemo(() => trip.members.filter((m) => isActiveAt(m, at)).map((m) => m.id), [trip.members, at]);
  const participants = touched && picked ? picked : eligible;
  const total = toMinor(amount);

  const toggle = (id) => {
    const cur = participants;
    const m = trip.members.find((x) => x.id === id);
    if (!cur.includes(id) && !isActiveAt(m, at) && !isAdmin) {
      setErr(`${m.name} wasn't on the trip at this time. Only the admin can include them.`);
      return;
    }
    setErr('');
    setTouched(true);
    setPicked(cur.includes(id) ? cur.filter((x) => x !== id) : trip.members.map((x) => x.id).filter((x) => x === id || cur.includes(x)));
  };

  const preview = useMemo(() => {
    if (!(total > 0) || !participants.length) return null;
    if (splitType === 'equal') return equalSplit(total, participants);
    return Object.fromEntries(participants.map((p) => [p, toMinor(exact[p] || 0) || 0]));
  }, [total, participants, splitType, exact]);
  const exactSum = splitType === 'exact' && preview ? Object.values(preview).reduce((a, b) => a + b, 0) : 0;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!(total > 0)) return setErr('Enter an amount greater than zero');
    if (!title.trim()) return setErr('Add a short title');
    if (!participants.length) return setErr('Pick at least one person');
    if (splitType === 'exact' && exactSum !== total) return setErr(`Exact amounts add up to ${money(exactSum, trip.currency)}, not ${money(total, trip.currency)}`);
    const body = {
      title, amount: total, category, at, paidBy, participants, splitType, fixed, notes,
      exact: splitType === 'exact' ? preview : undefined,
    };
    setBusy(true);
    const ok = await op(editing ? { op: 'updateExpense', id: expense.id, expense: body } : { op: 'addExpense', expense: body }, editing ? 'Expense updated' : 'Expense added');
    setBusy(false);
    if (ok) onClose();
  };

  const del = async () => {
    if (!confirmDelete()) return;
    setBusy(true);
    if (await op({ op: 'deleteExpense', id: expense.id }, 'Expense deleted')) onClose();
    setBusy(false);
  };
  const [armed, setArmed] = useState(false);
  const confirmDelete = () => { if (armed) return true; setArmed(true); setTimeout(() => setArmed(false), 3000); return false; };

  const fillRemaining = (id) => {
    const others = participants.filter((p) => p !== id).reduce((s, p) => s + (toMinor(exact[p] || 0) || 0), 0);
    setExact({ ...exact, [id]: String(Math.max(0, total - others) / 100) });
  };

  return (
    <Sheet title={editing ? 'Edit expense' : payer ? `${payer.id === me.id ? 'You' : payer.name} paid for…` : 'Add expense'} onClose={onClose}
      footer={<>
        {editing && <button type="button" className="btn danger" onClick={del} disabled={busy}>{armed ? 'Tap again to delete' : 'Delete'}</button>}
        <button form="expense-form" className="btn primary grow" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}</button>
      </>}>
      <form id="expense-form" className="form" onSubmit={submit}>
        <div className="amount-input">
          <span>{trip.currency}</span>
          <input inputMode="decimal" autoFocus={!editing} placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Amount" />
        </div>
        <input placeholder="What was it? Dinner, fuel, tickets…" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} aria-label="Title" />
        <div className="chips">
          {Object.entries(CATEGORY_META).map(([k, c]) => (
            <button type="button" key={k} className={`chip ${category === k ? 'on' : ''}`} onClick={() => setCategory(k)}>{c.icon} {c.label}</button>
          ))}
        </div>

        <div className="field-label">Paid by</div>
        <div className="chips">
          {trip.members.map((m) => (
            <button type="button" key={m.id} className={`chip person ${paidBy === m.id ? 'on' : ''}`} onClick={() => setPaidBy(m.id)}><Avatar m={m} size={20} /> {m.id === me.id ? 'You' : m.name}</button>
          ))}
        </div>

        <div className="field-label row between">
          <span>Split between</span>
          <div className="seg">
            <button type="button" className={splitType === 'equal' ? 'on' : ''} onClick={() => setSplitType('equal')}>Equally</button>
            <button type="button" className={splitType === 'exact' ? 'on' : ''} onClick={() => setSplitType('exact')}>Exact amounts</button>
          </div>
        </div>
        <div className="split-list">
          {trip.members.map((m) => {
            const on = participants.includes(m.id);
            const active = isActiveAt(m, at);
            return (
              <div key={m.id} className={`split-row ${on ? 'on' : ''} ${!active ? 'inactive' : ''}`}>
                <label className="split-check">
                  <input type="checkbox" checked={on} onChange={() => toggle(m.id)} />
                  <Avatar m={m} size={26} />
                  <span>{m.name}{!active && <small className="warn"> {m.leftAt && at >= m.leftAt ? 'had left' : 'not joined yet'}{isAdmin ? '' : ' · admin only'}</small>}</span>
                </label>
                {on && splitType === 'equal' && preview && <span className="muted">{money(preview[m.id], trip.currency)}</span>}
                {on && splitType === 'exact' && (
                  <span className="row tight">
                    <input className="mini" inputMode="decimal" placeholder="0" value={exact[m.id] || ''} onChange={(e) => setExact({ ...exact, [m.id]: e.target.value.replace(/[^\d.]/g, '') })} aria-label={`${m.name}'s share`} />
                    <button type="button" className="link-btn" onClick={() => fillRemaining(m.id)} title="Fill the remaining amount">rest</button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {splitType === 'exact' && total > 0 && (
          <div className={`small ${exactSum === total ? 'ok-text' : 'warn'}`}>
            {exactSum === total ? '✓ Adds up exactly' : `${money(total - exactSum, trip.currency)} ${total - exactSum > 0 ? 'left to assign' : 'over the total'}`}
          </div>
        )}
        {!touched && eligible.length < trip.members.length && (
          <div className="hint">Only people on the trip at this date/time are included by default.</div>
        )}

        <div className="grid2">
          <label>Date & time<input type="datetime-local" value={at} onChange={(e) => e.target.value && setAt(e.target.value)} /></label>
          <label className="toggle"><input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} /> <span>Fixed / pre-booked cost<small>Hotel, tickets, rentals known in advance</small></span></label>
        </div>
        <input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
        {err && <div className="alert error">{err}</div>}
      </form>
    </Sheet>
  );
}
