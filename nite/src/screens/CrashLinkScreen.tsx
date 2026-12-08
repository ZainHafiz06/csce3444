import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FEATURE_HEADERS, RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import CrashListingCard from '../components/CrashListingCard';
import StateMessage from '../components/StateMessage';
import FormModal from '../components/FormModal';
import PlainInput from '../components/PlainInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from '../hooks/useLocation';
import { createListing, watchListings } from '../services/crashLinkService';
import { haversineMeters } from '../lib/geo';
import { friendlyError } from '../lib/api';
import { CrashListing } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'CrashLink'>;

/** Public listings only ever show an approximate area — never an exact address. */
export default function CrashLinkScreen(_: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  const { coords } = useLocation();
  const [listings, setListings] = useState<CrashListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [area, setArea] = useState('');
  const [price, setPrice] = useState('');
  const [capacity, setCapacity] = useState('1');
  const [address, setAddress] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(
    () =>
      watchListings(
        (l) => {
          setListings(l);
          setError(null);
        },
        () => setError('Could not load stays. Check your connection.'),
      ),
    [],
  );

  const withDistance = useMemo(
    () =>
      (listings ?? []).map((l) => ({
        listing: l,
        meters: coords && l.approxLocation ? haversineMeters(coords, l.approxLocation) : null,
      })),
    [listings, coords],
  );
  const tonight = [...withDistance].sort((a, b) => (a.meters ?? 1e9) - (b.meters ?? 1e9));
  const popular = [...withDistance].sort((a, b) => b.listing.capacity - a.listing.capacity).slice(0, 4);

  const submit = async () => {
    if (!user) return;
    const cap = parseInt(capacity, 10);
    const dollars = price.trim() ? Number(price) : 0;
    if (!title.trim() || !area.trim()) return setFormError('Add a title and the general area.');
    if (!Number.isFinite(dollars) || dollars < 0 || dollars > 500) return setFormError('Enter a valid price (0 for free).');
    if (!Number.isInteger(cap) || cap < 1 || cap > 10) return setFormError('Spots must be 1–10.');
    setSaving(true);
    setFormError(null);
    try {
      await createListing(
        { uid: user.uid, name: profile?.displayName || 'Host' },
        { title, description, approximateArea: area, priceDollars: dollars, capacity: cap, location: coords, exactAddress: address },
      );
      setComposerOpen(false);
      setTitle('');
      setDescription('');
      setArea('');
      setPrice('');
      setCapacity('1');
      setAddress('');
    } catch (e) {
      setFormError(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  const body = (rows: typeof tonight) => (
    <View style={styles.grid}>
      {rows.map(({ listing, meters }) => <CrashListingCard key={listing.id} listing={listing} distanceMeters={meters} />)}
    </View>
  );

  return (
    <FindShell
      title={FEATURE_HEADERS.CrashLink}
      mode="find"
      activeFeature="CrashLink"
      {...nav}
      headerAction={{ label: 'new listing', onPress: () => setComposerOpen(true) }}
    >
      <SectionHeader first>available tonight:</SectionHeader>
      {!listings || error || listings.length === 0 ? (
        <StateMessage loading={!listings && !error} error={error} empty="no stays available right now. tap + to host one." />
      ) : (
        body(tonight)
      )}

      {listings && listings.length > 0 ? (
        <>
          <SectionHeader>popular stays:</SectionHeader>
          {body(popular)}
        </>
      ) : null}

      <FormModal visible={composerOpen} title="host a stay" onClose={() => setComposerOpen(false)}>
        <View style={styles.fields}>
          <PlainInput placeholder="title (e.g. couch near campus)" value={title} onChangeText={setTitle} />
          <PlainInput placeholder="general area (e.g. Richardson)" value={area} onChangeText={setArea} />
          <PlainInput placeholder="description (optional)" value={description} onChangeText={setDescription} multiline />
          <View style={styles.pair}>
            <View style={{ flex: 1 }}><PlainInput placeholder="price $ (blank = free)" value={price} onChangeText={setPrice} /></View>
            <View style={{ flex: 1 }}><PlainInput placeholder="spots" value={capacity} onChangeText={setCapacity} /></View>
          </View>
          <PlainInput placeholder="exact address (private until you accept)" value={address} onChangeText={setAddress} />
        </View>
        <Text style={styles.hint}>
          The public listing shows only your general area. Your exact address is shared only with guests you accept.
        </Text>
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        <PrimaryButton label="publish listing" onPress={submit} disabled={saving} style={styles.submit} />
      </FormModal>
    </FindShell>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  fields: { gap: 11 },
  pair: { flexDirection: 'row', gap: 10 },
  hint: { marginTop: 10, color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9.5, lineHeight: 14 },
  error: { marginTop: 10, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10 },
  submit: { marginTop: 14 },
});
