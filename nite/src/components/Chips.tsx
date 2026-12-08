import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../theme';

export type ChipOption<T extends string | number> = { key: T; label: string };

type Props<T extends string | number> = {
  options: ChipOption<T>[];
  value: T | null;
  onChange: (key: T) => void;
};

/** Wrapping single-select chips in the Plan (green) accent. */
export default function Chips<T extends string | number>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={String(o.key)} onPress={() => onChange(o.key)} style={[styles.chip, on && styles.on]}>
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 11, backgroundColor: COLORS.tile, borderWidth: 1, borderColor: 'transparent' },
  on: { backgroundColor: COLORS.planTile, borderColor: COLORS.plan },
  text: { color: '#CFCFCF', fontFamily: FONTS.regular, fontSize: 10.5 },
  textOn: { color: COLORS.plan },
});
