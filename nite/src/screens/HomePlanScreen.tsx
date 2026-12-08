import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import PlanEventCard from '../components/PlanEventCard';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { useWatch } from '../hooks/useCollection';
import { watchMyEvents, watchMyRsvps } from '../services/planService';
import { NiteEvent, Rsvp } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'HomePlan'>;

/** Plan home: what you're hosting next, invites waiting on you, and where you're headed. */
export default function HomePlanScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const { rows: mine, error } = useWatch<NiteEvent>((cb, onErr) => watchMyEvents(user!.uid, cb, onErr), [user?.uid]);
  const { rows: rsvps } = useWatch<Rsvp>((cb, onErr) => watchMyRsvps(user!.uid, cb, onErr), [user?.uid]);

  const next = useMemo(
    () => (mine ?? []).filter((e) => new Date(e.startsAt).getTime() >= now - 6 * 3600_000).reverse().slice(0, 3),
    [mine, now],
  );
  const invites = (rsvps ?? []).filter((r) => r.status === 'invited');
  const going = (rsvps ?? []).filter((r) => r.status === 'going').slice(0, 3);

  return (
    <FindShell title="plan smarter." mode="plan" {...nav}>
      <SectionHeader first>you’re hosting:</SectionHeader>
      {!mine || error || next.length === 0 ? (
        <View style={{ gap: 14 }}>
          <StateMessage loading={!mine && !error} error={error} empty="nothing planned yet." />
          {mine && next.length === 0 ? <PrimaryButton label="plan an event" onPress={() => navigation.navigate('CreateEvent')} /> : null}
        </View>
      ) : (
        <View style={styles.list}>
          {next.map((e) => (
            <PlanEventCard key={e.id} event={e} onPress={() => navigation.navigate('EventDetail', { eventId: e.id })} />
          ))}
        </View>
      )}

      {invites.length > 0 ? (
        <>
          <SectionHeader>{`invites waiting (${invites.length}):`}</SectionHeader>
          <View style={styles.list}>
            {invites.slice(0, 3).map((r) => (
              <PlanEventCard
                key={r.id}
                event={{ title: r.eventTitle, startsAt: r.startsAt, venue: '', visibility: 'invite' }}
                onPress={() => navigation.navigate('Invites')}
              />
            ))}
          </View>
        </>
      ) : null}

      {going.length > 0 ? (
        <>
          <SectionHeader>you’re going to:</SectionHeader>
          <View style={styles.list}>
            {going.map((r) => (
              <PlanEventCard
                key={r.id}
                event={{ title: r.eventTitle, startsAt: r.startsAt, venue: '' }}
                onPress={() => navigation.navigate('EventDetail', { eventId: r.eventId })}
              />
            ))}
          </View>
        </>
      ) : null}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
});
