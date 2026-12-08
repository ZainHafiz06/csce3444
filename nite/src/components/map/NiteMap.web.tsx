import React, { forwardRef } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, FONTS } from '../../theme';

/**
 * Web fallback for the native map. The interactive Google map only ships in the
 * iOS/Android app, so the browser demo shows a placeholder in the same slot.
 */
const NiteMap = forwardRef<View, { style?: StyleProp<ViewStyle>; children?: React.ReactNode; [key: string]: any }>(
  function NiteMap({ style }, ref) {
    return (
      <View ref={ref} style={[styles.box, style]}>
        <Feather name="map" size={30} color={COLORS.icon} />
        <Text style={styles.title}>live map</Text>
        <Text style={styles.sub}>The interactive map is available in the nite app.</Text>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  box: { backgroundColor: COLORS.field, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 30 },
  title: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 13 },
  sub: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10.5, textAlign: 'center' },
});

export default NiteMap;
