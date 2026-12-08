import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../theme';
import { formatClock, formatDay } from '../lib/time';
import { NiteEvent } from '../types';

type Props = {
  event: Pick<NiteEvent, 'title' | 'startsAt' | 'venue' | 'visibility'>;
  onPress?: () => void;
  /** Extra line under the venue (e.g. "3 going"). */
  note?: string;
  children?: React.ReactNode;
};

/** A hosted/invited event row used across the Plan screens. */
export default function PlanEventCard({ event, onPress, note, children }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress} disabled={!onPress}>
      <View style={styles.top}>
        <Text style={styles.title} numberOfLines={1}>{event.title}</Text>
        {event.visibility === 'invite' ? <Text style={styles.badge}>invite only</Text> : null}
      </View>
      <Text style={styles.meta}>
        {formatDay(event.startsAt)} • {formatClock(event.startsAt)}
        {event.venue ? ` • ${event.venue}` : ''}
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.tile, borderRadius: 13, padding: 13 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, color: COLORS.title, fontFamily: FONTS.medium, fontSize: 12 },
  badge: { color: COLORS.plan, fontFamily: FONTS.regular, fontSize: 8.5 },
  meta: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9.5, marginTop: 3 },
  note: { color: '#BDBDBD', fontFamily: FONTS.regular, fontSize: 9.5, marginTop: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 11 },
});
