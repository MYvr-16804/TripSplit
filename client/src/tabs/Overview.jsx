import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Empty } from '../components/ui.jsx';
import { money, fmtWall, dayNumber, timeAgo, CATEGORY_META, MODE_META } from '../util.js';
import { computeBalances } from '../../../server/logic.js';

export default function Overview({ trip, me, openExpense, openInvite }) {
  const { analysis } = trip;
  const [asOfDay, setAsOfDay] = useState(null); // null = now
  const days = useMemo(() => {
    const out = [];
    const d = new Date(trip.startDate + 'T00:00:00Z');
    const end = new Date(trip.endDate + 'T00:00:00Z');
    while (d <= end && out.length < 60) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); }
    return out;
  }, [trip.startDate, trip.endDate]);
  const balances = useMemo(() => (asOfDay ? computeBalances(trip, asOfDay + 'T23:59') : analysis.balances), [trip, asOfDay, analysis]);
  const mine = analysis.balances.find((b) => b.memberId === me.id);
  const myShare = mine?.consumed || 0;
  const recent = [...trip.expenses].sort((a, b) => (b.at > a.at ? 1 : -1)).slice(0, 5);
  const name = (id) => trip.members.find((m) => m.id === id)?.name || '?';
  const maxAbs = Math.max(1, ...balances.map((b) => Math.abs(b.net)));
  const nextStop = trip.stops.find((s) => s.arrival && s.arrival > trip.now);

  return (
    <div className="stack">
      {trip.status === 'closed' && (
        <Link to="insights" className="banner">🎉 Trip closed. See the final report and settlement →</Link>
      )}
      <section className="hero-card">
        <div className="hc-top">
          <div>
            <div className="hc-label">Total trip spend</div>
            <div className="hc-amount">{money(analysis.total, trip.currency, { round: true })}</div>
          </div>
          <div className="hc-me">
            <div className="hc-label">Your balance</div>
            <div className={`hc-net ${mine.net >= 0 ? 'pos' : 'neg'}`}>{mine.net === 0 ? 'Settled' : `${mine.net > 0 ? 'Owed ' : 'You owe '}${money(Math.abs(mine.net), trip.currency)}`}</div>
            <div className="hc-small">Your share so far: {money(myShare, trip.currency)}</div>
          </div>
        </div>
        {trip.budget ? (
          <div className="budget">
            <div className="row between small"><span>Budget</span><span>{money(analysis.total, trip.currency, { round: true })} of {money(trip.budget, trip.currency, { round: true })}</span></div>
            <div className="bar"><i style={{ width: `${Math.min(100, (analysis.total / trip.budget) * 100)}%`, background: analysis.total > trip.budget ? '#f87171' : undefined }} /></div>
          </div>
        ) : null}
        <div className="route-mini">
          {trip.stops.map((s, i) => (
            <span key={s.id} className="rm">
              {i > 0 && <em>{MODE_META[trip.legs[`${trip.stops[i - 1].id}>${s.id}`] || 'car'].icon}</em>}
              <b>{s.name}</b>
            </span>
          ))}
        </div>
        {nextStop && <div className="hc-small">Next stop: <b>{nextStop.name}</b> · arriving {fmtWall(nextStop.arrival)}</div>}
      </section>

      <section className="card">
        <div className="row between">
          <h2>Live balances</h2>
          <select className="compact" value={asOfDay || ''} onChange={(e) => setAsOfDay(e.target.value || null)} aria-label="Balances as of">
            <option value="">Right now</option>
            {days.map((d, i) => <option key={d} value={d}>End of Day {i + 1} ({fmtWall(d, false)})</option>)}
          </select>
        </div>
        <div className="balances">
          {balances.map((b) => {
            const m = trip.members.find((x) => x.id === b.memberId);
            return (
              <div key={b.memberId} className="bal-row">
                <Avatar m={m} />
                <div className="bal-name">{m.name}{m.id === me.id && <small> (you)</small>}{m.leftAt && <small className="muted"> · left</small>}</div>
                <div className="bal-bar">
                  <div className="axis" />
                  <i className={b.net >= 0 ? 'pos' : 'neg'} style={{ width: `${(Math.abs(b.net) / maxAbs) * 50}%` }} />
                </div>
                <div className={`bal-amt ${b.net > 0 ? 'pos' : b.net < 0 ? 'neg' : ''}`}>{b.net > 0 ? '+' : b.net < 0 ? '−' : ''}{money(Math.abs(b.net), trip.currency)}</div>
              </div>
            );
          })}
        </div>
        <p className="muted small">Green is owed money, red owes money. <Link to="insights">See how to settle →</Link></p>
      </section>

      <section className="card">
        <div className="row between"><h2>Recent expenses</h2><Link to="expenses" className="small">All →</Link></div>
        {recent.length === 0 ? (
          <Empty icon="🧾" title="No expenses yet">Tap <b>＋ Expense</b> to add the first one. It takes a few seconds.</Empty>
        ) : (
          <div className="list">
            {recent.map((e) => (
              <button key={e.id} className="exp-row" onClick={() => trip.status === 'open' && openExpense(e)}>
                <span className="exp-icon" style={{ background: CATEGORY_META[e.category].color + '22' }}>{CATEGORY_META[e.category].icon}</span>
                <span className="exp-main"><b>{e.title}</b><small>{name(e.paidBy)} paid · Day {dayNumber(trip, e.at)} · {e.participants.length} people</small></span>
                <span className="exp-amt">{money(e.amount, trip.currency)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {trip.members.length < 2 && (
        <section className="card cta">
          <b>Bring your group in</b>
          <p className="muted">Share the invite link so everyone can see the route and add expenses.</p>
          <button className="btn primary" onClick={openInvite}>Invite people</button>
        </section>
      )}

      <section className="card">
        <h2>Activity</h2>
        <div className="activity">
          {(trip.activity || []).slice(0, 12).map((a, i) => (
            <div key={i} className="act"><b>{a.by}</b> {a.text}<small>{timeAgo(a.at)}</small></div>
          ))}
        </div>
      </section>
    </div>
  );
}
