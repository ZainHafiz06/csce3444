import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import PlanEventCard from '../components/PlanEventCard';
import MiniButton from '../components/MiniButton';
import PlainInput from '../components/PlainInput';
import PrimaryButton from '../components/PrimaryButton';
import Chips from '../components/Chips';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { useWatch } from '../hooks/useCollection';
import { inviteByEmail, respond, watchMyEvents, watchMyRsvps } from '../services/planService';
import { shareEvent } from '../lib/share';
import { friendlyError } from '../lib/api';
import { formatDay } from '../lib/time';
import { NiteEvent, Rsvp, RsvpStatus } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Invites'>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Plan → Invites: replies to invites you've received, and inviting people to your own events. */
export default function InvitesScreen({ navigation, route }: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  const [now] = useState(() => Date.now());
  const [picked, setPicked] = useState<string | null>(route.params?.eventId ?? null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { rows: rsvps, error: rsvpError } = useWatch<Rsvp>((cb, onErr) => watchMyRsvps(user!.uid, cb, onErr), [user?.uid]);
  const { rows: events } = useWatch<NiteEvent>((cb, onErr) => watchMyEvents(user!.uid, cb, onErr), [user?.uid]);

  const upcoming = useMemo(
    () => (events ?? []).filter((e) => new Date(e.startsAt).getTime() >= now - 6 * 3600_000).reverse(),
    [events, now],
  );
  const eventId = picked ?? upcoming[0]?.id ?? null;
  const selected = upcoming.find((e) => e.id === eventId);

  const pending = (rsvps ?? []).filter((r) => r.status === 'invited');
  const replied = (rsvps ?? []).filter((r) => r.status === 'going' || r.status === 'maybe');
  const name = profile?.displayName || user?.displayName || 'guest';

  const reply = async (r: Rsvp, status: Exclude<RsvpStatus, 'invited'>) => {
    if (!user) return;
    setError(null);
    try {
      await respond({ id: r.eventId, hostId: r.hostId, title: r.eventTitle, startsAt: r.startsAt }, user.uid, name, status);
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  const send = async () => {
    if (!selected || !EMAIL.test(email.trim())) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await inviteByEmail(selected.id, email.trim());
      setNotice('sent. if they’re on nite they’ll get a notification. not on nite yet? use share.');
      setEmail('');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FindShell title="spread the word." mode="plan" activeFeature="Invites" {...nav}>
      <SectionHeader first>waiting for your reply:</SectionHeader>
      {!rsvps || rsvpError || pending.length === 0 ? (
        <StateMessage loading={!rsvps && !rsvpError} error={rsvpError} empty="no invites right now." />
      ) : (
        <View style={styles.list}>
          {pending.map((r) => (
            <PlanEventCard
              key={r.id}
              event={{ title: r.eventTitle, startsAt: r.startsAt, venue: '', visibility: 'invite' }}
              onPress={() => navigation.navigate('EventDetail', { eventId: r.eventId })}
            >
              <MiniButton label="going" onPress={() => reply(r, 'going')} />
              <MiniButton label="maybe" onPress={() => reply(r, 'maybe')} />
              <MiniButton label="can’t" danger onPress={() => reply(r, 'declined')} />
            </PlanEventCard>
          ))}
        </View>
      )}

      {replied.length > 0 ? (
        <>
          <SectionHeader>you replied:</SectionHeader>
          <View style={styles.list}>
            {replied.map((r) => (
              <PlanEventCard
                key={r.id}
                event={{ title: r.eventTitle, startsAt: r.startsAt, venue: '' }}
                note={r.status === 'going' ? 'you’re going' : 'maybe'}
                onPress={() => navigation.navigate('EventDetail', { eventId: r.eventId })}
              >
                <MiniButton label="going" on={r.status === 'going'} onPress={() => reply(r, 'going')} />
                <MiniButton label="maybe" on={r.status === 'maybe'} onPress={() => reply(r, 'maybe')} />
                <MiniButton label="can’t" danger onPress={() => reply(r, 'declined')} />
              </PlanEventCard>
            ))}
          </View>
        </>
      ) : null}

      <SectionHeader>invite people:</SectionHeader>
      {!events || upcoming.length === 0 ? (
        <View style={{ gap: 14 }}>
          <StateMessage loading={!events} empty="create an event first, then invite people to it." />
          {events ? <PrimaryButton label="create an event" onPress={() => navigation.navigate('CreateEvent')} /> : null}
        </View>
      ) : (
        <View style={{ gap: 11 }}>
          <Chips
            options={upcoming.map((e) => ({ key: e.id, label: `${e.title} • ${formatDay(e.startsAt)}` }))}
            value={eventId}
            onChange={setPicked}
          />
          <PlainInput placeholder="their email" value={email} onChangeText={setEmail} />
          <PrimaryButton label={busy ? 'sending…' : 'send invite'} onPress={send} disabled={busy || !EMAIL.test(email.trim())} />
          <PrimaryButton label="share with anyone" onPress={() => selected && shareEvent(selected).catch(() => undefined)} style={styles.ghost} />
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        </View>
      )}
      {error ? <StateMessage error={error} /> : null}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  ghost: { backgroundColor: COLORS.tile },
  notice: { color: COLORS.plan, fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
});
