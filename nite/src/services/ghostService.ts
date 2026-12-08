import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { toIso } from '../lib/time';
import { GhostPost } from '../types';

const TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Posts are anonymous to other users (authorId is stored only so authors can
 * delete theirs and moderators can act on reports). Firestore TTL deletes them
 * after expiresAt; rules and this query already hide them once expired.
 */
export function watchPosts(cb: (posts: GhostPost[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    query(
      collection(db, 'ghostPosts'),
      where('expiresAt', '>', Timestamp.now()),
      orderBy('expiresAt', 'desc'),
      limit(60),
    ),
    (snap) =>
      cb(
        snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              authorId: v.authorId,
              authorLabel: v.authorLabel ?? 'ghost',
              text: v.text,
              approximateLocation: v.approximateLocation ?? undefined,
              createdAt: toIso(v.createdAt),
              expiresAt: toIso(v.expiresAt),
            } as GhostPost;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ),
    onError,
  );
}

/** Stable, anonymous per-user tag so a thread is readable without revealing identity. */
export function ghostLabel(uid: string): string {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 33 + uid.charCodeAt(i)) >>> 0;
  return `ghost-${(h % 9000) + 1000}`;
}

export async function createPost(uid: string, text: string, approximateLocation?: string) {
  await addDoc(collection(db, 'ghostPosts'), {
    authorId: uid,
    authorLabel: ghostLabel(uid),
    text: text.trim().slice(0, 280),
    approximateLocation: approximateLocation?.trim().slice(0, 60) || null,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + TTL_MS - 60_000),
  });
}

export async function deletePost(id: string) {
  await deleteDoc(doc(db, 'ghostPosts', id));
}

/** Report content for moderator review (client may only create). */
export async function reportContent(args: { uid: string; kind: 'ghost' | 'finder' | 'crash' | 'reel'; targetId: string; reason: string }) {
  await addDoc(collection(db, 'reports'), {
    reporterId: args.uid,
    kind: args.kind,
    targetId: args.targetId,
    reason: args.reason,
    createdAt: serverTimestamp(),
  });
}
