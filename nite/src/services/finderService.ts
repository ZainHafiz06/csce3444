import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { toIso } from '../lib/time';
import { FinderItem, FinderReportType } from '../types';

export function watchItems(cb: (items: FinderItem[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(collection(db, 'finderItems'), orderBy('createdAt', 'desc'), limit(60)),
    (snap) =>
      cb(
        snap.docs.filter((d) => !d.data().hidden).map((d) => {
          const v = d.data();
          return {
            id: d.id,
            reporterId: v.reporterId,
            reportType: v.reportType,
            title: v.title,
            description: v.description,
            category: v.category ?? undefined,
            approximateLocation: v.approximateLocation ?? undefined,
            createdAt: toIso(v.createdAt),
            status: v.status,
          } as FinderItem;
        }),
      ),
    onError,
  );
}

export type NewFinderReport = {
  reportType: FinderReportType;
  title: string;
  description: string;
  category?: string;
  approximateLocation?: string;
};

export async function createItem(uid: string, report: NewFinderReport) {
  await addDoc(collection(db, 'finderItems'), {
    reporterId: uid,
    reportType: report.reportType,
    title: report.title.trim().slice(0, 80),
    description: report.description.trim().slice(0, 500),
    category: report.category?.trim() || null,
    approximateLocation: report.approximateLocation?.trim().slice(0, 80) || null,
    status: 'open',
    createdAt: serverTimestamp(),
  });
}

export async function resolveItem(id: string) {
  await updateDoc(doc(db, 'finderItems', id), { status: 'resolved' });
}

export type FinderClaim = {
  id: string;
  itemId: string;
  itemTitle: string;
  reporterId: string;
  claimantId: string;
  claimantName: string;
  message: string;
  createdAt: string;
};

/** "This is mine" / "I found it" — the reporter sees these in Messages. */
export async function sendClaim(args: {
  item: FinderItem;
  claimant: { uid: string; name: string };
  message: string;
}) {
  await addDoc(collection(db, 'finderClaims'), {
    itemId: args.item.id,
    itemTitle: args.item.title,
    reporterId: args.item.reporterId,
    claimantId: args.claimant.uid,
    claimantName: args.claimant.name,
    message: args.message.trim().slice(0, 400),
    createdAt: serverTimestamp(),
  });
}

export function watchClaims(uid: string, cb: (claims: FinderClaim[]) => void) {
  return onSnapshot(
    query(collection(db, 'finderClaims'), where('reporterId', '==', uid), orderBy('createdAt', 'desc'), limit(50)),
    (snap) =>
      cb(
        snap.docs.map((d) => {
          const v = d.data();
          return { id: d.id, ...v, createdAt: toIso(v.createdAt) } as FinderClaim;
        }),
      ),
  );
}
