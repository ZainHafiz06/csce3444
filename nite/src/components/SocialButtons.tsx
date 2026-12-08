import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AntDesign, FontAwesome5 } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { discordEnabled, googleEnabled } from '../auth/sso';
import { friendlyError } from '../lib/api';

/**
 * "or continue with" row from the approved reference: Apple · Google · Discord.
 * Apple needs a paid Apple Developer membership, so for now it just says so.
 */
export default function SocialButtons({ onError }: { onError: (message: string | null) => void }) {
  const { signInWithGoogle, signInWithDiscord } = useAuth();
  const [busy, setBusy] = useState<'google' | 'discord' | null>(null);

  const run = async (which: 'google' | 'discord', fn: () => Promise<void>, enabled: boolean, name: string) => {
    if (!enabled) return onError(`${name} sign-in isn’t set up yet.`);
    onError(null);
    setBusy(which);
    try {
      await fn();
    } catch (e) {
      onError(friendlyError(e, `Could not sign in with ${name}.`));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.row}>
      <Pressable style={styles.btn} onPress={() => onError('Sign in with Apple isn’t available yet.')}>
        <AntDesign name="apple" size={21} color="#FFFFFF" />
      </Pressable>
      <Pressable style={styles.btn} disabled={!!busy} onPress={() => run('google', signInWithGoogle, googleEnabled, 'Google')}>
        {busy === 'google' ? <ActivityIndicator size="small" color="#FFFFFF" /> : <AntDesign name="google" size={19} color="#FFFFFF" />}
      </Pressable>
      <Pressable style={styles.btn} disabled={!!busy} onPress={() => run('discord', signInWithDiscord, discordEnabled, 'Discord')}>
        {busy === 'discord' ? <ActivityIndicator size="small" color="#FFFFFF" /> : <FontAwesome5 name="discord" size={19} color="#FFFFFF" />}
      </Pressable>
    </View>
  );
}

export function SocialDivider() {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.rule} />
      <Text style={styles.dividerText}>or continue with</Text>
      <View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginTop: 19, flexDirection: 'row', justifyContent: 'center', gap: 11.5 },
  btn: {
    width: 65,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.field,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: { marginTop: 25, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rule: { flex: 1, height: 1, backgroundColor: '#2A2A2A' },
  dividerText: { color: '#8E8E8E', fontFamily: FONTS.regular, fontSize: 11 },
});
