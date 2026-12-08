import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Empty } from '../components/ui.jsx';
import { money, fmtWall, dayNumber, timeAgo, CATEGORY_META, MODE_META } from '../util.js';
import { computeBalances } from '../../../server/logic.js';
import CarScene from '../components/CarScene.jsx';
import RouteBoard from '../components/RouteBoard.jsx';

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
      <section className="drive">
        <CarScene trip={trip} me={me} balances={analysis.balances} onPick={(m) => trip.status === 'open' && !m.leftAt ? openExpense(null, m) : null} onInvite={openInvite} />
        <div className="drive-stats">
          <div className="ds"><small>Spent so far</small><b>{money(analysis.total, trip.currency, { round: true })}</b>
            {trip.budget ? <div className="bar"><i style={{ width: `${Math.min(100, (analysis.total / trip.budget) * 100)}%`, background: analysis.total > trip.budget ? '#f87171' : undefined }} /></div> : null}
            {trip.budget ? <small>of {money(trip.budget, trip.currency, { round: true })} budget</small> : null}
          </div>
          <div className="ds"><small>Your spot</small>
            <b className={mine.net > 0 ? 'pos' : mine.net < 0 ? 'neg' : ''}>{mine.net === 0 ? 'All square' : `${mine.net > 0 ? 'Get back ' : 'You owe '}${money(Math.abs(mine.net), trip.currency)}`}</b>
            <small>your share {money(myShare, trip.currency)}</small>
          </div>
          <div className="ds"><small>{nextStop ? 'Next stop' : 'Heading to'}</small><b>{(nextStop || trip.stops[trip.stops.length - 1]).name}</b>
            <small>{nextStop ? fmtWall(nextStop.arrival) : `${trip.stops.length - 2} stop${trip.stops.length === 3 ? '' : 's'} on the way`}</small>
          </div>
        </div>
      </section>

      <RouteBoard trip={trip} />

      <section className="card">
        <div className="row between">
          <h2>Who's up, who's down</h2>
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
        <p className="muted small">Green gets money back, red owes the group. <Link to="insights">Settle up →</Link></p>
      </section>

      <section className="card">
        <div className="row between"><h2>Recent expenses</h2><Link to="expenses" className="small">All →</Link></div>
        {recent.length === 0 ? (
          <Empty icon="🧾" title="Nothing spent yet">Tap someone in the car, or the ＋ button, to log the first bill.</Empty>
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
          <b>The car's a bit empty</b>
          <p className="muted">Send the link to your group. Everyone who joins gets a seat.</p>
          <button className="btn primary" onClick={openInvite}>Invite people</button>
        </section>
      )}

      <section className="card">
        <h2>Trip log</h2>
        <div className="activity">
          {(trip.activity || []).slice(0, 12).map((a, i) => (
            <div key={i} className="act"><b>{a.by}</b> {a.text}<small>{timeAgo(a.at)}</small></div>
          ))}
        </div>
      </section>
    </div>
  );
}
