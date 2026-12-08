import { money } from '../util.js';
import { initials, avatarColor } from '../util.js';

// A 3D-tilted, roof-off car seen from above. Every trip member gets a seat;
// the admin drives. The car grows a row whenever the seats fill up.
export default function CarScene({ trip, me, balances, onPick, onInvite }) {
  const members = [...trip.members].sort((a, b) => (a.role === 'admin' ? -1 : 0) - (b.role === 'admin' ? -1 : 0) || (a.joinedAt > b.joinedAt ? 1 : -1));
  const seatsNeeded = Math.max(4, members.length + 1);
  const rows = Math.ceil(seatsNeeded / 2);
  const seats = Array.from({ length: rows * 2 }, (_, i) => members[i] || null);
  const bal = Object.fromEntries(balances.map((b) => [b.memberId, b]));
  const moving = trip.status === 'open';
  const firstEmpty = seats.findIndex((s) => !s);

  return (
    <div className={`car-scene ${moving ? 'moving' : ''}`}>
      <div className="road"><div className="lane" /></div>
      <div className="car-stage">
        <div className="car" style={{ '--rows': rows }}>
          <div className="car-shadow" />
          <div className="wheel fl" /><div className="wheel fr" /><div className="wheel bl" /><div className="wheel br" />
          <div className="car-body">
            <div className="hood"><i className="hl l" /><i className="hl r" /><span className="grille" /></div>
            <div className="windshield" />
            <div className="cabin">
              {seats.map((m, i) => (
                <div key={m ? m.id : `empty-${i}`} className={`seat ${i % 2 ? 'right' : 'left'} ${m ? 'taken' : 'empty'} ${m?.leftAt ? 'gone' : ''}`}>
                  <div className="cushion" />
                  {i === 0 && <div className="steering" />}
                  {m ? (
                    <button className="passenger" onClick={() => onPick(m)} title={`Add an expense paid by ${m.name}`}>
                      <span className="head" style={{ background: avatarColor(m.id) }}>{initials(m.name)}</span>
                      <span className="tag">
                        <b>{m.id === me.id ? 'You' : m.name}</b>
                        <em className={bal[m.id]?.net > 0 ? 'pos' : bal[m.id]?.net < 0 ? 'neg' : ''}>
                          {m.leftAt ? 'left the trip' : bal[m.id]?.net ? `${bal[m.id].net > 0 ? '+' : '−'}${money(Math.abs(bal[m.id].net), trip.currency, { round: true })}` : 'square'}
                        </em>
                      </span>
                    </button>
                  ) : i === firstEmpty ? (
                    <button className="free" onClick={onInvite} title="Invite someone"><span>＋</span><small>Invite</small></button>
                  ) : <div className="free idle" />}
                </div>
              ))}
            </div>
            <div className="rear"><i className="tail l" /><i className="tail r" /></div>
          </div>
        </div>
      </div>
      <div className="car-caption">Tap anyone in the car to log what they paid for.</div>
    </div>
  );
}
