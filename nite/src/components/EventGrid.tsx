import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import EventCard from './EventCard';
import { toCard } from '../data/events';
import { LAYOUT } from '../theme';
import { NiteEvent } from '../types';

const GAP = 16;
const ROW_GAP = 28;

/**
 * Two tiles per row, side by side. Tile width is computed from the screen so the
 * columns never overlap or wrap differently between devices; rows are explicit.
 */
export default function EventGrid({ events, onOpen }: { events: NiteEvent[]; onOpen: (event: NiteEvent) => void }) {
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - 2 * LAYOUT.horizontal - GAP) / 2);

  const rows: NiteEvent[][] = [];
  for (let i = 0; i < events.length; i += 2) rows.push(events.slice(i, i + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((e) => (
            <EventCard key={e.id} event={toCard(e)} width={tile} onPress={() => onOpen(e)} />
          ))}
          {row.length === 1 ? <View style={{ width: tile }} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { rowGap: ROW_GAP },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
});
