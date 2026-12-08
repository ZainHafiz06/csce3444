import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FEATURE_HEADERS, RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import RouteCard from '../components/RouteCard';
import PickupCard from '../components/PickupCard';
import SafeRouteToolButton from '../components/SafeRouteToolButton';
import FormModal from '../components/FormModal';
import PlaceSearch from '../components/PlaceSearch';
import CheckInModal, { formatCountdown, useCountdown } from '../components/CheckInModal';
import ContactsModal from '../components/ContactsModal';
import { COLORS, FONTS, LAYOUT } from '../theme';
import { ENV } from '../config/env';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../hooks/useLocation';
import { useEvents } from '../hooks/useEvents';
import { PickupSpot, dial, getPickupSpots } from '../services/safeRouteService';
import { getRoute } from '../services/routeService';
import { cancelLocal, scheduleLocal } from '../lib/notifications';
import {
  getActiveCheckIn,
  resolveCheckIn,
  startCheckIn,
  watchContacts,
} from '../services/tripService';
import { RouteCardData } from '../data/routes';
import { arrivalClock, formatDistance, formatDuration, haversineMeters } from '../lib/geo';
import { CheckIn, LatLng, PlaceDetails, TrustedContact } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'SafeRoute'>;

type Suggested = { card: RouteCardData; destination: PlaceDetails };

const WALK_LIMIT_METERS = 1600;

/**
 * Real directions, real map. Search a destination (or tap a suggestion) to open
 * turn-by-turn navigation. Core safety features are never paywalled.
 */
export default function SafeRouteScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  const loc = useLocation();
  const { events } = useEvents();

  const [spots, setSpots] = useState<PickupSpot[]>([]);
  const [suggested, setSuggested] = useState<Suggested[]>([]);
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [reminderId, setReminderId] = useState<string | null>(null);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [campusOpen, setCampusOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const near: LatLng = loc.coords ?? ENV.defaultCenter;
  const left = useCountdown(checkIn?.endsAt ?? null);

  useEffect(() => {
    getPickupSpots().then(setSpots).catch(() => setSpots([]));
  }, []);

  useEffect(() => {
    if (!user) return;
    const off = watchContacts(user.uid, setContacts);
    getActiveCheckIn(user.uid).then(setCheckIn).catch(() => undefined);
    return off;
  }, [user]);

  // Suggested routes: real routes to the two closest upcoming events.
  useEffect(() => {
    if (!loc.coords || !events?.length) return;
    const origin = loc.coords;
    let cancelled = false;
    const picks = [...events]
      .sort((a, b) => haversineMeters(origin, a.location) - haversineMeters(origin, b.location))
      .slice(0, 2);

    Promise.all(
      picks.map(async (ev): Promise<Suggested | null> => {
        try {
          const meters = haversineMeters(origin, ev.location);
          const mode = meters <= WALK_LIMIT_METERS ? 'WALK' : 'DRIVE';
          const r = await getRoute(origin, ev.location, mode);
          return {
            destination: { placeId: ev.id, name: ev.venue || ev.title, address: ev.address, location: ev.location },
            card: {
              id: ev.id,
              badge: 'to event',
              destination: ev.venue || ev.title,
              eta: formatDuration(r.durationSeconds),
              distance: formatDistance(r.distanceMeters),
              mode,
              arrives: arrivalClock(r.durationSeconds),
              polyline: r.polyline,
            },
          };
        } catch {
          return null;
        }
      }),
    ).then((rows) => {
      if (!cancelled) setSuggested(rows.filter((r): r is Suggested => !!r));
    });
    return () => {
      cancelled = true;
    };
  }, [loc.coords, events]);

  const sortedSpots = useMemo(
    () =>
      [...spots]
        .map((s) => ({ spot: s, meters: loc.coords ? haversineMeters(loc.coords, s.location) : null }))
        .sort((a, b) => (a.meters ?? 0) - (b.meters ?? 0))
        .slice(0, 4),
    [spots, loc.coords],
  );

  const openRoute = useCallback(
    (destination: PlaceDetails, opts?: { autoShare?: boolean }) =>
      navigation.navigate('RouteNavigation', { destination, autoShare: opts?.autoShare }),
    [navigation],
  );

  const onStartCheckIn = async (minutes: number) => {
    if (!user) return;
    const created = await startCheckIn({
      uid: user.uid,
      minutes,
      destinationLabel: profile?.displayName,
      position: loc.coords,
    });
    setCheckIn(created);
    // A local nudge one minute before the alert goes out.
    const secs = minutes * 60 - 60;
    if (secs > 5) scheduleLocal('check-in ending soon', 'Tap to mark yourself safe before your contacts are alerted.', secs).then(setReminderId).catch(() => undefined);
  };

  const onSafe = async () => {
    if (!checkIn) return;
    await resolveCheckIn(checkIn.id, 'safe');
    if (reminderId) cancelLocal(reminderId).catch(() => undefined);
    setReminderId(null);
    setCheckIn(null);
    setCheckInOpen(false);
  };

  const locationStatus =
    loc.permission === 'loading'
      ? 'locating…'
      : loc.permission === 'denied'
      ? 'location access off — enable it in Settings for directions'
      : loc.coords
      ? 'current location found'
      : 'locating…';

  const timerLabel = checkIn && left !== null && left > 0 ? formatCountdown(left) : 'Check-In Timer';

  return (
    <FindShell title={FEATURE_HEADERS.SafeRoute} mode="find" activeFeature="SafeRoute" {...nav}>
      <Text style={styles.locationStatus}>{locationStatus}</Text>

      <View style={styles.search}>
        <PlaceSearch near={near} onPick={(p) => openRoute(p)} placeholder="where to? search a place or address" />
      </View>

      <SectionHeader>suggested routes:</SectionHeader>
      {suggested.length ? (
        <View style={styles.grid}>
          {suggested.map((s) => (
            <RouteCard key={s.card.id} route={s.card} onPress={() => openRoute(s.destination, {})} />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>
          {loc.coords ? 'no nearby events to route to yet — search above.' : 'turn on location for suggested routes.'}
        </Text>
      )}

      <SectionHeader>nearby pick up spots:</SectionHeader>
      {sortedSpots.length ? (
        <View style={styles.gridWrap}>
          {sortedSpots.map(({ spot, meters }) => (
            <PickupCard
              key={spot.id}
              spot={spot}
              distance={meters != null ? formatDistance(meters) : undefined}
              onPress={() => openRoute({ placeId: spot.id, name: spot.name, address: spot.subtitle, location: spot.location })}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>no pick-up zones listed near you yet.</Text>
      )}

      <SectionHeader>safety tools:</SectionHeader>
      <View style={styles.tools}>
        <SafeRouteToolButton icon="share-2" label="Share Trip" onPress={() => setShareOpen(true)} />
        <SafeRouteToolButton
          icon="clock"
          label={timerLabel}
          active={!!checkIn}
          onPress={() => setCheckInOpen(true)}
        />
        <SafeRouteToolButton icon="users" label="Trusted Contacts" onPress={() => setContactsOpen(true)} />
        <SafeRouteToolButton icon="shield" label="Campus Safety" onPress={() => setCampusOpen(true)} />
      </View>

      <FormModal visible={shareOpen} title="share a live trip" onClose={() => setShareOpen(false)}>
        <Text style={styles.modalBody}>
          Pick where you’re headed. Friends get a link that follows you on a map until you arrive.
        </Text>
        <PlaceSearch
          near={near}
          placeholder="destination"
          onPick={(p) => {
            setShareOpen(false);
            openRoute(p, { autoShare: true });
          }}
        />
      </FormModal>

      <CheckInModal
        visible={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        active={checkIn}
        contacts={contacts}
        onStart={onStartCheckIn}
        onSafe={onSafe}
        onAddContacts={() => {
          setCheckInOpen(false);
          setContactsOpen(true);
        }}
      />

      {user ? <ContactsModal visible={contactsOpen} onClose={() => setContactsOpen(false)} uid={user.uid} contacts={contacts} /> : null}

      <FormModal visible={campusOpen} title="campus safety" onClose={() => setCampusOpen(false)}>
        <View style={styles.callList}>
          <CallRow label="Emergency" sub="911" phone="911" danger />
          <CallRow label="Campus police" sub={ENV.campusPolice} phone={ENV.campusPolice} />
          <CallRow label="Safe-ride / escort" sub={ENV.campusEscort} phone={ENV.campusEscort} />
        </View>
      </FormModal>
    </FindShell>
  );
}

function CallRow({ label, sub, phone, danger }: { label: string; sub: string; phone: string; danger?: boolean }) {
  return (
    <Pressable style={[styles.callRow, danger && styles.callRowDanger]} onPress={() => dial(phone)}>
      <View style={{ flex: 1 }}>
        <Text style={styles.callLabel}>{label}</Text>
        <Text style={styles.callSub}>{sub}</Text>
      </View>
      <Text style={[styles.callAction, danger && { color: '#E0708A' }]}>call</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  search: { marginTop: 14 },
  locationStatus: {
    marginTop: LAYOUT.tilesToSection,
    color: COLORS.subheader,
    fontFamily: FONTS.regular,
    fontSize: 9,
  },
  empty: { color: '#777777', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 18 },
  tools: { flexDirection: 'row', gap: 8 },
  modalBody: { color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 16, marginBottom: 12 },
  callList: { gap: 10 },
  callRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.tile, borderRadius: 13, padding: 14 },
  callRowDanger: { borderWidth: 1, borderColor: 'rgba(224,112,138,0.5)' },
  callLabel: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 12 },
  callSub: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10, marginTop: 1 },
  callAction: { color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 11 },
});
