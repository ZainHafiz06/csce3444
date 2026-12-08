import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import type MapView from 'react-native-maps';
import { RootStackParamList } from '../navigation/types';
import NiteMap from '../components/map/NiteMap';
import RouteOverlay from '../components/map/RouteOverlay';
import { BrandPin, UserDot } from '../components/map/MapMarkers';
import { maneuverIcon } from '../components/map/maneuver';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { ENV } from '../config/env';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../hooks/useLocation';
import { getRoute } from '../services/routeService';
import { endTrip, startTrip, tripLink, updateTripPosition } from '../services/tripService';
import {
  arrivalClock,
  currentStepIndex,
  decodePolyline,
  distanceToPath,
  formatDistance,
  formatDuration,
  haversineMeters,
  remainingMeters,
} from '../lib/geo';
import { LatLng, RoutePlan, TravelMode } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'RouteNavigation'>;

const MODES: { mode: TravelMode; icon: React.ComponentProps<typeof Feather>['name']; label: string }[] = [
  { mode: 'WALK', icon: 'user', label: 'walk' },
  { mode: 'DRIVE', icon: 'truck', label: 'drive' },
  { mode: 'TRANSIT', icon: 'map', label: 'transit' },
];

const OFF_ROUTE_METERS = 55;
const REROUTE_COOLDOWN_MS = 12_000;
const ARRIVE_METERS = 30;

/**
 * Real turn-by-turn directions (Google Routes via Cloud Function) drawn over the
 * nite-skinned map: purple glow route line, branded pins, tile-grey sheets.
 */
export default function RouteNavigationScreen({ navigation, route: navRoute }: Props) {
  const { destination, mode: initialMode, autoShare } = navRoute.params;
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const map = useRef<MapView>(null);

  const [mode, setMode] = useState<TravelMode>(initialMode ?? 'WALK');
  const [navigating, setNavigating] = useState(false);
  const loc = useLocation(navigating);
  const [origin, setOrigin] = useState<LatLng | null>(null);
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [progressIdx, setProgressIdx] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [voice, setVoice] = useState(true);
  const [tripId, setTripId] = useState<string | null>(null);
  const [rerouting, setRerouting] = useState(false);

  const lastReroute = useRef(0);
  const offCount = useRef(0);
  const lastTripPush = useRef(0);
  const spokenStep = useRef(-1);

  const coords = useMemo(() => (plan ? decodePolyline(plan.polyline) : []), [plan]);

  // First fix becomes the origin.
  useEffect(() => {
    if (!origin && loc.coords) setOrigin(loc.coords); // eslint-disable-line react-hooks/set-state-in-effect
  }, [loc.coords, origin]);
  const denied = loc.permission === 'denied';

  const fetchRoute = useCallback(
    async (from: LatLng, m: TravelMode, silent = false) => {
      if (!silent) setFetching(true);
      setError(null);
      try {
        const next = await getRoute(from, destination.location, m);
        setPlan(next);
        setStepIndex(0);
        setProgressIdx(0);
        spokenStep.current = -1;
      } catch (e) {
        const code = (e as { code?: string }).code;
        setError(
          code === 'functions/not-found'
            ? `No ${m.toLowerCase()} route found. Try another mode.`
            : 'Could not load directions. Check your connection and try again.',
        );
      } finally {
        setFetching(false);
        setRerouting(false);
      }
    },
    [destination.location],
  );

  useEffect(() => {
    if (origin) fetchRoute(origin, mode); // eslint-disable-line react-hooks/set-state-in-effect
    // Mode change or first origin; reroutes call fetchRoute directly.
  }, [origin, mode, fetchRoute]);

  // Frame the whole route when not navigating.
  useEffect(() => {
    if (!plan || navigating || coords.length < 2) return;
    const t = setTimeout(
      () =>
        map.current?.fitToCoordinates(coords, {
          edgePadding: { top: insets.top + 110, right: 50, bottom: 340, left: 50 },
          animated: true,
        }),
      250,
    );
    return () => clearTimeout(t);
  }, [plan, coords, navigating, insets.top]);

  // Live navigation tick: reacts to the GPS stream (an external system), so
  // state updates here are intentional.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!navigating || !plan || !loc.coords || arrived) return;
    const here = loc.coords;

    const idx = currentStepIndex(here, plan.steps, stepIndex);
    if (idx !== stepIndex) setStepIndex(idx);

    // Progress along the line (nearest vertex at/after the last one).
    let best = progressIdx;
    let bestD = Infinity;
    for (let i = progressIdx; i < Math.min(coords.length, progressIdx + 60); i++) {
      const d = haversineMeters(here, coords[i]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best !== progressIdx) setProgressIdx(best);

    map.current?.animateCamera(
      { center: here, heading: loc.heading ?? undefined, zoom: mode === 'DRIVE' ? 17 : 18.5 },
      { duration: 700 },
    );

    if (haversineMeters(here, destination.location) < ARRIVE_METERS) {
      setArrived(true);
      setNavigating(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (voice) Speech.speak('You have arrived.');
      if (tripId) endTrip(tripId, 'arrived').catch(() => undefined);
      return;
    }

    // Off-route -> reroute from the current position.
    if (distanceToPath(here, coords) > OFF_ROUTE_METERS) {
      offCount.current += 1;
      if (offCount.current >= 2 && Date.now() - lastReroute.current > REROUTE_COOLDOWN_MS) {
        lastReroute.current = Date.now();
        offCount.current = 0;
        setRerouting(true);
        if (voice) Speech.speak('Rerouting.');
        fetchRoute(here, mode, true);
      }
    } else {
      offCount.current = 0;
    }

    // Keep the shared trip fresh (every 15 s).
    if (tripId && Date.now() - lastTripPush.current > 15_000) {
      lastTripPush.current = Date.now();
      const left = remainingMeters(here, plan, idx);
      const eta = Math.round((left / Math.max(1, plan.distanceMeters)) * plan.durationSeconds);
      updateTripPosition(tripId, here, eta).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.coords]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Speak each new instruction once.
  useEffect(() => {
    if (!navigating || !voice || !plan) return;
    if (spokenStep.current === stepIndex) return;
    spokenStep.current = stepIndex;
    const step = plan.steps[stepIndex];
    if (step) Speech.speak(`${step.instruction}. ${formatDistance(step.distanceMeters)}.`);
  }, [stepIndex, navigating, voice, plan]);

  useEffect(
    () => () => {
      Speech.stop();
    },
    [],
  );

  const loading = fetching && !denied;
  const shownError = denied ? 'Turn on location to get directions from where you are.' : error;
  const step = plan?.steps[stepIndex];
  const here = loc.coords ?? origin;
  const leftMeters = plan && here ? remainingMeters(here, plan, stepIndex) : plan?.distanceMeters ?? 0;
  const leftSeconds = plan ? Math.round((leftMeters / Math.max(1, plan.distanceMeters)) * plan.durationSeconds) : 0;
  const distToStepEnd = step && here ? haversineMeters(here, step.endLocation) : 0;

  const start = () => {
    setArrived(false);
    setNavigating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

  const stop = () => {
    setNavigating(false);
    Speech.stop();
    if (tripId) endTrip(tripId, 'ended').catch(() => undefined);
    setTripId(null);
  };

  const shareTrip = async () => {
    if (!user || !plan || !here) return;
    try {
      let id = tripId;
      if (!id) {
        id = await startTrip({
          uid: user.uid,
          name: profile?.displayName || 'A friend',
          destination,
          route: plan,
          position: here,
        });
        setTripId(id);
      }
      await Share.share({
        message: `Follow my trip to ${destination.name} live on nite — ETA ${arrivalClock(leftSeconds)}: ${tripLink(id)}`,
      });
    } catch {
      setError('Could not start trip sharing. Try again.');
    }
  };

  const autoShared = useRef(false);
  useEffect(() => {
    if (autoShare && plan && here && !autoShared.current) {
      autoShared.current = true;
      shareTrip();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoShare, plan, here]);

  const rideshare = (provider: 'uber' | 'lyft') => {
    const { latitude, longitude } = destination.location;
    const name = encodeURIComponent(destination.name);
    const url =
      provider === 'uber'
        ? `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${latitude}&dropoff[longitude]=${longitude}&dropoff[nickname]=${name}`
        : `https://lyft.com/ride?id=lyft&destination[latitude]=${latitude}&destination[longitude]=${longitude}`;
    Linking.openURL(url).catch(() => setError(`Could not open ${provider === 'uber' ? 'Uber' : 'Lyft'}.`));
  };

  const initialRegion = {
    latitude: (origin ?? ENV.defaultCenter).latitude,
    longitude: (origin ?? ENV.defaultCenter).longitude,
    latitudeDelta: 0.03,
    longitudeDelta: 0.03,
  };

  return (
    <View style={styles.root}>
      <NiteMap ref={map} style={StyleSheet.absoluteFill} initialRegion={initialRegion}>
        {plan ? <RouteOverlay route={plan} travelled={navigating ? progressIdx : 0} /> : null}
        {origin && !navigating ? <BrandPin coordinate={origin} kind="start" /> : null}
        <BrandPin coordinate={destination.location} kind="destination" label={destination.name} />
        {here ? <UserDot coordinate={here} heading={navigating ? loc.heading : null} /> : null}
      </NiteMap>

      {/* ───── Top overlay ───── */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.topRow}>
          <Pressable style={styles.roundBtn} onPress={() => (navigating ? stop() : navigation.goBack())} hitSlop={8}>
            <Feather name={navigating ? 'x' : 'chevron-left'} size={20} color="#FFFFFF" />
          </Pressable>

          {navigating && step ? (
            <View style={styles.banner}>
              <View style={styles.maneuver}>
                <Feather name={maneuverIcon(step.maneuver)} size={22} color={COLORS.findBright} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerDist}>{formatDistance(distToStepEnd)}</Text>
                <Text numberOfLines={2} style={styles.bannerText}>{step.instruction}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.destChip}>
              <Text numberOfLines={1} style={styles.destName}>{destination.name}</Text>
              <Text numberOfLines={1} style={styles.destAddr}>{destination.address}</Text>
            </View>
          )}

          {navigating ? (
            <Pressable style={styles.roundBtn} onPress={() => setVoice((v) => !v)} hitSlop={8}>
              <Feather name={voice ? 'volume-2' : 'volume-x'} size={18} color={voice ? COLORS.findBright : COLORS.icon} />
            </Pressable>
          ) : null}
        </View>
        {rerouting ? <Text style={styles.rerouting}>rerouting…</Text> : null}
      </View>

      {/* ───── Bottom sheet ───── */}
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />

        {!navigating && !arrived ? (
          <View style={styles.modes}>
            {MODES.map((m) => {
              const on = m.mode === mode;
              return (
                <Pressable key={m.mode} style={[styles.modeBtn, on && styles.modeBtnOn]} onPress={() => setMode(m.mode)}>
                  <Feather name={m.icon} size={13} color={on ? COLORS.findBright : COLORS.icon} />
                  <Text style={[styles.modeText, on && styles.modeTextOn]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={COLORS.findBright} />
            <Text style={styles.muted}>finding the safest path…</Text>
          </View>
        ) : shownError ? (
          <View style={styles.center}>
            <Text style={styles.error}>{shownError}</Text>
            {origin ? <PrimaryButton label="retry" onPress={() => fetchRoute(origin, mode)} style={{ alignSelf: 'stretch', marginTop: 12 }} /> : null}
          </View>
        ) : arrived ? (
          <View style={styles.center}>
            <MaterialCommunityIcons name="check-circle-outline" size={34} color={COLORS.plan} />
            <Text style={styles.arrivedTitle}>you’re here.</Text>
            <Text style={styles.muted}>{destination.name}</Text>
            <PrimaryButton label="done" onPress={() => navigation.goBack()} style={{ alignSelf: 'stretch', marginTop: 14 }} />
          </View>
        ) : plan ? (
          <>
            <View style={styles.etaRow}>
              <View>
                <Text style={styles.eta}>{formatDuration(navigating ? leftSeconds : plan.durationSeconds)}</Text>
                <Text style={styles.etaMeta}>
                  {formatDistance(navigating ? leftMeters : plan.distanceMeters)} • arrive{' '}
                  {arrivalClock(navigating ? leftSeconds : plan.durationSeconds)}
                  {plan.summary ? ` • via ${plan.summary}` : ''}
                </Text>
              </View>
              <Pressable style={styles.stepsToggle} onPress={() => setShowSteps((s) => !s)}>
                <Feather name={showSteps ? 'chevron-down' : 'list'} size={16} color={COLORS.findBright} />
                <Text style={styles.stepsToggleText}>{showSteps ? 'hide' : 'steps'}</Text>
              </Pressable>
            </View>

            {plan.warnings?.length ? <Text style={styles.warning}>{plan.warnings[0]}</Text> : null}

            {showSteps ? (
              <ScrollView style={styles.steps} showsVerticalScrollIndicator={false}>
                {plan.steps.map((s, i) => (
                  <View key={i} style={[styles.stepRow, navigating && i === stepIndex && styles.stepRowActive]}>
                    <Feather name={maneuverIcon(s.maneuver)} size={15} color={i === stepIndex && navigating ? COLORS.findBright : COLORS.icon} />
                    <Text style={styles.stepText}>{s.instruction}</Text>
                    <Text style={styles.stepDist}>{formatDistance(s.distanceMeters)}</Text>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            <View style={styles.actions}>
              {navigating ? (
                <PrimaryButton label="end trip" onPress={stop} style={styles.primary} />
              ) : (
                <PrimaryButton label="start" onPress={start} style={styles.primary} />
              )}
              <Pressable style={[styles.iconBtn, tripId && styles.iconBtnOn]} onPress={shareTrip}>
                <Feather name="share-2" size={17} color={tripId ? COLORS.findBright : '#CFCFCF'} />
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => rideshare('uber')}>
                <Text style={styles.rideText}>Uber</Text>
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => rideshare('lyft')}>
                <Text style={styles.rideText}>Lyft</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(26,26,26,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  destChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(26,26,26,0.94)',
    paddingHorizontal: 16,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  destName: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11.5 },
  destAddr: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, marginTop: 1 },
  banner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    backgroundColor: COLORS.findTile,
    borderWidth: 1,
    borderColor: COLORS.find,
    padding: 10,
    shadowColor: COLORS.findBright,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  maneuver: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.findSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerDist: { color: COLORS.title, fontFamily: FONTS.semibold, fontSize: 18 },
  bannerText: { color: '#CFCFCF', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 14, marginTop: 1 },
  rerouting: { marginTop: 8, alignSelf: 'center', color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 10 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '62%',
    backgroundColor: 'rgba(20,20,20,0.97)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.track, marginBottom: 12 },
  modes: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  modeBtn: {
    flex: 1,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.tile,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeBtnOn: { backgroundColor: COLORS.findTile, borderWidth: 1, borderColor: COLORS.find },
  modeText: { color: '#CFCFCF', fontFamily: FONTS.regular, fontSize: 10 },
  modeTextOn: { color: COLORS.findBright },
  center: { alignItems: 'center', paddingVertical: 14, gap: 8 },
  muted: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10.5 },
  error: { color: '#E0708A', fontFamily: FONTS.regular, fontSize: 11, textAlign: 'center', lineHeight: 16 },
  arrivedTitle: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 18 },
  etaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eta: { color: COLORS.title, fontFamily: FONTS.semibold, fontSize: 24, letterSpacing: -0.6 },
  etaMeta: { color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 10, marginTop: 3, maxWidth: 250 },
  stepsToggle: { alignItems: 'center', gap: 2 },
  stepsToggleText: { color: COLORS.findBright, fontFamily: FONTS.regular, fontSize: 8.5 },
  warning: { marginTop: 8, color: '#D9B45F', fontFamily: FONTS.regular, fontSize: 9.5, lineHeight: 14 },
  steps: { marginTop: 12, maxHeight: 190 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    borderRadius: 8,
  },
  stepRowActive: { backgroundColor: COLORS.findTile },
  stepText: { flex: 1, color: '#E0E0E0', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 15 },
  stepDist: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' },
  primary: { flex: 1 },
  iconBtn: {
    minWidth: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.tile,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  iconBtnOn: { borderWidth: 1, borderColor: COLORS.find, backgroundColor: COLORS.findTile },
  rideText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 10 },
});
