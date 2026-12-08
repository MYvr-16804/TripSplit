import { initials, avatarColor } from '../util.js';

export function Avatar({ m, size = 32 }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: avatarColor(m.id), opacity: m.leftAt ? 0.55 : 1 }} title={m.name}>
      {initials(m.name)}
    </span>
  );
}

export function Sheet({ title, onClose, children, footer }) {
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children }) {
  return <div className="empty"><div className="empty-icon">{icon}</div><b>{title}</b><p>{children}</p></div>;
}
