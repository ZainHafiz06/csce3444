import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import Chips from '../components/Chips';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { useWatch } from '../hooks/useCollection';
import { watchGuests, watchMyEvents } from '../services/planService';
import { formatDay } from '../lib/time';
import { NiteEvent, Rsvp, RsvpStatus } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Guests'>;

const GROUPS: { status: RsvpStatus; title: string }[] = [
  { status: 'going', title: 'going' },
  { status: 'maybe', title: 'maybe' },
  { status: 'invited', title: 'invited, no reply' },
  { status: 'declined', title: 'can’t make it' },
];

/** Plan → Guests: who's coming to one of your events. */
export default function GuestsScreen({ navigation, route }: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const [picked, setPicked] = useState<string | null>(route.params?.eventId ?? null);
  const { rows: events, error } = useWatch<NiteEvent>((cb, onErr) => watchMyEvents(user!.uid, cb, onErr), [user?.uid]);

  const upcoming = useMemo(
    () => (events ?? []).filter((e) => new Date(e.startsAt).getTime() >= now - 6 * 3600_000).reverse(),
    [events, now],
  );
  const eventId = picked ?? upcoming[0]?.id ?? null;
  const selected = upcoming.find((e) => e.id === eventId);

  const { rows: guests, error: guestError } = useWatch<Rsvp>(
    (cb, onErr) => (eventId ? watchGuests(user!.uid, eventId, cb, onErr) : (cb([]), () => undefined)),
    [user?.uid, eventId],
  );

  return (
    <FindShell title="who’s coming." mode="plan" activeFeature="Guests" {...nav}>
      <SectionHeader first>your event:</SectionHeader>
      {!events || error || upcoming.length === 0 ? (
        <View style={{ gap: 14 }}>
          <StateMessage loading={!events && !error} error={error} empty="no upcoming events yet." />
          {events && upcoming.length === 0 ? <PrimaryButton label="create an event" onPress={() => navigation.navigate('CreateEvent')} /> : null}
        </View>
      ) : (
        <Chips
          options={upcoming.map((e) => ({ key: e.id, label: `${e.title} • ${formatDay(e.startsAt)}` }))}
          value={eventId}
          onChange={setPicked}
        />
      )}

      {selected ? (
        <>
          <SectionHeader>guest list:</SectionHeader>
          {!guests || guestError ? (
            <StateMessage loading={!guests && !guestError} error={guestError} />
          ) : guests.length === 0 ? (
            <StateMessage empty={selected.visibility === 'public' ? 'no replies yet. share it, or invite people.' : 'nobody invited yet.'} />
          ) : (
            <View style={{ gap: 16 }}>
              {GROUPS.map((g) => {
                const list = guests.filter((x) => x.status === g.status);
                if (!list.length) return null;
                return (
                  <View key={g.status}>
                    <Text style={styles.group}>{g.title} · {list.length}</Text>
                    <View style={styles.list}>
                      {list.map((x) => (
                        <View key={x.id} style={styles.row}>
                          <Text style={styles.name} numberOfLines={1}>{x.userName || 'guest'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          <PrimaryButton
            label="invite people"
            onPress={() => navigation.navigate('Invites', { eventId: selected.id })}
            style={{ marginTop: 18 }}
          />
        </>
      ) : null}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  group: { color: COLORS.plan, fontFamily: FONTS.medium, fontSize: 10.5, marginBottom: 8 },
  list: { gap: 6 },
  row: { backgroundColor: COLORS.tile, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 11 },
  name: { color: COLORS.title, fontFamily: FONTS.regular, fontSize: 11 },
});
