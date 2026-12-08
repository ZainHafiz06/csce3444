import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Constants from 'expo-constants';
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import { COLORS, FONTS } from '../theme';
import { ENV } from '../config/env';
import { useAuth } from '../auth/AuthContext';
import { friendlyError } from '../lib/api';
import TotpSetupModal from '../components/TotpSetupModal';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export default function SettingsScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user, signOut, deleteAccount, enrolledFactors, removeFactor } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [totpOpen, setTotpOpen] = useState(false);
  const factor = enrolledFactors[0];

  const confirmTurnOff = () =>
    Alert.alert('Turn off two-step verification?', 'Your account will be protected by your sign-in method alone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn off',
        style: 'destructive',
        onPress: () => removeFactor(factor).catch((e) => setError(friendlyError(e, 'Could not turn it off. Sign in again and retry.'))),
      },
    ]);

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently removes your profile, posts, listings and contacts. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount();
            } catch (e) {
              setError(friendlyError(e, 'Could not delete your account.'));
            }
          },
        },
      ],
    );

  return (
    <FindShell title="settings." mode="find" activeTab="profile" hideMenu {...nav}>
      <SectionHeader first>account:</SectionHeader>
      <View style={styles.group}>
        <Row icon="user" label="Profile" sub={user?.email ?? ''} onPress={() => navigation.navigate('Profile')} />
        <Row
          icon="shield"
          label="Two-step verification"
          sub={factor ? 'On — authenticator app' : 'Off — add an authenticator app'}
          onPress={() => (factor ? confirmTurnOff() : setTotpOpen(true))}
        />
        <Row icon="bell" label="Notification settings" onPress={() => Linking.openSettings()} />
        <Row icon="map-pin" label="Location permissions" onPress={() => Linking.openSettings()} />
      </View>

      <SectionHeader>about:</SectionHeader>
      <View style={styles.group}>
        <Row icon="file-text" label="Terms of Service" onPress={() => Linking.openURL(ENV.termsUrl)} />
        <Row icon="lock" label="Privacy Policy" onPress={() => Linking.openURL(ENV.privacyUrl)} />
        <Row icon="mail" label="Contact support" onPress={() => Linking.openURL(`mailto:${ENV.supportEmail}`)} />
      </View>

      <SectionHeader>session:</SectionHeader>
      <View style={styles.group}>
        <Row icon="log-out" label="Sign out" onPress={() => signOut()} />
        <Row icon="trash-2" label="Delete account" danger onPress={confirmDelete} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TotpSetupModal visible={totpOpen} onClose={() => setTotpOpen(false)} onDone={() => setTotpOpen(false)} />
      <Text style={styles.version}>nite {Constants.expoConfig?.version ?? ''}</Text>
    </FindShell>
  );
}

function Row({
  icon,
  label,
  sub,
  onPress,
  danger,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Feather name={icon} size={15} color={danger ? '#E0708A' : COLORS.icon} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, danger && { color: '#E0708A' }]}>{label}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      <Feather name="chevron-right" size={14} color={COLORS.track} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: 13, backgroundColor: COLORS.tile, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  label: { color: '#E6E6E6', fontFamily: FONTS.regular, fontSize: 11 },
  sub: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, marginTop: 1 },
  error: { marginTop: 12, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10 },
  version: { marginTop: 22, textAlign: 'center', color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9 },
});
