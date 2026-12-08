import { Sheet } from './ui.jsx';

export default function InviteSheet({ trip, onClose, notify }) {
  const link = `${location.origin}/join/${trip.code}`;
  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); notify(`${what} copied`); } catch { notify('Could not copy. Select and copy it manually.', 'error'); }
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: trip.name, text: `Join "${trip.name}" on TripSplit`, url: link }); } catch {} }
    else copy(link, 'Link');
  };
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(link)}`;
  return (
    <Sheet title="Invite people" onClose={onClose}>
      <p className="muted">Anyone with this link or code can join. Their join time is recorded so they aren't charged for earlier expenses.</p>
      <div className="invite-code" onClick={() => copy(trip.code, 'Code')}>{trip.code}</div>
      <div className="row"><input readOnly value={link} onFocus={(e) => e.target.select()} /><button className="btn" onClick={() => copy(link, 'Link')}>Copy</button></div>
      <div className="row center" style={{ marginTop: 12 }}>
        <button className="btn primary" onClick={share}>Share link</button>
        <a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Join "${trip.name}" on TripSplit: ${link}`)}`}>WhatsApp</a>
      </div>
      <div className="center" style={{ marginTop: 16 }}>
        <img src={qr} width="180" height="180" alt="QR code for the invite link" className="qr" onError={(e) => (e.target.style.display = 'none')} />
      </div>
    </Sheet>
  );
}
