import {
  Timestamp,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { toIso } from '../lib/time';
import { LatLng, NiteEvent } from '../types';

export function eventFromDoc(id: string, d: Record<string, any>): NiteEvent {
  return {
    id,
    title: d.title ?? '',
    host: d.host ?? '',
    venue: d.venue ?? '',
    address: d.address ?? '',
    location: { latitude: d.location?.latitude ?? 0, longitude: d.location?.longitude ?? 0 },
    category: d.category ?? 'event',
    startsAt: toIso(d.startsAt),
    endsAt: d.endsAt ? toIso(d.endsAt) : undefined,
    coverCents: d.coverCents ?? 0,
    imageUrl: d.imageUrl,
    waitMinutes: d.waitMinutes,
    fullnessPct: d.fullnessPct,
    reportCount: d.reportCount,
    waitUpdatedAt: d.waitUpdatedAt ? toIso(d.waitUpdatedAt) : undefined,
    hostId: d.hostId,
    description: d.description,
    visibility: d.visibility ?? 'public',
  };
}

/** Public events that have not yet ended (or started in the last 6 h), soonest first. Invite-only events never appear here. */
export function watchEvents(cb: (events: NiteEvent[]) => void, onError?: (e: Error) => void) {
  const since = Timestamp.fromMillis(Date.now() - 6 * 3600_000);
  return onSnapshot(
    query(collection(db, 'events'), where('visibility', '==', 'public'), where('startsAt', '>=', since), orderBy('startsAt')),
    (snap) => cb(snap.docs.map((d) => eventFromDoc(d.id, d.data()))),
    onError,
  );
}

export async function getEvent(id: string): Promise<NiteEvent | null> {
  const snap = await getDoc(doc(db, 'events', id));
  return snap.exists() ? eventFromDoc(snap.id, snap.data()) : null;
}

/**
 * One crowd report per user per event (doc id = uid). Rules reject a second
 * write inside 5 minutes; the onLineReport function re-aggregates the event.
 */
export async function reportLine(eventId: string, uid: string, waitMinutes: number, fullnessPct: number) {
  await setDoc(doc(db, 'events', eventId, 'lineReports', uid), {
    userId: uid,
    waitMinutes,
    fullnessPct,
    updatedAt: serverTimestamp(),
  });
}

export function sortByDistance<T extends { location: LatLng }>(items: T[], from: LatLng | null, dist: (a: LatLng, b: LatLng) => number): T[] {
  if (!from) return items;
  return [...items].sort((a, b) => dist(from, a.location) - dist(from, b.location));
}
