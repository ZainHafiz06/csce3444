import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import StateMessage from '../components/StateMessage';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { cancelRequest, getExactAddress, respondToRequest, watchRequests } from '../services/crashLinkService';
import { FinderClaim, watchClaims } from '../services/finderService';
import { relativeTime } from '../data/time';
import { CrashRequest } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Messages'>;

/** Inbox: stay requests you received/sent, and replies to your Finder reports. */
export default function MessagesScreen(_: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const [received, setReceived] = useState<CrashRequest[] | null>(null);
  const [sent, setSent] = useState<CrashRequest[] | null>(null);
  const [claims, setClaims] = useState<FinderClaim[] | null>(null);
  const [addresses, setAddresses] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    const offs = [
      watchRequests(user.uid, 'host', setReceived),
      watchRequests(user.uid, 'guest', setSent),
      watchClaims(user.uid, setClaims),
    ];
    return () => offs.forEach((off) => off());
  }, [user]);

  // Accepted guests can read the private address.
  useEffect(() => {
    (sent ?? [])
      .filter((r) => r.status === 'accepted' && !addresses[r.listingId])
      .forEach((r) =>
        getExactAddress(r.listingId).then((addr) => addr && setAddresses((prev) => ({ ...prev, [r.listingId]: addr }))),
      );
  }, [sent, addresses]);

  const empty = received?.length === 0 && sent?.length === 0 && claims?.length === 0;

  return (
    <FindShell title="messages." mode="find" activeTab="messages" hideMenu {...nav}>
      {!received || !sent || !claims ? <StateMessage loading /> : null}
      {empty ? <StateMessage empty="nothing yet. requests and replies show up here." /> : null}

      {received && received.length > 0 ? (
        <>
          <SectionHeader first>stay requests:</SectionHeader>
          <View style={styles.list}>
            {received.map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={styles.title}>{r.guestName} → {r.listingTitle}</Text>
                <Text style={styles.meta}>{relativeTime(r.createdAt)} • {r.status}</Text>
                {r.status === 'pending' ? (
                  <View style={styles.row}>
                    <Pressable style={[styles.btn, styles.btnPrimary]} onPress={() => respondToRequest(r.id, 'accepted')}>
                      <Text style={styles.btnPrimaryText}>accept</Text>
                    </Pressable>
                    <Pressable style={styles.btn} onPress={() => respondToRequest(r.id, 'declined')}>
                      <Text style={styles.btnText}>decline</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {sent && sent.length > 0 ? (
        <>
          <SectionHeader first={!received?.length}>your requests:</SectionHeader>
          <View style={styles.list}>
            {sent.map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={styles.title}>{r.listingTitle}</Text>
                <Text style={styles.meta}>host: {r.hostName} • {r.status}</Text>
                {r.status === 'accepted' && addresses[r.listingId] ? (
                  <Text style={styles.address}>address: {addresses[r.listingId]}</Text>
                ) : null}
                {r.status === 'pending' ? (
                  <Pressable style={[styles.btn, { marginTop: 10 }]} onPress={() => cancelRequest(r.id)}>
                    <Text style={styles.btnText}>cancel request</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {claims && claims.length > 0 ? (
        <>
          <SectionHeader first={!received?.length && !sent?.length}>lost & found replies:</SectionHeader>
          <View style={styles.list}>
            {claims.map((c) => (
              <View key={c.id} style={styles.card}>
                <Text style={styles.title}>{c.claimantName} • {c.itemTitle}</Text>
                <Text style={styles.body}>{c.message}</Text>
                <Text style={styles.meta}>{relativeTime(c.createdAt)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </FindShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { borderRadius: 13, backgroundColor: COLORS.tile, padding: 13 },
  title: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11 },
  meta: { marginTop: 3, color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9 },
  body: { marginTop: 6, color: '#CFCFCF', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 16 },
  address: { marginTop: 8, color: COLORS.findBright, fontFamily: FONTS.regular, fontSize: 10 },
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, height: 32, borderRadius: 10, backgroundColor: COLORS.track, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: '#FFFFFF' },
  btnText: { color: '#CFCFCF', fontFamily: FONTS.medium, fontSize: 10 },
  btnPrimaryText: { color: '#0F0F0F', fontFamily: FONTS.semibold, fontSize: 10 },
});
