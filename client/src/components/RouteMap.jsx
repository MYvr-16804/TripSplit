import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MODE_META } from '../util.js';

// Map of the route using OpenStreetMap tiles. Stops without coordinates are geocoded
// with OSM Nominatim (no API key). Failures are non-fatal: the route list keeps working.
const cache = new Map();
async function geocode(name) {
  if (cache.has(name)) return cache.get(name);
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('geocode failed');
  const j = await r.json();
  const v = j[0] ? { lat: +j[0].lat, lng: +j[0].lon } : null;
  cache.set(name, v);
  return v;
}

const DASH = { flight: '2 8', walk: '1 6', train: '10 6', bus: '6 4' };

export default function RouteMap({ trip, op }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const [status, setStatus] = useState('');
  const pending = useRef(new Set());

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false, attributionControl: true }).setView([22.5, 79], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  // geocode missing stops (one at a time, politely) and save coordinates for everyone
  useEffect(() => {
    const missing = trip.stops.filter((s) => s.lat == null && !pending.current.has(s.id));
    if (!missing.length) return;
    let cancelled = false;
    (async () => {
      setStatus('Finding places on the map…');
      for (const s of missing) {
        pending.current.add(s.id);
        try {
          const g = await geocode(s.name);
          if (cancelled) return;
          if (g) await op({ op: 'updateStop', id: s.id, fields: { lat: g.lat, lng: g.lng } });
        } catch {
          setStatus('Map lookup is unavailable right now. The route still works.');
          return;
        }
      }
      setStatus('');
    })();
    return () => { cancelled = true; };
  }, [trip.stops.map((s) => s.id + s.lat).join()]);

  useEffect(() => {
    if (!map.current) return;
    layer.current.clearLayers();
    const pts = trip.stops.filter((s) => s.lat != null);
    trip.stops.forEach((s, i) => {
      if (s.lat == null) return;
      const label = i === 0 ? 'A' : i === trip.stops.length - 1 ? 'B' : String(i);
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: '', html: `<div class="pin ${i === 0 ? 'start' : i === trip.stops.length - 1 ? 'end' : ''}">${label}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
      }).bindTooltip(s.name).addTo(layer.current);
      const next = trip.stops[i + 1];
      if (next && next.lat != null) {
        const mode = trip.legs[`${s.id}>${next.id}`] || 'car';
        L.polyline([[s.lat, s.lng], [next.lat, next.lng]], { color: '#0f766e', weight: 4, opacity: 0.8, dashArray: DASH[mode] })
          .bindTooltip(`${MODE_META[mode].icon} ${s.name} → ${next.name}`).addTo(layer.current);
      }
    });
    if (pts.length) map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])).pad(0.25), { maxZoom: 10 });
  }, [trip.stops, trip.legs]);

  return (
    <section className="card map-card">
      <div ref={el} className="map" />
      {status && <div className="map-status">{status}</div>}
    </section>
  );
}
