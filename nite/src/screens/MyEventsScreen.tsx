import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import PlanEventCard from '../components/PlanEventCard';
import MiniButton from '../components/MiniButton';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { useWatch } from '../hooks/useCollection';
import { deleteEvent, watchMyEvents } from '../services/planService';
import { shareEvent } from '../lib/share';
import { friendlyError } from '../lib/api';
import { NiteEvent } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'MyEvents'>;

/** Plan → My Events: everything you're hosting, with edit / guests / invite / delete. */
export default function MyEventsScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const { rows, error: loadError } = useWatch<NiteEvent>((cb, onErr) => watchMyEvents(user!.uid, cb, onErr), [user?.uid]);

  const { upcoming, past } = useMemo(() => {
    const cutoff = now - 6 * 3600_000;
    const all = rows ?? [];
    return {
      upcoming: all.filter((e) => new Date(e.startsAt).getTime() >= cutoff).reverse(), // soonest first
      past: all.filter((e) => new Date(e.startsAt).getTime() < cutoff),
    };
  }, [rows, now]);

  const remove = (e: NiteEvent) =>
    Alert.alert('Delete event?', `"${e.title}" will be removed and guests who said yes are told it's cancelled.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteEvent(e.id).catch((err) => setError(friendlyError(err))),
      },
    ]);

  const open = (e: NiteEvent) => navigation.navigate('EventDetail', { eventId: e.id });

  return (
    <FindShell title="your plans." mode="plan" activeFeature="MyEvents" {...nav}>
      <SectionHeader first>upcoming:</SectionHeader>
      {!rows || loadError || upcoming.length === 0 ? (
        <View style={{ gap: 14 }}>
          <StateMessage loading={!rows && !loadError} error={loadError} empty="nothing planned yet." />
          {rows && upcoming.length === 0 ? <PrimaryButton label="create an event" onPress={() => navigation.navigate('CreateEvent')} /> : null}
        </View>
      ) : (
        <View style={styles.list}>
          {upcoming.map((e) => (
            <PlanEventCard key={e.id} event={e} onPress={() => open(e)}>
              <MiniButton label="edit" onPress={() => navigation.navigate('CreateEvent', { eventId: e.id })} />
              <MiniButton label="guests" onPress={() => navigation.navigate('Guests', { eventId: e.id })} />
              <MiniButton label="invite" onPress={() => navigation.navigate('Invites', { eventId: e.id })} />
              <MiniButton label="share" onPress={() => shareEvent(e).catch(() => undefined)} />
              <MiniButton label="delete" danger onPress={() => remove(e)} />
            </PlanEventCard>
          ))}
        </View>
      )}
      {error ? <StateMessage error={error} /> : null}

      {past.length > 0 ? (
        <>
          <SectionHeader>past:</SectionHeader>
          <View style={styles.list}>
            {past.map((e) => (
              <PlanEventCard key={e.id} event={e} onPress={() => open(e)}>
                <MiniButton label="delete" danger onPress={() => remove(e)} />
              </PlanEventCard>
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
