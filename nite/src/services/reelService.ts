import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { db, storage } from '../lib/firebase';
import { toIso } from '../lib/time';
import { Reel } from '../types';
import { reportContent } from './ghostService';

export const MAX_REEL_SECONDS = 60;
export const MAX_REEL_BYTES = 50 * 1024 * 1024;

function reelFromDoc(id: string, d: Record<string, any>): Reel {
  return {
    id,
    hostId: d.hostId,
    hostName: d.hostName ?? 'someone',
    caption: d.caption ?? '',
    videoUrl: d.videoUrl,
    thumbUrl: d.thumbUrl,
    likeCount: d.likeCount ?? 0,
    eventId: d.eventId,
    eventTitle: d.eventTitle,
    createdAt: toIso(d.createdAt),
  };
}

/** Newest reels first. Live, so like counts update while someone is watching. */
export function watchReels(cb: (reels: Reel[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(db, 'reels'), where('hidden', '==', false), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.filter((d) => d.data().createdAt).map((d) => reelFromDoc(d.id, d.data()))),
    onError,
  );
}

export function watchLiked(reelId: string, uid: string, cb: (liked: boolean) => void) {
  return onSnapshot(doc(db, 'reels', reelId, 'likes', uid), (s) => cb(s.exists()), () => cb(false));
}

export async function setLiked(reelId: string, uid: string, liked: boolean) {
  const likeRef = doc(db, 'reels', reelId, 'likes', uid);
  if (liked) await setDoc(likeRef, { createdAt: serverTimestamp() });
  else await deleteDoc(likeRef);
}

export async function deleteReel(id: string) {
  await deleteDoc(doc(db, 'reels', id)); // the onReelDeleted function removes the files
}

export async function reportReel(uid: string, reelId: string) {
  await reportContent({ uid, kind: 'reel', targetId: reelId, reason: 'Reported from the reels feed' });
}

async function put(path: string, uri: string, contentType: string, onProgress?: (fraction: number) => void) {
  const blob = await (await fetch(uri)).blob();
  const task = uploadBytesResumable(ref(storage, path), blob, { contentType });
  await new Promise<void>((resolve, reject) => {
    task.on('state_changed', (s) => onProgress?.(s.bytesTransferred / s.totalBytes), reject, () => resolve());
  });
  return getDownloadURL(task.snapshot.ref);
}

export type ReelUpload = {
  uid: string;
  hostName: string;
  videoUri: string;
  mimeType?: string;
  caption: string;
  event?: { id: string; title: string };
  onProgress?: (fraction: number) => void;
};

/** Uploads the video and a poster frame, then publishes the reel. */
export async function uploadReel(args: ReelUpload): Promise<string> {
  const id = doc(collection(db, 'reels')).id;
  const mime = args.mimeType?.startsWith('video/') ? args.mimeType : 'video/mp4';
  const ext = mime === 'video/quicktime' ? 'mov' : 'mp4';
  const videoPath = `reels/${args.uid}/${id}.${ext}`;
  const thumbPath = `reels/${args.uid}/${id}_thumb.jpg`;

  try {
    const thumb = await VideoThumbnails.getThumbnailAsync(args.videoUri, { time: 500, quality: 0.7 });
    const thumbUrl = await put(thumbPath, thumb.uri, 'image/jpeg');
    const videoUrl = await put(videoPath, args.videoUri, mime, args.onProgress);

    await setDoc(doc(db, 'reels', id), {
      hostId: args.uid,
      hostName: args.hostName,
      caption: args.caption.trim(),
      videoUrl,
      thumbUrl,
      likeCount: 0,
      hidden: false,
      createdAt: serverTimestamp(),
      ...(args.event ? { eventId: args.event.id, eventTitle: args.event.title.slice(0, 120) } : {}),
    });
    return id;
  } catch (e) {
    // Don't leave orphaned files behind if publishing failed.
    await Promise.all([deleteObject(ref(storage, videoPath)), deleteObject(ref(storage, thumbPath))].map((p) => p.catch(() => undefined)));
    throw e;
  }
}
