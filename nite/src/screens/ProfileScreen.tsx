import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { doc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import PlainInput from '../components/PlainInput';
import PrimaryButton from '../components/PrimaryButton';
import StateMessage from '../components/StateMessage';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { db } from '../lib/firebase';
import { friendlyError } from '../lib/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export default function ProfileScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  // Drafts override the stored profile only once the user starts typing.
  const [nameDraft, setName] = useState<string | null>(null);
  const [universityDraft, setUniversity] = useState<string | null>(null);
  const name = nameDraft ?? profile?.displayName ?? '';
  const university = universityDraft ?? profile?.university ?? '';
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);


  const save = async () => {
    if (!user || !name.trim()) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await updateProfile(user, { displayName: name.trim() });
      await updateDoc(doc(db, 'users', user.uid), { displayName: name.trim(), university: university.trim() || null });
      setMessage('saved.');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FindShell title="your profile." mode="find" activeTab="profile" hideMenu {...nav}>
      <View style={styles.avatar}>
        <Text style={styles.initial}>{(name || user?.email || '?').charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.email}>{user?.email}</Text>

      <SectionHeader first>details:</SectionHeader>
      <View style={styles.fields}>
        <PlainInput placeholder="full name" value={name} onChangeText={setName} />
        <PlainInput placeholder="university (optional)" value={university} onChangeText={setUniversity} />
      </View>
      {error ? <StateMessage error={error} /> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}
      <PrimaryButton label={saving ? 'saving…' : 'save changes'} onPress={save} disabled={saving || !name.trim()} style={styles.save} />

      <Pressable style={styles.settings} onPress={() => navigation.navigate('Settings')}>
        <Feather name="settings" size={18} color={COLORS.icon} />
        <Text style={styles.settingsText}>settings</Text>
        <Feather name="chevron-right" size={18} color={COLORS.icon} />
      </Pressable>
    </FindShell>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.findTile,
    borderWidth: 1,
    borderColor: COLORS.find,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  initial: { color: COLORS.findBright, fontFamily: FONTS.medium, fontSize: 28 },
  email: { marginTop: 10, textAlign: 'center', color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10 },
  fields: { gap: 11 },
  ok: { marginTop: 10, color: COLORS.plan, fontFamily: FONTS.regular, fontSize: 10.5 },
  save: { marginTop: 16 },
  settings: {
    marginTop: 28,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: COLORS.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingsText: { flex: 1, color: COLORS.title, fontFamily: FONTS.medium, fontSize: 12 },
});
