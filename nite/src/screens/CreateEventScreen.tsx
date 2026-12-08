import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import PlainInput from '../components/PlainInput';
import PlaceSearch from '../components/PlaceSearch';
import PrimaryButton from '../components/PrimaryButton';
import Chips from '../components/Chips';
import { COLORS, FONTS } from '../theme';
import { ENV } from '../config/env';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../hooks/useLocation';
import { getEvent } from '../services/eventService';
import { createEvent, updateEvent } from '../services/planService';
import { friendlyError } from '../lib/api';
import { PlaceDetails } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateEvent'>;

const CATEGORIES = ['party', 'live music', 'sports', 'food & drink', 'nightlife', 'other'];
const COVERS = [0, 500, 1000, 1500, 2000, 3000];
const QUICK_TIMES = [19 * 60, 21 * 60, 22 * 60, 23 * 60];
const DAYS = 60;

const clock = (minute: number) => {
  const h24 = Math.floor(minute / 60);
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(minute % 60).padStart(2, '0')} ${h24 < 12 ? 'am' : 'pm'}`;
};
const midnight = (offset: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
};

/** Plan → Create. Public events appear on Find; invite-only ones reach only the people you invite. */
export default function CreateEventScreen({ navigation, route }: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  const { coords } = useLocation();
  const editId = route.params?.eventId;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [place, setPlace] = useState<PlaceDetails | null>(route.params?.venue ?? null);
  const [category, setCategory] = useState('party');
  const [dayOffset, setDayOffset] = useState(0);
  const [minute, setMinute] = useState(21 * 60);
  const [cover, setCover] = useState(0);
  const [visibility, setVisibility] = useState<'public' | 'invite'>('public');
  const [loading, setLoading] = useState(!!editId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    let live = true;
    getEvent(editId)
      .then((e) => {
        if (!live) return;
        if (!e || e.hostId !== user?.uid) {
          setError('You can only edit your own events.');
          return;
        }
        const when = new Date(e.startsAt);
        setTitle(e.title);
        setDescription(e.description ?? '');
        setPlace({ placeId: e.id, name: e.venue, address: e.address, location: e.location });
        setCategory(e.category);
        setDayOffset(Math.max(0, Math.round((new Date(when).setHours(0, 0, 0, 0) - midnight(0).getTime()) / 86_400_000)));
        setMinute(when.getHours() * 60 + when.getMinutes());
        setCover(e.coverCents);
        setVisibility(e.visibility ?? 'public');
      })
      .catch(() => live && setError('Could not load this event.'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [editId, user?.uid]);

  const startsAt = useMemo(() => {
    const d = midnight(dayOffset);
    d.setMinutes(minute);
    return d;
  }, [dayOffset, minute]);
  const [openedAt] = useState(() => Date.now());
  const inPast = startsAt.getTime() < openedAt;
  const ready = title.trim().length > 0 && !!place && !inPast;

  const days = useMemo(
    () =>
      Array.from({ length: DAYS }, (_, i) => {
        const d = midnight(i);
        return {
          i,
          top: i === 0 ? 'today' : i === 1 ? 'tmrw' : d.toLocaleDateString([], { weekday: 'short' }).toLowerCase(),
          bottom: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        };
      }),
    [],
  );

  const save = async () => {
    if (!user || !place || !ready || startsAt.getTime() < Date.now()) return;
    setBusy(true);
    setError(null);
    const draft = {
      title,
      description,
      venue: place.name,
      address: place.address,
      location: place.location,
      category,
      startsAt,
      coverCents: cover,
      visibility,
    };
    try {
      if (editId) await updateEvent(editId, draft);
      else await createEvent(user.uid, profile?.displayName || user.displayName || 'a nite host', draft);
      navigation.navigate('MyEvents');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FindShell title="plan the night." mode="plan" activeFeature="CreateEvent" {...nav}>
      <SectionHeader first>{editId ? 'edit event:' : 'new event:'}</SectionHeader>
      {loading ? (
        <StateMessage loading />
      ) : (
        <View style={styles.form}>
          <PlainInput placeholder="event name" value={title} onChangeText={setTitle} />
          <PlainInput placeholder="what’s the vibe? (optional)" value={description} onChangeText={setDescription} multiline />

          <Text style={styles.label}>where</Text>
          {place ? (
            <View style={styles.place}>
              <Feather name="map-pin" size={13} color={COLORS.plan} />
              <View style={{ flex: 1 }}>
                <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
                <Text style={styles.placeAddr} numberOfLines={1}>{place.address}</Text>
              </View>
              <Pressable hitSlop={10} onPress={() => setPlace(null)}>
                <Feather name="x" size={14} color={COLORS.icon} />
              </Pressable>
            </View>
          ) : (
            <PlaceSearch near={coords ?? ENV.defaultCenter} placeholder="search for a venue or address" onPick={setPlace} />
          )}

          <Text style={styles.label}>what kind</Text>
          <Chips options={CATEGORIES.map((c) => ({ key: c, label: c }))} value={category} onChange={setCategory} />

          <Text style={styles.label}>day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
            {days.map((d) => (
              <Pressable key={d.i} onPress={() => setDayOffset(d.i)} style={[styles.day, dayOffset === d.i && styles.dayOn]}>
                <Text style={[styles.dayTop, dayOffset === d.i && { color: COLORS.plan }]}>{d.top}</Text>
                <Text style={[styles.dayBottom, dayOffset === d.i && { color: COLORS.plan }]}>{d.bottom}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.label}>time</Text>
          <View style={styles.stepper}>
            <Pressable hitSlop={8} style={styles.step} onPress={() => setMinute((m) => (m - 30 + 1440) % 1440)}>
              <Feather name="minus" size={16} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.time}>{clock(minute)}</Text>
            <Pressable hitSlop={8} style={styles.step} onPress={() => setMinute((m) => (m + 30) % 1440)}>
              <Feather name="plus" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
          <Chips options={QUICK_TIMES.map((t) => ({ key: t, label: clock(t) }))} value={minute} onChange={setMinute} />
          {inPast ? <Text style={styles.warn}>that time has already passed.</Text> : null}

          <Text style={styles.label}>cover</Text>
          <Chips options={COVERS.map((c) => ({ key: c, label: c === 0 ? 'free' : `$${c / 100}` }))} value={cover} onChange={setCover} />

          <Text style={styles.label}>who can see it</Text>
          <Chips
            options={[
              { key: 'public', label: 'public — shows on find' },
              { key: 'invite', label: 'invite only' },
            ]}
            value={visibility}
            onChange={setVisibility}
          />
          <Text style={styles.hint}>
            {visibility === 'public'
              ? 'anyone on nite nearby can see it, RSVP, and report the line.'
              : 'only people you invite can see it. it never appears on find.'}
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton
            label={busy ? 'saving…' : editId ? 'save changes' : visibility === 'public' ? 'publish event' : 'create event'}
            onPress={save}
            disabled={!ready || busy}
            style={{ marginTop: 6 }}
          />
        </View>
      )}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  form: { gap: 11 },
  label: { color: COLORS.header, fontFamily: FONTS.regular, fontSize: 10, marginTop: 6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.planTile, borderWidth: 1, borderColor: COLORS.plan, borderRadius: 13, padding: 12 },
  placeName: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11.5 },
  placeAddr: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, marginTop: 1 },
  days: { gap: 8, paddingRight: 8 },
  day: { width: 58, paddingVertical: 9, borderRadius: 11, backgroundColor: COLORS.tile, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  dayOn: { backgroundColor: COLORS.planTile, borderColor: COLORS.plan },
  dayTop: { color: '#CFCFCF', fontFamily: FONTS.medium, fontSize: 10.5 },
  dayBottom: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 8.5, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.field, borderWidth: 1, borderColor: COLORS.border, borderRadius: 15, height: 48, paddingHorizontal: 8 },
  step: { width: 36, height: 36, borderRadius: 11, backgroundColor: COLORS.tile, alignItems: 'center', justifyContent: 'center' },
  time: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 14 },
  hint: { color: '#777777', fontFamily: FONTS.regular, fontSize: 9.5, lineHeight: 14 },
  warn: { color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10 },
  error: { color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10.5 },
});
