import { onDocumentDeleted, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { getStorage } from 'firebase-admin/storage';
import { db, FieldValue } from './lib';

/** Keeps reels/{id}.likeCount in step with the likes subcollection. */
export const onReelLike = onDocumentWritten('reels/{reelId}/likes/{uid}', async (event) => {
  const before = event.data?.before.exists ?? false;
  const after = event.data?.after.exists ?? false;
  if (before === after) return;
  await db
    .doc(`reels/${event.params.reelId}`)
    .update({ likeCount: FieldValue.increment(after ? 1 : -1) })
    .catch(() => undefined); // the reel was deleted in the meantime
});

/** Removes the video and thumbnail files, and the likes, when a reel is deleted. */
export const onReelDeleted = onDocumentDeleted('reels/{reelId}', async (event) => {
  const hostId = event.data?.data().hostId as string | undefined;
  if (hostId) {
    await getStorage()
      .bucket()
      .deleteFiles({ prefix: `reels/${hostId}/${event.params.reelId}` })
      .catch(() => undefined);
  }
  await db.recursiveDelete(db.collection(`reels/${event.params.reelId}/likes`));
});
