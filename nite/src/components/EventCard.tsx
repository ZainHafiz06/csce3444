import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { EventCardData } from '../data/events';
import { COLORS, FONTS } from '../theme';

type Props = {
  event: EventCardData;
  /** Exact tile width in points; the grid computes it so two tiles always fit side by side. */
  width: number;
  onPress?: () => void;
};

/** One tile in the Find feed: photo with a cover-charge chip, then title, host and live line. */
export default function EventCard({ event, width, onPress }: Props) {
  return (
    <Pressable style={{ width }} onPress={onPress}>
      <View style={[styles.imageWrap, { height: Math.round(width * 0.8) }]}>
        <Image source={event.image} style={styles.image} resizeMode="cover" />
        <View style={styles.chip}>
          <Text style={styles.chipText}>{event.price}</Text>
        </View>
      </View>

      <Text numberOfLines={2} style={styles.title}>{event.title}</Text>
      <Text numberOfLines={1} style={styles.host}>{event.host}</Text>

      <View style={styles.lineRow}>
        <View style={[styles.dot, event.fullness === undefined && { backgroundColor: COLORS.track }]} />
        <Text numberOfLines={1} style={styles.line}>{event.line}</Text>
      </View>

      {/* Capacity is deliberately optional — it must not appear on every listing. */}
      {event.fullness !== undefined ? (
        <View style={styles.fullnessRow}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${event.fullness}%` }]} />
          </View>
          <Text style={styles.fullness}>{event.fullness}%</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  imageWrap: { width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.tile },
  image: { width: '100%', height: '100%' },
  chip: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(12,12,12,0.78)',
  },
  chipText: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 9.5 },
  // Two lines reserved so every tile in a row has the same height.
  title: { marginTop: 10, minHeight: 32, color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11.5, lineHeight: 16 },
  host: { marginTop: 3, color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9.5, lineHeight: 14 },
  lineRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.findBright },
  line: { flex: 1, color: '#BDBDBD', fontFamily: FONTS.regular, fontSize: 9.5 },
  fullnessRow: { marginTop: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: COLORS.track, overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2, backgroundColor: COLORS.find },
  fullness: { color: '#8E8E8E', fontFamily: FONTS.regular, fontSize: 8.5 },
});
