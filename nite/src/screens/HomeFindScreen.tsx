import React, { useMemo } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import EventGrid from '../components/EventGrid';
import StateMessage from '../components/StateMessage';
import { useEvents } from '../hooks/useEvents';
import { splitFeed } from '../data/events';

type Props = NativeStackScreenProps<RootStackParamList, 'HomeFind'>;

export default function HomeFindScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { events, error } = useEvents();
  const feed = useMemo(() => (events ? splitFeed(events) : null), [events]);
  const open = (e: { id: string }) => navigation.navigate('EventDetail', { eventId: e.id });

  return (
    <FindShell title="enjoy smarter." mode="find" {...nav}>
      <SectionHeader first>events in your area:</SectionHeader>
      {!feed || error || feed.nearby.length === 0 ? (
        <StateMessage loading={!events && !error} error={error} empty="no events nearby yet — check back soon." />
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
