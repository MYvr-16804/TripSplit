import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { Avatar, Empty } from '../components/ui.jsx';
import { CATEGORY_META, money, dayNumber, fmtWall } from '../util.js';

export default function Insights({ trip, me, isAdmin, op, notify }) {
  const a = trip.analysis;
  const [armed, setArmed] = useState(false);
  const member = (id) => trip.members.find((m) => m.id === id);
  const cur = trip.currency;
  const short = (v) => money(v * 100, cur, { round: true });

  const catData = a.byCategory.map((c) => ({ name: CATEGORY_META[c.category].label, value: c.amount / 100, color: CATEGORY_META[c.category].color }));
  const dayData = a.byDay.map((d) => ({ name: `Day ${dayNumber(trip, d.day)}`, date: fmtWall(d.day, false), value: d.amount / 100 }));
  const personData = a.balances.map((b) => ({ name: b.name, Paid: b.paid / 100, Consumed: b.consumed / 100 }));

  const close = async () => {
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    await op({ op: 'closeTrip' }, 'Trip closed. Final settlement is ready.');
    setArmed(false);
  };
  const summary = () => {
    const lines = [`${trip.name}: total ${money(a.total, cur)}`, '', 'Settle up:'];
    a.settlement.forEach((t) => lines.push(`• ${member(t.from).name} pays ${member(t.to).name} ${money(t.amount, cur)}`));
    if (!a.settlement.length) lines.push('• Everyone is settled 🎉');
    navigator.clipboard.writeText(lines.join('\n')).then(() => notify('Summary copied'), () => notify('Could not copy', 'error'));
  };

  if (!trip.expenses.length) return <section className="card"><Empty icon="📊" title="Nothing to analyse yet">Add a few expenses and the cost breakdown and settlement plan will appear here.</Empty></section>;

  return (
    <div className="stack">
      <section className={`card settle ${trip.status === 'closed' ? 'final' : ''}`}>
        <div className="row between">
          <h2>{trip.status === 'closed' ? '✅ Final settlement' : 'Settle up (live)'}</h2>
          <button className="btn small" onClick={summary}>Copy</button>
        </div>
        <p className="muted small">{a.settlement.length ? `${a.settlement.length} payment${a.settlement.length > 1 ? 's' : ''} settle everything. Debts are simplified, so circular debts cancel out.` : 'Everyone is settled up 🎉'}</p>
        <div className="list">
          {a.settlement.map((t, i) => (
            <div key={i} className="transfer">
              <Avatar m={member(t.from)} size={34} />
              <div className="grow"><b>{member(t.from).name}</b> pays <b>{member(t.to).name}</b></div>
              <div className="tr-amt">{money(t.amount, cur)}</div>
              {(isAdmin || me.id === t.from || me.id === t.to) && (
                <button className="btn small" onClick={() => op({ op: 'addPayment', from: t.from, to: t.to, amount: t.amount }, 'Payment recorded')}>Mark paid</button>
              )}
            </div>
          ))}
        </div>
        {trip.payments?.length > 0 && (
          <details className="small">
            <summary>{trip.payments.length} payment(s) already recorded</summary>
            {trip.payments.map((p) => (
              <div key={p.id} className="row between"><span>{member(p.from).name} → {member(p.to).name} {money(p.amount, cur)} · {fmtWall(p.at)}</span>
                {(isAdmin || p.by === me.id) && <button className="link-btn" onClick={() => op({ op: 'deletePayment', id: p.id }, 'Payment removed')}>undo</button>}</div>
            ))}
          </details>
        )}
        {isAdmin && (trip.status === 'open'
          ? <button className="btn primary block" onClick={close}>{armed ? 'Tap again to close the trip' : '🏁 Close trip & finalise'}</button>
          : <button className="btn block" onClick={() => op({ op: 'reopenTrip' }, 'Trip reopened')}>Reopen trip</button>)}
      </section>

      <section className="stats">
        <div className="stat"><small>Total cost</small><b>{money(a.total, cur, { round: true })}</b></div>
        <div className="stat"><small>Per person (avg)</small><b>{money(Math.round(a.total / trip.members.length), cur, { round: true })}</b></div>
        <div className="stat"><small>Expenses</small><b>{trip.expenses.length}</b></div>
        <div className="stat"><small>Biggest category</small><b>{a.byCategory.length ? CATEGORY_META[[...a.byCategory].sort((x, y) => y.amount - x.amount)[0].category].label : '–'}</b></div>
      </section>

      <section className="card">
        <h2>Who paid vs who consumed</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Person</th><th>Paid</th><th>Consumed</th><th>Net</th></tr></thead>
            <tbody>
              {a.balances.map((b) => (
                <tr key={b.memberId}><td>{b.name}</td><td>{money(b.paid, cur)}</td><td>{money(b.consumed, cur)}</td>
                  <td className={b.net > 0 ? 'pos' : b.net < 0 ? 'neg' : ''}>{b.net > 0 ? '+' : ''}{money(b.net, cur)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="chart">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={personData} margin={{ left: 0, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={70} />
              <Tooltip formatter={(v) => money(v * 100, cur)} />
              <Legend />
              <Bar dataKey="Paid" fill="#0f766e" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Consumed" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>By category</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={catData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {catData.map((c) => <Cell key={c.name} fill={c.color} />)}
                </Pie>
                <Tooltip formatter={(v) => money(v * 100, cur)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            {catData.map((c) => <div key={c.name} className="row between small"><span><i style={{ background: c.color }} /> {c.name}</span><span>{money(c.value * 100, cur)} · {Math.round((c.value * 100 / a.total) * 100)}%</span></div>)}
          </div>
        </section>
        <section className="card">
          <h2>Day-wise spending</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={dayData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={70} />
                <Tooltip formatter={(v) => money(v * 100, cur)} labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload?.date || ''}`} />
                <Bar dataKey="value" name="Spent" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
