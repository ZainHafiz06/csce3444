import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { Feather } from '@expo/vector-icons';
import { COLORS, FONTS } from '../../theme';
import { LatLng } from '../../types';

/** Markers redraw their view once, then stop tracking for performance. */
function useStaticMarker() {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, []);
  return tracks;
}

/** The traveller: white core, purple halo that pulses. */
export function UserDot({ coordinate, heading }: { coordinate: LatLng; heading?: number | null }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} flat rotation={heading ?? 0} zIndex={10} tracksViewChanges>
      <View style={styles.userWrap}>
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) }],
            },
          ]}
        />
        <View style={styles.userRing}>
          <View style={styles.userCore} />
        </View>
      </View>
    </Marker>
  );
}

/** Branded pin: purple ring + glow, optional label chip. */
export function BrandPin({
  coordinate,
  kind = 'destination',
  label,
  onPress,
}: {
  coordinate: LatLng;
  kind?: 'start' | 'destination' | 'pickup' | 'event';
  label?: string;
  onPress?: () => void;
}) {
  const tracks = useStaticMarker();
  const icon = kind === 'pickup' ? 'navigation' : kind === 'event' ? 'music' : kind === 'start' ? 'circle' : 'map-pin';
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={tracks} onPress={onPress} zIndex={5}>
      <View style={styles.pinWrap}>
        {label ? (
          <View style={styles.chip}>
            <Text numberOfLines={1} style={styles.chipText}>{label}</Text>
          </View>
        ) : null}
        <View style={[styles.pin, kind === 'start' && styles.pinStart]}>
          <Feather name={icon} size={kind === 'start' ? 8 : 13} color={kind === 'start' ? COLORS.findBright : '#FFFFFF'} />
        </View>
        <View style={styles.stem} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  userWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.find },
  userRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.findBright,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  userCore: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.find },
  pinWrap: { alignItems: 'center', maxWidth: 160 },
  chip: {
    backgroundColor: 'rgba(30,30,30,0.95)',
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 9 },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.find,
    borderWidth: 2,
    borderColor: COLORS.findBright,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.findBright,
    shadowOpacity: 0.8,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  pinStart: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#1A0F22' },
  stem: { width: 2, height: 6, backgroundColor: COLORS.findBright, opacity: 0.8 },
});
