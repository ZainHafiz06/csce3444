import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RouteCardData } from '../data/routes';
import { COLORS, FONTS } from '../theme';
import MiniRoute from './MiniRoute';

type Props = {
  route: RouteCardData;
  onPress?: () => void;
};

/**
 * A route preview card for SafeRoute — a stylised map with a start/end pin
 * and a stepped route line, badge, ETA/distance overlay, then the pickup
 * details and a thin purple progress bar toward arrival.
 */
export default function RouteCard({ route, onPress }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.preview}>
        <MiniRoute polyline={route.polyline} walking={route.mode === 'WALK'} />

        <View style={styles.badge}>
          <Text style={styles.badgeText}>{route.badge}</Text>
        </View>

        <View style={styles.etaOverlay}>
          <Text style={styles.etaText}>{route.eta}</Text>
          <Text style={styles.distanceText}>{route.distance}</Text>
        </View>
      </View>

      <View style={styles.titleRow}>
        <Text numberOfLines={1} style={styles.title}>{route.destination}</Text>
      </View>
      <Text style={styles.meta}>{route.mode === 'WALK' ? 'Walk' : route.mode === 'DRIVE' ? 'Drive' : 'Transit'} • Arrive {route.arrives}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%' },
  preview: {
    width: '100%',
    aspectRatio: 1.55,
    borderRadius: 13,
    backgroundColor: '#0F0F0F',
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    padding: 8,
    justifyContent: 'space-between',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(30,30,30,0.9)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: '#D9D9D9', fontFamily: FONTS.regular, fontSize: 8.5 },
  etaOverlay: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  etaText: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11 },
  distanceText: { color: '#9A9A9A', fontFamily: FONTS.regular, fontSize: 8.5 },
  titleRow: { marginTop: 7, flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  title: { flex: 1, color: COLORS.title, fontFamily: FONTS.medium, fontSize: 10.5, lineHeight: 14 },
  meta: { marginTop: 2, color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 9, lineHeight: 13 },
});
