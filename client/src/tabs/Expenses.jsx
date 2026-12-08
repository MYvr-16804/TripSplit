import { useMemo, useState } from 'react';
import { Empty, Avatar } from '../components/ui.jsx';
import { CATEGORY_META, money, fmtWall, dayNumber } from '../util.js';
import { expenseShares } from '../../../server/logic.js';

export default function Expenses({ trip, me, isAdmin, openExpense }) {
  const [cat, setCat] = useState('all');
  const [who, setWho] = useState('all');
  const [q, setQ] = useState('');
  const name = (id) => trip.members.find((m) => m.id === id)?.name || '?';

  const list = useMemo(() => trip.expenses
    .filter((e) => (cat === 'all' || e.category === cat) && (who === 'all' || e.paidBy === who || e.participants.includes(who)) && (!q || e.title.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.at > a.at ? 1 : -1)), [trip.expenses, cat, who, q]);

  const groups = useMemo(() => {
    const g = new Map();
    for (const e of list) { const d = e.at.slice(0, 10); g.set(d, [...(g.get(d) || []), e]); }
    return [...g.entries()];
  }, [list]);

  const exportCsv = () => {
    const rows = [['Date', 'Title', 'Category', 'Amount', 'Paid by', 'Split', ...trip.members.map((m) => `Share: ${m.name}`), 'Fixed cost', 'Notes']];
    for (const e of [...trip.expenses].sort((a, b) => (a.at > b.at ? 1 : -1))) {
      const s = expenseShares(e);
      rows.push([e.at.replace('T', ' '), e.title, e.category, (e.amount / 100).toFixed(2), name(e.paidBy), e.splitType, ...trip.members.map((m) => ((s[m.id] || 0) / 100).toFixed(2)), e.fixed ? 'yes' : '', e.notes || '']);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${trip.name.replace(/\W+/g, '-')}-expenses.csv`;
    a.click();
  };

  const canEdit = (e) => trip.status === 'open' && (isAdmin || e.paidBy === me.id || e.createdBy === me.id);
  const fixedTotal = trip.expenses.filter((e) => e.fixed).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="stack">
      <section className="card">
        <div className="row between">
          <h2>Expenses · {money(list.reduce((s, e) => s + e.amount, 0), trip.currency, { round: true })}</h2>
          <button className="btn small" onClick={exportCsv} disabled={!trip.expenses.length}>⬇ CSV</button>
        </div>
        {fixedTotal > 0 && <p className="muted small">Includes {money(fixedTotal, trip.currency, { round: true })} of fixed / pre-booked costs 📌</p>}
        <input placeholder="Search expenses" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips scroll">
          <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>All</button>
          {Object.entries(CATEGORY_META).map(([k, c]) => <button key={k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => setCat(k)}>{c.icon} {c.label}</button>)}
        </div>
        <div className="chips scroll">
          <button className={`chip ${who === 'all' ? 'on' : ''}`} onClick={() => setWho('all')}>Everyone</button>
          {trip.members.map((m) => <button key={m.id} className={`chip person ${who === m.id ? 'on' : ''}`} onClick={() => setWho(m.id)}><Avatar m={m} size={18} /> {m.name}</button>)}
        </div>
      </section>

      {groups.length === 0 ? (
        <section className="card"><Empty icon="🧾" title={trip.expenses.length ? 'Nothing matches these filters' : 'No expenses yet'}>{trip.expenses.length ? 'Try clearing the filters.' : 'Add hotel bookings, tickets and other fixed costs up front, then log spending as you go.'}</Empty></section>
      ) : groups.map(([d, es]) => (
        <section key={d} className="card">
          <div className="row between day-head"><b>Day {dayNumber(trip, d)} · {fmtWall(d, false)}</b><span className="muted">{money(es.reduce((s, e) => s + e.amount, 0), trip.currency)}</span></div>
          <div className="list">
            {es.map((e) => {
              const share = expenseShares(e)[me.id] || 0;
              return (
                <button key={e.id} className="exp-row" onClick={() => canEdit(e) && openExpense(e)} disabled={!canEdit(e)}>
                  <span className="exp-icon" style={{ background: CATEGORY_META[e.category].color + '22' }}>{CATEGORY_META[e.category].icon}</span>
                  <span className="exp-main">
                    <b>{e.title} {e.fixed && <span title="Fixed / pre-booked cost">📌</span>}</b>
                    <small>{e.paidBy === me.id ? 'You' : name(e.paidBy)} paid · {e.splitType === 'exact' ? 'exact split' : 'split equally'} · {e.participants.map(name).join(', ')}</small>
                    {e.notes && <small className="muted">{e.notes}</small>}
                  </span>
                  <span className="exp-amt">{money(e.amount, trip.currency)}<small className={share ? '' : 'muted'}>{share ? `your share ${money(share, trip.currency)}` : 'not involved'}</small></span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
