import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../theme';

type Props = { loading?: boolean; error?: string | null; empty?: string; onRetry?: () => void };

/** Loading / error / empty line shown in place of a feed body. */
export default function StateMessage({ loading, error, empty, onRetry }: Props) {
  if (loading) {
    return (
      <View style={styles.row}>
        <ActivityIndicator size="small" color={COLORS.findBright} />
        <Text style={styles.text}>loading…</Text>
      </View>
    );
  }
  if (error) {
    return (
      <View>
        <Text style={[styles.text, { color: '#E0708A' }]}>{error}</Text>
        {onRetry ? (
          <Pressable onPress={onRetry} hitSlop={8}>
            <Text style={styles.retry}>try again</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return empty ? <Text style={styles.text}>{empty}</Text> : null;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { color: '#777777', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 18 },
  retry: { marginTop: 6, color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 11 },
});
