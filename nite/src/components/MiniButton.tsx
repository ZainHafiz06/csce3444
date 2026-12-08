import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, FONTS } from '../theme';

type Props = { label: string; onPress: () => void; on?: boolean; danger?: boolean; disabled?: boolean };

/** Small pill button for card actions. `on` = selected (green), `danger` = destructive. */
export default function MiniButton({ label, onPress, on, danger, disabled }: Props) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.btn, on && styles.on, disabled && { opacity: 0.5 }]}>
      <Text style={[styles.text, on && { color: COLORS.plan }, danger && { color: '#E0708A' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { height: 28, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#2A2A2A', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  on: { backgroundColor: COLORS.planTile, borderColor: COLORS.plan },
  text: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 9.5 },
});
