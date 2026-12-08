import React, { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Reel } from '../types';
import { COLORS, FONTS, LAYOUT } from '../theme';
import { setLiked, watchLiked } from '../services/reelService';

type Props = {
  reel: Reel;
  height: number;
  /** Only the reel on screen plays. */
  active: boolean;
  uid: string;
  onOpenEvent: (eventId: string) => void;
  onMore: (reel: Reel) => void;
};

/** One full-screen reel: video, a right-hand action rail, and host + caption bottom-left. */
export default function ReelItem({ reel, height, active, uid, onOpenEvent, onMore }: Props) {
  const player = useVideoPlayer(reel.videoUrl, (p) => {
    p.loop = true;
  });
  const [paused, setPaused] = useState(false);
  const [liked, setLikedState] = useState(false);

  useEffect(() => {
    if (active && !paused) player.play();
    else player.pause();
  }, [active, paused, player]);

  useEffect(() => (active ? watchLiked(reel.id, uid, setLikedState) : undefined), [active, reel.id, uid]);

  const toggleLike = () => {
    setLikedState(!liked); // optimistic; the listener corrects it
    setLiked(reel.id, uid, !liked).catch(() => setLikedState(liked));
  };

  const share = () =>
    Share.share({ message: `${reel.hostName} on nite: ${reel.caption || 'check out this reel'}` }).catch(() => undefined);

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPaused((p) => !p)}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
      </Pressable>

      {paused ? (
        <View style={styles.pauseWrap} pointerEvents="none">
          <Ionicons name="play" size={64} color="rgba(255,255,255,0.85)" />
        </View>
      ) : null}

      <View style={styles.scrim} pointerEvents="none" />

      <View style={styles.rail}>
        <Pressable style={styles.railBtn} onPress={toggleLike} hitSlop={8}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={30} color={liked ? '#FF4D6D' : '#FFFFFF'} />
          <Text style={styles.railText}>{Math.max(0, reel.likeCount + (liked && reel.likeCount === 0 ? 1 : 0))}</Text>
        </Pressable>
        <Pressable style={styles.railBtn} onPress={share} hitSlop={8}>
          <Feather name="send" size={26} color="#FFFFFF" />
          <Text style={styles.railText}>share</Text>
        </Pressable>
        <Pressable style={styles.railBtn} onPress={() => onMore(reel)} hitSlop={8}>
          <Feather name="more-horizontal" size={28} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={styles.info} pointerEvents="box-none">
        <View style={styles.hostRow}>
          <View style={styles.avatar}>
            <Text style={styles.initial}>{reel.hostName.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.host} numberOfLines={1}>{reel.hostName}</Text>
        </View>
        {reel.caption ? <Text style={styles.caption} numberOfLines={3}>{reel.caption}</Text> : null}
        {reel.eventId ? (
          <Pressable style={styles.eventChip} onPress={() => onOpenEvent(reel.eventId!)}>
            <Feather name="calendar" size={12} color={COLORS.findBright} />
            <Text style={styles.eventText} numberOfLines={1}>{reel.eventTitle ?? 'view event'}</Text>
            <Feather name="chevron-right" size={12} color={COLORS.findBright} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// Everything bottom-aligned clears the floating nav (31 + 44) and the plus (58).
const CLEAR = LAYOUT.navBottom + LAYOUT.plusSize + 20;

const styles = StyleSheet.create({
  pauseWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 320, backgroundColor: 'rgba(0,0,0,0.28)' },
  rail: { position: 'absolute', right: 14, bottom: CLEAR, alignItems: 'center', gap: 22 },
  railBtn: { alignItems: 'center', gap: 4 },
  railText: { color: '#FFFFFF', fontFamily: FONTS.medium, fontSize: 10.5 },
  info: { position: 'absolute', left: 16, right: 78, bottom: CLEAR, gap: 10 },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.findTile,
    borderWidth: 1,
    borderColor: COLORS.find,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 14 },
  host: { flexShrink: 1, color: '#FFFFFF', fontFamily: FONTS.semibold, fontSize: 13 },
  caption: { color: '#F2F2F2', fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  eventChip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(25,15,34,0.85)',
    borderWidth: 1,
    borderColor: COLORS.find,
  },
  eventText: { flexShrink: 1, color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 11 },
});
