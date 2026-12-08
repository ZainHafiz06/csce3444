import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { COLORS, FONTS, LAYOUT, TYPE } from '../theme';
import NiteLogo from '../components/NiteLogo';
import PlanetGlow from '../components/PlanetGlow';
import AuthChrome from '../components/AuthChrome';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { friendlyError } from '../lib/api';

type Props = NativeStackScreenProps<RootStackParamList, 'VerifyEmail'>;

const RESEND_SECONDS = 60;
const POLL_MS = 4000;

/**
 * Email verification uses Firebase's built-in link (free, works for any address).
 * The screen watches for the tap: it re-checks the account every few seconds, and
 * the button checks on demand. Once verified the navigator moves on by itself.
 */
export default function VerifyEmailScreen(_: Props) {
  const { user, resendVerification, checkVerification, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    const timer = setInterval(() => {
      checkVerification().catch(() => undefined);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [checkVerification]);

  const check = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (!(await checkVerification())) setNotice('not verified yet — tap the link in the email first.');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (secondsLeft > 0) return;
    setSecondsLeft(RESEND_SECONDS);
    setError(null);
    setNotice(null);
    try {
      await resendVerification();
      setNotice('sent again. check spam if you don’t see it.');
    } catch (e) {
      setError(friendlyError(e, 'Could not resend the email.'));
    }
  };

  return (
    <View style={styles.root}>
      <PlanetGlow placement="auth" />
      <AuthChrome onBack={() => signOut()} step={2} />

      <View style={styles.content}>
        <NiteLogo width={80} style={{ alignSelf: 'flex-start' }} />
        <Text style={styles.title}>check your{'\n'}email.</Text>
        <Text style={styles.sub}>we sent a verification link to</Text>
        <Text style={styles.email}>{user?.email ?? ''}</Text>
        <Text style={styles.help}>tap the link, then come back here. this screen continues on its own.</Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <Text style={styles.resend}>
          didn’t get it?{'  '}
          <Text style={[styles.link, secondsLeft > 0 && styles.linkDisabled]} onPress={resend}>
            resend{secondsLeft > 0 ? ` (${secondsLeft}s)` : ''}
          </Text>
        </Text>
      </View>

      <View style={styles.bottom}>
        <PrimaryButton label={busy ? 'checking…' : 'i’ve verified'} disabled={busy} onPress={check} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { position: 'absolute', left: LAYOUT.authHorizontal, right: LAYOUT.authHorizontal, top: 161 },
  title: { ...TYPE.authTitle, marginTop: 32, color: COLORS.title },
  sub: { ...TYPE.authSub, marginTop: 13, lineHeight: 18, color: '#9A9A9A' },
  email: { ...TYPE.authSub, lineHeight: 18, color: COLORS.title },
  help: { marginTop: 22, color: '#8C8C8C', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 17 },
  error: { marginTop: 14, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  notice: { marginTop: 14, color: '#C47BFF', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  resend: { marginTop: 21, textAlign: 'center', color: '#8C8C8C', fontFamily: FONTS.regular, fontSize: 11 },
  link: { color: '#C47BFF', textDecorationLine: 'underline' },
  linkDisabled: { color: '#6E5C7C' },
  bottom: { position: 'absolute', left: LAYOUT.authHorizontal, right: LAYOUT.authHorizontal, bottom: 139 },
});
