// Hand-built 2D scene: a kid strolling along a road, holding up a "Trip Plan" board.
export default function KidHero() {
  return (
    <svg className="kid-hero" viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A kid walking with a Trip Plan board">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bdf3ea" /><stop offset="1" stopColor="#f0fdfa" /></linearGradient>
        <linearGradient id="hillA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset="1" stopColor="#14b8a6" /></linearGradient>
        <linearGradient id="hillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2dd4bf" /><stop offset="1" stopColor="#0f766e" /></linearGradient>
      </defs>
      <rect width="800" height="420" fill="url(#sky)" />
      <circle cx="660" cy="80" r="38" fill="#fde68a" /><circle cx="660" cy="80" r="56" fill="#fde68a" opacity=".3" />
      <g className="clouds">
        <g transform="translate(120 70)" fill="#fff"><ellipse rx="44" ry="16" /><ellipse cx="-22" cy="-10" rx="22" ry="16" /><ellipse cx="16" cy="-14" rx="26" ry="20" /></g>
        <g transform="translate(470 50) scale(.75)" fill="#fff"><ellipse rx="44" ry="16" /><ellipse cx="-22" cy="-10" rx="22" ry="16" /><ellipse cx="16" cy="-14" rx="26" ry="20" /></g>
      </g>
      <path d="M0 290 Q 120 200 260 260 T 520 240 T 800 250 V420 H0Z" fill="url(#hillA)" opacity=".7" />
      <path d="M0 320 Q 180 260 380 300 T 800 290 V420 H0Z" fill="url(#hillB)" />
      {/* trees */}
      {[[70, 300], [150, 292], [640, 284], [720, 292]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><rect x="-4" y="0" width="8" height="22" fill="#7c4a1e" /><circle cy="-8" r="20" fill="#065f46" /><circle cx="8" cy="-16" r="12" fill="#047857" /></g>
      ))}
      {/* road */}
      <path d="M0 370 Q 400 330 800 370 V420 H0Z" fill="#475569" />
      <path className="road-dash" d="M0 388 Q 400 350 800 388" fill="none" stroke="#fde68a" strokeWidth="4" strokeDasharray="26 22" />
      {/* signpost */}
      <g transform="translate(600 300)">
        <rect x="-4" y="-50" width="8" height="78" fill="#92400e" />
        <path d="M-6 -50 H60 L74 -40 L60 -30 H-6Z" fill="#f59e0b" /><text x="26" y="-36" fontSize="11" fontWeight="800" fill="#451a03" textAnchor="middle">GOA 340</text>
        <path d="M6 -24 H-56 L-70 -14 L-56 -4 H6Z" fill="#fb7185" /><text x="-30" y="-10" fontSize="11" fontWeight="800" fill="#4c0519" textAnchor="middle">HOME</text>
      </g>

      {/* the kid */}
      <g className="kid" transform="translate(330 188)">
        <ellipse cx="40" cy="178" rx="46" ry="8" fill="#000" opacity=".18" />
        {/* legs */}
        <g className="leg back"><rect x="26" y="118" width="16" height="50" rx="8" fill="#1e3a8a" /><ellipse cx="38" cy="170" rx="15" ry="8" fill="#111827" /></g>
        <g className="leg front"><rect x="42" y="118" width="16" height="50" rx="8" fill="#1d4ed8" /><ellipse cx="56" cy="170" rx="15" ry="8" fill="#0f172a" /></g>
        {/* backpack */}
        <rect x="6" y="62" width="30" height="50" rx="10" fill="#f97316" /><rect x="10" y="88" width="22" height="14" rx="4" fill="#ea580c" />
        {/* body */}
        <rect x="18" y="58" width="50" height="68" rx="20" fill="#e11d48" />
        <path d="M30 60 Q43 74 56 60" stroke="#fff" strokeWidth="4" fill="none" />
        {/* head */}
        <circle cx="46" cy="34" r="28" fill="#fcd9b6" />
        <path d="M18 30 Q20 2 48 4 Q76 6 74 30 Q66 16 46 18 Q28 18 18 30Z" fill="#3f2a1d" />
        <path d="M16 26 Q46 -6 78 24 L80 30 Q46 12 14 32Z" fill="#facc15" /><rect x="58" y="22" width="30" height="7" rx="3.5" fill="#eab308" />
        <circle cx="56" cy="36" r="3.4" fill="#1f2937" className="eye" /><circle cx="40" cy="36" r="3.4" fill="#1f2937" className="eye" />
        <circle cx="64" cy="45" r="5" fill="#fda4af" opacity=".7" /><circle cx="32" cy="45" r="5" fill="#fda4af" opacity=".7" />
        <path d="M42 48 Q50 56 58 48" stroke="#9f1239" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* arms up holding the board */}
        <path d="M24 70 Q8 40 20 0" stroke="#fcd9b6" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M64 70 Q82 40 74 0" stroke="#fcd9b6" strokeWidth="11" fill="none" strokeLinecap="round" />
        {/* board */}
        <g className="board" transform="translate(-34 -128)">
          <rect x="0" y="0" width="164" height="124" rx="10" fill="#7c4a1e" />
          <rect x="7" y="7" width="150" height="110" rx="6" fill="#fffbeb" />
          <text x="82" y="30" textAnchor="middle" fontSize="17" fontWeight="900" fill="#0f766e" letterSpacing="1.5">TRIP PLAN</text>
          <path d="M24 92 C 46 52, 62 104, 84 72 S 122 56, 140 64" stroke="#0f766e" strokeWidth="3" fill="none" strokeDasharray="6 5" />
          <circle cx="24" cy="92" r="6" fill="#0f766e" /><circle cx="84" cy="72" r="5" fill="#f59e0b" /><circle cx="140" cy="64" r="6" fill="#e11d48" />
          <text x="18" y="110" fontSize="10">🚩</text><text x="78" y="62" fontSize="10">🚆</text><text x="134" y="54" fontSize="10">🏁</text>
          <text x="112" y="104" fontSize="9" fontWeight="700" fill="#64748b">₹ split 4 ways</text>
        </g>
      </g>
    </svg>
  );
}
