import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CrashListing, CrashRequestStatus } from '../types';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { getMyRequest, requestStay } from '../services/crashLinkService';
import { formatDistance } from '../lib/geo';

type Props = {
  listing: CrashListing;
  /** Metres from the user, when location is available. */
  distanceMeters?: number | null;
};

export default function CrashListingCard({ listing, distanceMeters }: Props) {
  const { user, profile } = useAuth();
  const [status, setStatus] = useState<CrashRequestStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const mine = user?.uid === listing.hostId;

  useEffect(() => {
    if (!user || mine) return;
    let active = true;
    getMyRequest(listing.id, user.uid)
      .then((req) => active && setStatus(req && req.status !== 'cancelled' ? req.status : null))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [listing.id, user, mine]);

  const onRequestStay = async () => {
    if (!user || loading || status || mine || !listing.available) return;
    setLoading(true);
    try {
      const req = await requestStay(listing, { uid: user.uid, name: profile?.displayName || 'A student' });
      setStatus(req.status);
    } finally {
      setLoading(false);
    }
  };

  const buttonLabel = mine
    ? 'Your listing'
    : !listing.available
    ? 'Full'
    : status === 'pending'
    ? 'Pending'
    : status === 'accepted'
    ? 'Accepted'
    : status === 'declined'
    ? 'Declined'
    : 'Request Stay';
  const disabled = mine || !!status || !listing.available;

  return (
    <View style={styles.card}>
      <View style={styles.image}>
        <MaterialCommunityIcons name="bed-outline" size={22} color={COLORS.icon} />
      </View>

      <View style={styles.titleRow}>
        <Text numberOfLines={1} style={styles.title}>{listing.title}</Text>
        <Text style={styles.price}>{listing.isFree ? 'Free' : listing.price}</Text>
      </View>

      <Text style={styles.meta}>
        <Text style={styles.metaLabel}>Host: </Text>{listing.hostName}
        {listing.verifiedHost ? <Text style={styles.verified}>  • verified</Text> : null}
      </Text>
      <Text style={styles.meta}>
        {listing.approximateArea}
        {distanceMeters != null ? ` • ${formatDistance(distanceMeters)}` : ''}
      </Text>
      <Text style={styles.meta}>
        {listing.available ? `${listing.spotsRemaining} spot${listing.spotsRemaining === 1 ? '' : 's'} left` : 'No spots remaining'}
      </Text>

      <Pressable style={[styles.button, disabled && styles.buttonDisabled]} onPress={onRequestStay}>
        {loading ? <ActivityIndicator size="small" color="#0F0F0F" /> : <Text style={[styles.buttonText, disabled && styles.buttonTextDisabled]}>{buttonLabel}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%' },
  image: {
    width: '100%',
    aspectRatio: 2,
    borderRadius: 13,
    backgroundColor: COLORS.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { marginTop: 7, flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  title: { flex: 1, color: COLORS.title, fontFamily: FONTS.medium, fontSize: 10.5, lineHeight: 14 },
  price: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 10.5, lineHeight: 14 },
  meta: { color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 9, lineHeight: 13 },
  metaLabel: { color: COLORS.subheader },
  verified: { color: COLORS.plan },
  button: {
    marginTop: 8,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { backgroundColor: COLORS.tile },
  buttonText: { color: '#0F0F0F', fontFamily: FONTS.semibold, fontSize: 9.5 },
  buttonTextDisabled: { color: '#8E8E8E' },
});
