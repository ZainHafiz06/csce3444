import {
  addDoc,
  collection,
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
import { toIso } from '../lib/time';
import { fuzz } from '../lib/geo';
import { CrashListing, CrashRequest, CrashRequestStatus, LatLng } from '../types';

function listingFrom(id: string, d: Record<string, any>): CrashListing {
  return {
    id,
    hostId: d.hostId,
    hostName: d.hostName ?? 'Host',
    title: d.title ?? '',
    description: d.description,
    price: d.price ?? 'Free',
    isFree: !!d.isFree,
    approximateArea: d.approximateArea ?? '',
    approxLocation: d.approxLocation,
    capacity: d.capacity ?? 1,
    spotsRemaining: d.spotsRemaining ?? 0,
    available: !!d.available && (d.spotsRemaining ?? 0) > 0,
    verifiedHost: !!d.verifiedHost,
    createdAt: d.createdAt ? toIso(d.createdAt) : undefined,
  };
}

function requestFrom(id: string, d: Record<string, any>): CrashRequest {
  return {
    id,
    listingId: d.listingId,
    listingTitle: d.listingTitle ?? '',
    hostId: d.hostId,
    hostName: d.hostName ?? '',
    guestId: d.guestId,
    guestName: d.guestName ?? '',
    status: d.status,
    message: d.message,
    createdAt: toIso(d.createdAt),
  };
}

/** Live public listings (approximate area only; exact address is private). */
export function watchListings(cb: (l: CrashListing[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(collection(db, 'crashListings'), where('available', '==', true), orderBy('createdAt', 'desc'), limit(40)),
    (snap) => cb(snap.docs.map((d) => listingFrom(d.id, d.data())).filter((l) => l.spotsRemaining > 0)),
    onError,
  );
}

export type NewListing = {
  title: string;
  description?: string;
  approximateArea: string;
  priceDollars: number;
  capacity: number;
  /** Where the host is now; stored rounded to ~550 m. */
  location: LatLng | null;
  /** Exact address — stored in a private sub-document, shown only to accepted guests. */
  exactAddress?: string;
};

export async function createListing(host: { uid: string; name: string }, input: NewListing): Promise<string> {
  const isFree = input.priceDollars <= 0;
  const ref = await addDoc(collection(db, 'crashListings'), {
    hostId: host.uid,
    hostName: host.name,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    approximateArea: input.approximateArea.trim(),
    approxLocation: input.location ? fuzz(input.location) : null,
    isFree,
    price: isFree ? 'Free' : `$${input.priceDollars}`,
    priceCents: Math.round(input.priceDollars * 100),
    capacity: input.capacity,
    spotsRemaining: input.capacity,
    available: true,
    verifiedHost: false,
    createdAt: serverTimestamp(),
  });
  if (input.exactAddress?.trim()) {
    await setDoc(doc(db, 'crashListings', ref.id, 'private', 'details'), {
      hostId: host.uid,
      address: input.exactAddress.trim(),
    });
  }
  return ref.id;
}

export async function setListingAvailable(id: string, available: boolean) {
  await updateDoc(doc(db, 'crashListings', id), { available });
}

const requestId = (listingId: string, guestId: string) => `${listingId}_${guestId}`;

export async function getMyRequest(listingId: string, guestId: string): Promise<CrashRequest | null> {
  const snap = await getDoc(doc(db, 'crashRequests', requestId(listingId, guestId)));
  return snap.exists() ? requestFrom(snap.id, snap.data()) : null;
}

export async function requestStay(listing: CrashListing, guest: { uid: string; name: string }, message?: string): Promise<CrashRequest> {
  const id = requestId(listing.id, guest.uid);
  const existing = await getMyRequest(listing.id, guest.uid);
  if (existing && existing.status !== 'cancelled') return existing;
  const data = {
    listingId: listing.id,
    listingTitle: listing.title,
    hostId: listing.hostId,
    hostName: listing.hostName,
    guestId: guest.uid,
    guestName: guest.name,
    status: 'pending' as CrashRequestStatus,
    message: message?.trim() || null,
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'crashRequests', id), data);
  return { ...data, id, message, createdAt: new Date().toISOString() } as CrashRequest;
}

export async function respondToRequest(id: string, status: 'accepted' | 'declined') {
  await updateDoc(doc(db, 'crashRequests', id), { status, respondedAt: serverTimestamp() });
}

export async function cancelRequest(id: string) {
  await updateDoc(doc(db, 'crashRequests', id), { status: 'cancelled' });
}

/** Requests I received as host, or sent as guest, newest first. */
export function watchRequests(uid: string, role: 'host' | 'guest', cb: (r: CrashRequest[]) => void) {
  const field = role === 'host' ? 'hostId' : 'guestId';
  return onSnapshot(
    query(collection(db, 'crashRequests'), where(field, '==', uid), orderBy('createdAt', 'desc'), limit(50)),
    (snap) => cb(snap.docs.map((d) => requestFrom(d.id, d.data()))),
  );
}

/** Exact address is readable only by the host and accepted guests (enforced by rules). */
export async function getExactAddress(listingId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'crashListings', listingId, 'private', 'details'));
    return snap.exists() ? (snap.data().address as string) : null;
  } catch {
    return null;
  }
}

