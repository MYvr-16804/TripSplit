const KEY = 'tripsplit:sessions';

export function sessions() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function saveSession(tripId, data) {
  const s = sessions();
  s[tripId] = { ...s[tripId], ...data, savedAt: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(s));
}
export function forgetSession(tripId) {
  const s = sessions();
  delete s[tripId];
  localStorage.setItem(KEY, JSON.stringify(s));
}
export const tokenFor = (tripId) => sessions()[tripId]?.token;

export async function api(path, { method = 'GET', body, tripId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const tk = tripId && tokenFor(tripId);
  if (tk) headers['x-member-token'] = tk;
  let res;
  try {
    res = await fetch('/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Network error. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data;
}

export const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
