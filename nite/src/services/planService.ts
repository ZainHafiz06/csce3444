import {
  GeoPoint,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { call } from '../lib/api';
import { toIso } from '../lib/time';
import { eventFromDoc } from './eventService';
import { LatLng, NiteEvent, PlaceDetails, Rsvp, RsvpStatus, SavedVenue } from '../types';

/* ───────────── Events (the host side) ───────────── */

export type EventDraft = {
  title: string;
  description: string;
  venue: string;
  address: string;
  location: LatLng;
  category: string;
  startsAt: Date;
  coverCents: number;
  visibility: 'public' | 'invite';
};

const fields = (d: EventDraft) => ({
  title: d.title.trim(),
  description: d.description.trim() || null,
  venue: d.venue.trim(),
  address: d.address.trim(),
  location: new GeoPoint(d.location.latitude, d.location.longitude),
  category: d.category,
  startsAt: Timestamp.fromDate(d.startsAt),
  coverCents: d.coverCents,
  visibility: d.visibility,
});

export async function createEvent(uid: string, hostName: string, draft: EventDraft): Promise<string> {
  const ref = await addDoc(collection(db, 'events'), {
    ...fields(draft),
    host: hostName,
    hostId: uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateEvent(id: string, draft: EventDraft) {
  await updateDoc(doc(db, 'events', id), fields(draft));
}

export async function deleteEvent(id: string) {
  await deleteDoc(doc(db, 'events', id));
}

/** Everything this user is hosting, newest date first (past ones are split out by the screen). */
export function watchMyEvents(uid: string, cb: (events: NiteEvent[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(collection(db, 'events'), where('hostId', '==', uid), orderBy('startsAt', 'desc'), limit(50)),
    (snap) => cb(snap.docs.map((d) => eventFromDoc(d.id, d.data()))),
    onError,
  );
}

/* ───────────── RSVPs and invites ───────────── */

function rsvpFromDoc(id: string, d: Record<string, any>): Rsvp {
  return {
    id,
    eventId: d.eventId,
    hostId: d.hostId,
    userId: d.userId,
    userName: d.userName ?? '',
    eventTitle: d.eventTitle ?? '',
    startsAt: toIso(d.startsAt),
    status: d.status,
  };
}

/** Invites and RSVPs addressed to this user, for events that haven't long since ended. */
export function watchMyRsvps(uid: string, cb: (r: Rsvp[]) => void, onError?: (e: Error) => void) {
  const since = Timestamp.fromMillis(Date.now() - 6 * 3600_000);
  return onSnapshot(
    query(collection(db, 'rsvps'), where('userId', '==', uid), where('startsAt', '>=', since), orderBy('startsAt')),
    (snap) => cb(snap.docs.map((d) => rsvpFromDoc(d.id, d.data()))),
    onError,
  );
}

/** Everyone who has replied to, or been invited to, one of this host's events. */
export function watchGuests(hostId: string, eventId: string, cb: (r: Rsvp[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(collection(db, 'rsvps'), where('hostId', '==', hostId), where('eventId', '==', eventId)),
    (snap) => cb(snap.docs.map((d) => rsvpFromDoc(d.id, d.data()))),
    onError,
  );
}

export async function getMyRsvp(eventId: string, uid: string): Promise<RsvpStatus | null> {
  const snap = await getDoc(doc(db, 'rsvps', `${eventId}_${uid}`));
  return snap.exists() ? (snap.data().status as RsvpStatus) : null;
}

/** Reply to an invite, or RSVP to a public event for the first time. */
export async function respond(event: Pick<NiteEvent, 'id' | 'hostId' | 'title' | 'startsAt'>, uid: string, name: string, status: Exclude<RsvpStatus, 'invited'>) {
  const ref = doc(db, 'rsvps', `${event.id}_${uid}`);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, { status, userName: name });
    return;
  }
  if (status === 'declined' || !event.hostId) return; // nothing to decline, or a staff-listed event
  await setDoc(ref, {
    eventId: event.id,
    hostId: event.hostId,
    userId: uid,
    userName: name,
    eventTitle: event.title,
    startsAt: Timestamp.fromDate(new Date(event.startsAt)),
    status,
    createdAt: serverTimestamp(),
  });
}

export async function inviteByEmail(eventId: string, email: string) {
  await call('inviteGuest', { eventId, email });
}

/* ───────────── Saved venues ───────────── */

const venuesCol = (uid: string) => collection(db, 'users', uid, 'venues');

export function watchVenues(uid: string, cb: (v: SavedVenue[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(venuesCol(uid), orderBy('createdAt', 'desc'), limit(100)),
    (snap) =>
      cb(
        snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            name: v.name,
            address: v.address,
            location: { latitude: v.location.latitude, longitude: v.location.longitude },
          };
        }),
      ),
    onError,
  );
}

export async function saveVenue(uid: string, place: PlaceDetails) {
  await setDoc(doc(venuesCol(uid), place.placeId), {
    name: place.name,
    address: place.address,
    location: new GeoPoint(place.location.latitude, place.location.longitude),
    createdAt: serverTimestamp(),
  });
}

export async function removeVenue(uid: string, id: string) {
  await deleteDoc(doc(venuesCol(uid), id));
}
