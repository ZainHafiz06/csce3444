import { NiteEvent } from '../types';

/** Bundled fallback art for events that have no uploaded image. */
const FALLBACKS = [
  require('../../assets/event-tavern.jpg'),
  require('../../assets/event-rooftop.jpg'),
  require('../../assets/event-openmic.jpg'),
  require('../../assets/event-munchies.jpg'),
];

export type EventCardData = {
  id: string;
  title: string;
  host: string;
  line: string;
  price: string;
  fullness?: number;
  image: any;
};

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function formatCover(cents: number): string {
  if (!cents) return 'Free';
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

export function toCard(event: NiteEvent): EventCardData {
  const fresh = event.waitUpdatedAt && Date.now() - new Date(event.waitUpdatedAt).getTime() < 90 * 60_000;
  return {
    id: event.id,
    title: event.title,
    host: event.host,
    line: fresh && event.waitMinutes != null ? (event.waitMinutes === 0 ? 'no line' : `~${event.waitMinutes} min`) : 'no reports yet',
    price: formatCover(event.coverCents),
    fullness: fresh ? event.fullnessPct : undefined,
    image: event.imageUrl ? { uri: event.imageUrl } : FALLBACKS[hash(event.id) % FALLBACKS.length],
  };
}

/** Split into the two feed sections: soonest vs. busiest right now. */
export function splitFeed(events: NiteEvent[]): { nearby: NiteEvent[]; popular: NiteEvent[] } {
  const popular = [...events]
    .filter((e) => (e.reportCount ?? 0) > 0)
    .sort((a, b) => (b.reportCount ?? 0) - (a.reportCount ?? 0))
    .slice(0, 4);
  const popularIds = new Set(popular.map((e) => e.id));
  const nearby = events.filter((e) => !popularIds.has(e.id)).slice(0, 6);
  return { nearby: nearby.length ? nearby : events.slice(0, 6), popular };
}
