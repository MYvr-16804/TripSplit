export const CATEGORY_META = {
  stay: { label: 'Stay', icon: '🏨', color: '#6366f1' },
  food: { label: 'Food', icon: '🍛', color: '#f59e0b' },
  transport: { label: 'Transport', icon: '🚆', color: '#0ea5e9' },
  activities: { label: 'Activities', icon: '🎟️', color: '#ec4899' },
  shopping: { label: 'Shopping', icon: '🛍️', color: '#10b981' },
  other: { label: 'Other', icon: '📦', color: '#64748b' },
};

export const MODE_META = {
  car: { label: 'Car / cab', icon: '🚕', gmaps: 'driving' },
  bus: { label: 'Bus', icon: '🚌', gmaps: 'transit' },
  train: { label: 'Train', icon: '🚆', gmaps: 'transit' },
  flight: { label: 'Flight', icon: '✈️', gmaps: null },
  bike: { label: 'Bike / two-wheeler', icon: '🛵', gmaps: 'two-wheeler' },
  walk: { label: 'Walking', icon: '🚶', gmaps: 'walking' },
};

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'THB', 'JPY', 'AUD', 'CAD'];

export function money(minor, currency = 'INR', opts = {}) {
  const v = (minor || 0) / 100;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
      style: 'currency', currency, maximumFractionDigits: opts.round ? 0 : 2, minimumFractionDigits: opts.round ? 0 : (Number.isInteger(v) ? 0 : 2),
    }).format(v);
  } catch {
    return `${currency} ${v.toFixed(2)}`;
  }
}

/** Parse a user-typed amount ("1,200.50") to integer minor units. */
export function toMinor(str) {
  const n = Number(String(str).replace(/,/g, '').trim());
  if (!isFinite(n)) return NaN;
  return Math.round(n * 100);
}

export function fmtWall(w, withTime = true) {
  if (!w) return '';
  const d = new Date(w.length === 10 ? w + 'T00:00' : w);
  if (isNaN(d)) return w;
  return d.toLocaleString(undefined, withTime ? { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' });
}

export function dayNumber(trip, wall) {
  const a = new Date(trip.startDate + 'T00:00:00Z');
  const b = new Date(wall.slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000) + 1;
}

export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const initials = (n) => n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
const AV = ['#0f766e', '#7c3aed', '#db2777', '#ea580c', '#2563eb', '#16a34a', '#ca8a04', '#0891b2'];
export const avatarColor = (id) => AV[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
