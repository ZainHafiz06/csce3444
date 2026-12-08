import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { LatLng, PlaceDetails, PlaceSuggestion } from '../types';
import { getPlace, searchPlaces } from '../services/routeService';

type Props = {
  near: LatLng;
  onPick: (place: PlaceDetails) => void;
  placeholder?: string;
};

const newToken = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** Debounced destination search backed by Places Autocomplete (via Cloud Function). */
export default function PlaceSearch({ near, onPick, placeholder = 'where to?' }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(newToken());
  const seq = useRef(0);
  const active = query.trim().length >= 3;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await searchPlaces(q, near, session.current);
        if (id === seq.current) {
          setResults(found);
          setError(found.length ? null : 'no matches nearby.');
        }
      } catch {
        if (id === seq.current) setError('search unavailable right now.');
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, near]);

  const pick = async (s: PlaceSuggestion) => {
    setLoading(true);
    try {
      const place = await getPlace(s.placeId, session.current);
      session.current = newToken(); // a session ends when a place is chosen
      setQuery('');
      setResults([]);
      onPick(place);
    } catch {
      setError('could not load that place.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View>
      <View style={styles.field}>
        <Feather name="search" size={14} color={COLORS.icon} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor="#7A7A7A"
          style={styles.input}
          autoCorrect={false}
          returnKeyType="search"
        />
        {loading ? <ActivityIndicator size="small" color={COLORS.findBright} /> : null}
        {query ? (
          <Pressable hitSlop={10} onPress={() => setQuery('')}>
            <Feather name="x" size={14} color={COLORS.icon} />
          </Pressable>
        ) : null}
      </View>

      {active && results.length > 0 ? (
        <View style={styles.list}>
          {results.map((r) => (
            <Pressable key={r.placeId} style={styles.row} onPress={() => pick(r)}>
              <Feather name="map-pin" size={12} color={COLORS.findBright} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.primary}>{r.primary}</Text>
                <Text numberOfLines={1} style={styles.secondary}>{r.secondary}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : active && error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
  },
  input: { flex: 1, color: '#F2F2F2', fontFamily: FONTS.regular, fontSize: 12, padding: 0 },
  list: { marginTop: 8, borderRadius: 13, backgroundColor: COLORS.tile, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  primary: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11 },
  secondary: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, marginTop: 1 },
  error: { marginTop: 8, color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10 },
});
