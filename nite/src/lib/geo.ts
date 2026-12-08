import { LatLng, RoutePlan, RouteStep } from '../types';

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function bearingDegrees(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.longitude - a.longitude)) * Math.cos(rad(b.latitude));
  const x =
    Math.cos(rad(a.latitude)) * Math.sin(rad(b.latitude)) -
    Math.sin(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.cos(rad(b.longitude - a.longitude));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Google encoded polyline (precision 5) -> coordinates. */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const axis of ['lat', 'lng'] as const) {
      let shift = 0;
      let result = 0;
      let byte: number;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

/** Distance in metres from `p` to the nearest point on the polyline. */
export function distanceToPath(p: LatLng, path: LatLng[]): number {
  if (path.length === 0) return Infinity;
  if (path.length === 1) return haversineMeters(p, path[0]);
  // Equirectangular projection around p is accurate enough at street scale.
  const k = Math.cos(rad(p.latitude));
  const toXY = (q: LatLng) => ({ x: rad(q.longitude - p.longitude) * k * R, y: rad(q.latitude - p.latitude) * R });
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const a = toXY(path[i]);
    const b = toXY(path[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len2));
    const d = Math.hypot(a.x + t * dx, a.y + t * dy);
    if (d < best) best = d;
  }
  return best;
}

/** Index of the step the traveller is currently on (first step whose end is still ahead). */
export function currentStepIndex(p: LatLng, steps: RouteStep[], previous = 0): number {
  for (let i = previous; i < steps.length; i++) {
    if (haversineMeters(p, steps[i].endLocation) > 25) return i;
  }
  return Math.max(0, steps.length - 1);
}

export function remainingMeters(p: LatLng, route: RoutePlan, stepIndex: number): number {
  const step = route.steps[stepIndex];
  if (!step) return 0;
  let total = haversineMeters(p, step.endLocation);
  for (let i = stepIndex + 1; i < route.steps.length; i++) total += route.steps[i].distanceMeters;
  return total;
}

export function formatDistance(meters: number): string {
  const miles = meters / 1609.344;
  if (miles < 0.1) return `${Math.round(meters * 3.28084 / 10) * 10} ft`;
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

export function formatDuration(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export function arrivalClock(secondsFromNow: number, now = Date.now()): string {
  return new Date(now + secondsFromNow * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** Rounds to ~550 m (two decimals) so public listings never reveal exact spots. */
export function fuzz(p: LatLng): LatLng {
  return { latitude: Math.round(p.latitude * 100) / 100, longitude: Math.round(p.longitude * 100) / 100 };
}

export function regionFor(points: LatLng[], padding = 1.6) {
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.005, (maxLat - minLat) * padding),
    longitudeDelta: Math.max(0.005, (maxLng - minLng) * padding),
  };
}
