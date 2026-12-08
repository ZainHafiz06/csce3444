import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import NiteMap from '../components/map/NiteMap';
import { BrandPin } from '../components/map/MapMarkers';
import FormModal from '../components/FormModal';
import PrimaryButton from '../components/PrimaryButton';
import StateMessage from '../components/StateMessage';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { getEvent, reportLine } from '../services/eventService';
import { getMyRsvp, respond } from '../services/planService';
import { formatCover, toCard } from '../data/events';
import { friendlyError } from '../lib/api';
import { formatClock } from '../lib/time';
import { NiteEvent, RsvpStatus } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

const WAITS = [0, 5, 10, 15, 20, 30, 45, 60];
const FULL = [20, 40, 60, 80, 100];

export default function EventDetailScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const [event, setEvent] = useState<NiteEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [wait, setWait] = useState(10);
  const [full, setFull] = useState(60);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mine, setMine] = useState<RsvpStatus | null>(null);

  const load = () =>
    getEvent(route.params.eventId)
      .then((e) => (e ? setEvent(e) : setError('This event is no longer listed.')))
      .catch(() => setError('Could not load this event.'));

  useEffect(() => {
    load();
    if (user) getMyRsvp(route.params.eventId, user.uid).then(setMine).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params.eventId, user?.uid]);

  const rsvp = async (status: 'going' | 'maybe' | 'declined') => {
    if (!user || !event) return;
    try {
      await respond(event, user.uid, profile?.displayName || user.displayName || 'guest', status);
      setMine(status);
      setNotice(status === 'going' ? 'you’re on the list.' : status === 'maybe' ? 'marked as maybe.' : 'got it — you’re out.');
    } catch (e) {
      setNotice(friendlyError(e));
    }
  };

  const submit = async () => {
    if (!user || !event) return;
    setBusy(true);
    try {
      await reportLine(event.id, user.uid, wait, full);
      setReportOpen(false);
      setNotice('thanks — the line updates for everyone shortly.');
      setTimeout(load, 2500);
    } catch (e) {
      setNotice(
        (e as { code?: string }).code === 'permission-denied'
          ? 'you can update the line once every 5 minutes.'
          : friendlyError(e),
      );
      setReportOpen(false);
    } finally {
      setBusy(false);
    }
  };

  if (!event) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 70, paddingHorizontal: 28 }]}>
        <BackButton top={insets.top} onPress={() => navigation.goBack()} />
        <StateMessage loading={!error} error={error} />
      </View>
    );
  }

  const card = toCard(event);
  const isHost = !!user && event.hostId === user.uid;
  const canRsvp = !isHost && !!event.hostId; // staff-listed events have no guest list

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <Image source={card.image} style={styles.hero} />
        <View style={styles.body}>
          <Text style={styles.title}>{event.title}</Text>
          <Text style={styles.host}>{event.host} • {event.venue}{event.visibility === 'invite' ? ' • invite only' : ''}</Text>
          {event.description ? <Text style={styles.desc}>{event.description}</Text> : null}

          <View style={styles.stats}>
            <Stat label="line" value={card.line} />
            <Stat label="cover" value={formatCover(event.coverCents)} />
            <Stat label="starts" value={formatClock(event.startsAt)} />
          </View>

          {card.fullness !== undefined ? (
            <View style={styles.full}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${card.fullness}%` }]} />
              </View>
              <Text style={styles.fullText}>{card.fullness}% full</Text>
            </View>
          ) : null}

          <Text style={styles.address}>{event.address}</Text>

          <View style={styles.mapWrap}>
            <NiteMap
              style={StyleSheet.absoluteFill}
              scrollEnabled={false}
              zoomEnabled={false}
              initialRegion={{ ...event.location, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
            >
              <BrandPin coordinate={event.location} kind="event" label={event.venue} />
            </NiteMap>
          </View>

          {notice ? <Text style={styles.notice}>{notice}</Text> : null}

          {canRsvp ? (
            <View style={styles.rsvpRow}>
              {([['going', 'going'], ['maybe', 'maybe'], ['declined', 'can’t go']] as const).map(([key, label]) => (
                <Pressable key={key} onPress={() => rsvp(key)} style={[styles.rsvp, mine === key && styles.rsvpOn]}>
                  <Text style={[styles.rsvpText, mine === key && { color: COLORS.plan }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {isHost ? (
            <View style={styles.rsvpRow}>
              <Pressable style={styles.rsvp} onPress={() => navigation.navigate('CreateEvent', { eventId: event.id })}>
                <Text style={styles.rsvpText}>edit</Text>
              </Pressable>
              <Pressable style={styles.rsvp} onPress={() => navigation.navigate('Guests', { eventId: event.id })}>
                <Text style={styles.rsvpText}>guests</Text>
              </Pressable>
              <Pressable style={styles.rsvp} onPress={() => navigation.navigate('Invites', { eventId: event.id })}>
                <Text style={styles.rsvpText}>invite</Text>
              </Pressable>
            </View>
          ) : null}

          <PrimaryButton
            label="get directions"
            onPress={() =>
              navigation.navigate('RouteNavigation', {
                destination: { placeId: event.id, name: event.venue || event.title, address: event.address, location: event.location },
              })
            }
            style={{ marginTop: 18 }}
          />
          <Pressable style={styles.secondary} onPress={() => setReportOpen(true)}>
            <Feather name="radio" size={14} color={COLORS.findBright} />
            <Text style={styles.secondaryText}>report the line</Text>
          </Pressable>
        </View>
      </ScrollView>

      <BackButton top={insets.top} onPress={() => navigation.goBack()} />

      <FormModal visible={reportOpen} title="how’s the line?" onClose={() => setReportOpen(false)}>
        <Text style={styles.label}>wait time</Text>
        <View style={styles.chips}>
          {WAITS.map((w) => (
            <Text key={w} onPress={() => setWait(w)} style={[styles.chip, wait === w && styles.chipOn]}>
              {w === 0 ? 'none' : `${w}m`}
            </Text>
          ))}
        </View>
        <Text style={[styles.label, { marginTop: 14 }]}>how packed</Text>
        <View style={styles.chips}>
          {FULL.map((f) => (
            <Text key={f} onPress={() => setFull(f)} style={[styles.chip, full === f && styles.chipOn]}>
              {f}%
            </Text>
          ))}
        </View>
        <PrimaryButton label="submit" disabled={busy} onPress={submit} style={{ marginTop: 18 }} />
      </FormModal>
    </View>
  );
}

function BackButton({ top, onPress }: { top: number; onPress: () => void }) {
  return (
    <Pressable style={[styles.back, { top: top + 8 }]} onPress={onPress} hitSlop={8}>
      <Feather name="chevron-left" size={20} color="#FFFFFF" />
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  back: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(26,26,26,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { width: '100%', height: 250, backgroundColor: COLORS.tile },
  body: { paddingHorizontal: 28, paddingTop: 20 },
  title: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 20, letterSpacing: -0.5 },
  host: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 11, marginTop: 4 },
  desc: { color: '#BDBDBD', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 17, marginTop: 10 },
  rsvpRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  rsvp: { flex: 1, height: 40, borderRadius: 13, backgroundColor: COLORS.tile, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  rsvpOn: { backgroundColor: COLORS.planTile, borderColor: COLORS.plan },
  rsvpText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 11 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 18 },
  stat: { flex: 1, backgroundColor: COLORS.tile, borderRadius: 13, paddingVertical: 12, alignItems: 'center' },
  statValue: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 12 },
  statLabel: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 8.5, marginTop: 3 },
  full: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  track: { flex: 1, height: 2, borderRadius: 1, backgroundColor: COLORS.track },
  fill: { height: 2, borderRadius: 1, backgroundColor: COLORS.find },
  fullText: { color: '#8E8E8E', fontFamily: FONTS.regular, fontSize: 9 },
  address: { marginTop: 18, color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 10.5 },
  mapWrap: { marginTop: 10, height: 150, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  notice: { marginTop: 12, color: COLORS.findBright, fontFamily: FONTS.regular, fontSize: 10 },
  secondary: {
    marginTop: 10,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.tile,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 12 },
  label: { color: COLORS.header, fontFamily: FONTS.regular, fontSize: 10, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: COLORS.tile,
    color: '#CFCFCF',
    fontFamily: FONTS.regular,
    fontSize: 10.5,
  },
  chipOn: { backgroundColor: COLORS.findTile, color: COLORS.findBright, borderWidth: 1, borderColor: COLORS.find },
});
