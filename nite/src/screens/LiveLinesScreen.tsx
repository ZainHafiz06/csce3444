import React, { useMemo } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FEATURE_HEADERS, RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import EventGrid from '../components/EventGrid';
import StateMessage from '../components/StateMessage';
import { useEvents } from '../hooks/useEvents';
import { useLocation } from '../hooks/useLocation';
import { haversineMeters } from '../lib/geo';
import { splitFeed } from '../data/events';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveLines'>;

/**
 * Crowd-sourced live wait times. Anyone at a venue can report the line; the
 * server aggregates the last 90 minutes of reports into each event.
 */
export default function LiveLinesScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { events, error } = useEvents();
  const { coords } = useLocation();

  const feed = useMemo(() => {
    if (!events) return null;
    const sorted = coords
      ? [...events].sort((a, b) => haversineMeters(coords, a.location) - haversineMeters(coords, b.location))
      : events;
    return splitFeed(sorted);
  }, [events, coords]);
  const open = (e: { id: string }) => navigation.navigate('EventDetail', { eventId: e.id });

  return (
    <FindShell title={FEATURE_HEADERS.LiveLines} mode="find" activeFeature="LiveLines" {...nav}>
      <SectionHeader first>nearby now:</SectionHeader>
      {!feed || error || feed.nearby.length === 0 ? (
        <StateMessage loading={!events && !error} error={error} empty="no live lines near you yet." />
      ) : (
        <EventGrid events={feed.nearby} onOpen={open} />
      )}

      {feed && feed.popular.length ? (
        <>
          <SectionHeader>popular tonight:</SectionHeader>
          <EventGrid events={feed.popular} onOpen={open} />
        </>
      ) : null}
    </FindShell>
  );
}
