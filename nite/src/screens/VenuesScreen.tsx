import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import PlaceSearch from '../components/PlaceSearch';
import MiniButton from '../components/MiniButton';
import { COLORS, FONTS } from '../theme';
import { ENV } from '../config/env';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../hooks/useLocation';
import { useWatch } from '../hooks/useCollection';
import { removeVenue, saveVenue, watchVenues } from '../services/planService';
import { friendlyError } from '../lib/api';
import { PlaceDetails, SavedVenue } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Venues'>;

/** Plan → Venues: spots you keep for hosting. Tap one to start an event there. */
export default function VenuesScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const { coords } = useLocation();
  const [error, setError] = useState<string | null>(null);
  const { rows, error: loadError } = useWatch<SavedVenue>((cb, onErr) => watchVenues(user!.uid, cb, onErr), [user?.uid]);

  const add = async (place: PlaceDetails) => {
    if (!user) return;
    setError(null);
    if (rows?.some((v) => v.id === place.placeId)) {
      setError('that venue is already saved.');
      return;
    }
    try {
      await saveVenue(user.uid, place);
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  const plan = (v: SavedVenue) =>
    navigation.navigate('CreateEvent', { venue: { placeId: v.id, name: v.name, address: v.address, location: v.location } });

  return (
    <FindShell title="pick the spot." mode="plan" activeFeature="Venues" {...nav}>
      <SectionHeader first>save a venue:</SectionHeader>
      <PlaceSearch near={coords ?? ENV.defaultCenter} placeholder="search for a bar, house, hall…" onPick={add} />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <SectionHeader>your venues:</SectionHeader>
      {!rows || loadError || rows.length === 0 ? (
        <StateMessage loading={!rows && !loadError} error={loadError} empty="nothing saved yet. search above to add one." />
      ) : (
        <View style={styles.list}>
          {rows.map((v) => (
            <View key={v.id} style={styles.card}>
              <Feather name="map-pin" size={14} color={COLORS.plan} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{v.name}</Text>
                <Text style={styles.addr} numberOfLines={1}>{v.address}</Text>
              </View>
              <MiniButton label="plan here" on onPress={() => plan(v)} />
              <Pressable hitSlop={10} onPress={() => user && removeVenue(user.uid, v.id).catch((e) => setError(friendlyError(e)))}>
                <Feather name="trash-2" size={14} color={COLORS.icon} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.tile, borderRadius: 13, padding: 13 },
  name: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11.5 },
  addr: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, marginTop: 2 },
  error: { marginTop: 8, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10.5 },
});
