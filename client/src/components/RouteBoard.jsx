import { Link } from 'react-router-dom';
import { MODE_META, fmtWall } from '../util.js';

// Map-style journey board: real geography when every stop has coordinates,
// otherwise a winding road. Origin, every stop in between, and the destination.
export default function RouteBoard({ trip }) {
  const stops = trip.stops;
  const W = 640, H = 260, P = 60;
  const geo = false; // stylised winding road reads better than true geography at this size
  let pts;
  if (geo && stops.length > 1) {
    const lats = stops.map((s) => s.lat), lngs = stops.map((s) => s.lng);
    const [minLa, maxLa, minLo, maxLo] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    const sx = (W - 2 * P) / Math.max(maxLo - minLo, 0.01), sy = (H - 2 * P) / Math.max(maxLa - minLa, 0.01);
    const s = Math.min(sx, sy);
    const ox = (W - (maxLo - minLo) * s) / 2, oy = (H - (maxLa - minLa) * s) / 2;
    pts = stops.map((st) => [ox + (st.lng - minLo) * s, H - (oy + (st.lat - minLa) * s)]);
  } else {
    pts = stops.map((_, i) => {
      const t = stops.length === 1 ? 0.5 : i / (stops.length - 1);
      return [P + t * (W - 2 * P), H / 2 + (i % 2 ? -1 : 1) * (H / 2 - P - 10) * (i === 0 || i === stops.length - 1 ? 0.25 : 0.8)];
    });
  }
  const seg = (a, b) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const c = [mx - dy * 0.18, my + dx * 0.18];
    return { d: `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`, mid: [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4] };
  };
  const legs = pts.slice(1).map((b, i) => ({ ...seg(pts[i], b), mode: trip.legs[`${stops[i].id}>${stops[i + 1].id}`] || 'car' }));
  const nextIdx = stops.findIndex((s) => s.arrival && s.arrival > trip.now);

  return (
    <section className="card board">
      <div className="row between"><h2>The way there</h2><Link to="route" className="small">Edit route →</Link></div>
      <div className="board-map">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Route: ${stops.map((s) => s.name).join(' to ')}`}>
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#d9e7df" strokeWidth="1" /></pattern>
            <radialGradient id="land1"><stop offset="0" stopColor="#c7e9d3" /><stop offset="1" stopColor="#c7e9d300" /></radialGradient>
            <radialGradient id="water"><stop offset="0" stopColor="#bfdbfe" /><stop offset="1" stopColor="#bfdbfe00" /></radialGradient>
          </defs>
          <rect width={W} height={H} fill="#eef6f0" />
          <rect width={W} height={H} fill="url(#grid)" />
          <ellipse cx={W * 0.2} cy={H * 0.25} rx="150" ry="90" fill="url(#land1)" />
          <ellipse cx={W * 0.8} cy={H * 0.8} rx="170" ry="80" fill="url(#land1)" />
          <ellipse cx={W * 0.9} cy={H * 0.12} rx="120" ry="60" fill="url(#water)" />
          {legs.map((l, i) => (
            <g key={i}>
              <path d={l.d} fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" opacity=".9" />
              <path d={l.d} fill="none" stroke={l.mode === 'flight' ? '#93c5fd' : l.mode === 'train' ? '#fcd34d' : '#fff'} strokeWidth="2" strokeDasharray={l.mode === 'flight' ? '2 8' : '10 9'} strokeLinecap="round" />
            </g>
          ))}
          {legs.map((l, i) => (
            <g key={'m' + i} transform={`translate(${l.mid[0]},${l.mid[1]})`}>
              <circle r="15" fill="#fff" stroke="#0f766e" strokeWidth="2" />
              <text textAnchor="middle" dominantBaseline="central" fontSize="15">{MODE_META[l.mode].icon}</text>
            </g>
          ))}
          {pts.map((p, i) => {
            const s = stops[i];
            const first = i === 0, last = i === stops.length - 1;
            const color = first ? '#0f766e' : last ? '#e11d48' : '#f59e0b';
            const below = p[1] < 70;
            return (
              <g key={s.id} transform={`translate(${p[0]},${p[1]})`} className={i === nextIdx ? 'next-pin' : ''}>
                {i === nextIdx && <circle r="20" fill={color} opacity=".25" className="pulse" />}
                <path d="M0,0 C-11,-14 -11,-30 0,-30 C11,-30 11,-14 0,0Z" fill={color} stroke="#fff" strokeWidth="2" transform="translate(0,2)" />
                <circle cy="-19" r="4.5" fill="#fff" />
                <g transform={`translate(0,${below ? 24 : -40})`}>
                  <rect x={-(s.name.length * 4 + 14)} y="-12" width={s.name.length * 8 + 28} height="22" rx="11" fill="#fff" stroke="#e2e8f0" />
                  <text textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="700" fill="#0f172a">{first ? '🚩 ' : last ? '🏁 ' : ''}{s.name}</text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="board-list">
        {stops.map((s, i) => (
          <div key={s.id} className="bl-item">
            <span className={`bl-dot ${i === 0 ? 'start' : i === stops.length - 1 ? 'end' : ''}`} />
            <div><b>{s.name}</b><small>{i === 0 ? 'Start' : i === stops.length - 1 ? 'Destination' : `Stop ${i}`}{s.arrival ? ` · ${fmtWall(s.arrival)}` : s.departure ? ` · leaves ${fmtWall(s.departure)}` : ''}</small></div>
            {i < stops.length - 1 && <span className="bl-mode">{MODE_META[trip.legs[`${s.id}>${stops[i + 1].id}`] || 'car'].icon}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
