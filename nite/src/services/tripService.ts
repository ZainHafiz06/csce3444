import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ENV } from '../config/env';
import { toIso } from '../lib/time';
import { CheckIn, LatLng, PlaceDetails, RoutePlan, TrustedContact } from '../types';

/* ───────────── Live trip sharing ───────────── */

/** Creates a shareable live trip. The returned id is the unguessable token in the link. */
export async function startTrip(args: {
  uid: string;
  name: string;
  destination: PlaceDetails;
  route: RoutePlan;
  position: LatLng;
}): Promise<string> {
  const expiresAt = Timestamp.fromMillis(Date.now() + (args.route.durationSeconds + 2 * 3600) * 1000);
  const ref = await addDoc(collection(db, 'trips'), {
    ownerId: args.uid,
    ownerName: args.name,
    destinationName: args.destination.name,
    destination: args.destination.location,
    polyline: args.route.polyline,
    mode: args.route.mode,
    etaSeconds: args.route.durationSeconds,
    position: args.position,
    status: 'active',
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    expiresAt,
  });
  return ref.id;
}

export async function updateTripPosition(tripId: string, position: LatLng, etaSeconds: number) {
  await updateDoc(doc(db, 'trips', tripId), { position, etaSeconds, updatedAt: serverTimestamp() });
}

export async function endTrip(tripId: string, status: 'arrived' | 'ended') {
  await updateDoc(doc(db, 'trips', tripId), { status, updatedAt: serverTimestamp() });
}

export const tripLink = (tripId: string) => `${ENV.shareBase}/t/${tripId}`;

/* ───────────── Check-in timer ───────────── */

export async function startCheckIn(args: {
  uid: string;
  minutes: number;
  destinationLabel?: string;
  position?: LatLng | null;
}): Promise<CheckIn> {
  const endsAt = new Date(Date.now() + args.minutes * 60_000);
  const ref = await addDoc(collection(db, 'checkIns'), {
    userId: args.uid,
    endsAt: Timestamp.fromDate(endsAt),
    status: 'active',
    destinationLabel: args.destinationLabel ?? null,
    lastPosition: args.position ?? null,
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, userId: args.uid, endsAt: endsAt.toISOString(), status: 'active', destinationLabel: args.destinationLabel };
}

export async function resolveCheckIn(id: string, status: 'safe') {
  await updateDoc(doc(db, 'checkIns', id), { status, resolvedAt: serverTimestamp() });
}

/** Any active check-in left over from a previous session, so the timer survives restarts. */
export async function getActiveCheckIn(uid: string): Promise<CheckIn | null> {
  const snap = await getDocs(query(collection(db, 'checkIns'), where('userId', '==', uid), where('status', '==', 'active')));
  const mine = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown> & { id: string })
    .map((d) => ({ id: d.id, userId: d.userId as string, endsAt: toIso(d.endsAt), status: d.status as CheckIn['status'], destinationLabel: d.destinationLabel as string | undefined }))
    .filter((c) => new Date(c.endsAt).getTime() > Date.now() - 60_000)
    .sort((a, b) => b.endsAt.localeCompare(a.endsAt));
  return mine[0] ?? null;
}

/* ───────────── Trusted contacts ───────────── */

const contactsCol = (uid: string) => collection(db, 'users', uid, 'contacts');

export function watchContacts(uid: string, cb: (contacts: TrustedContact[]) => void) {
  return onSnapshot(query(contactsCol(uid), orderBy('name')), (snap) =>
    cb(snap.docs.map((d) => ({ id: d.id, name: d.data().name as string, phone: d.data().phone as string }))),
  );
}

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  const only = digits.replace(/\D/g, '');
  if (only.length === 10) return `+1${only}`;
  if (only.length === 11 && only.startsWith('1')) return `+${only}`;
  if (digits.startsWith('+') && only.length >= 8 && only.length <= 15) return `+${only}`;
  return null;
}

export async function addContact(uid: string, name: string, phone: string) {
  const e164 = normalizePhone(phone);
  if (!e164) throw new Error('Enter a valid phone number.');
  if (!name.trim()) throw new Error('Enter a name.');
  await addDoc(contactsCol(uid), { name: name.trim(), phone: e164, createdAt: serverTimestamp() });
}

export async function removeContact(uid: string, id: string) {
  await deleteDoc(doc(db, 'users', uid, 'contacts', id));
}

