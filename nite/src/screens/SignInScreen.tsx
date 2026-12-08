import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { COLORS, FONTS, LAYOUT, TYPE } from '../theme';
import { isValidEmail } from '../data/validation';
import NiteLogo from '../components/NiteLogo';
import PlanetGlow from '../components/PlanetGlow';
import AuthChrome from '../components/AuthChrome';
import AuthField from '../components/AuthField';
import PrimaryButton from '../components/PrimaryButton';
import SocialButtons, { SocialDivider } from '../components/SocialButtons';
import { useAuth } from '../auth/AuthContext';
import { friendlyError } from '../lib/api';

type Props = NativeStackScreenProps<RootStackParamList, 'SignIn'>;

export default function SignInScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { signIn, resetPassword, pendingMfa, completeMfa, cancelMfa } = useAuth();
  const [code, setCode] = useState('');

  const forgot = async () => {
    if (!isValidEmail(email)) return setError('Enter your email above, then tap reset.');
    try {
      await resetPassword(email);
      setError(null);
      setNotice('Check your inbox for a reset link.');
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  const submit = async () => {
    // No .edu restriction — any valid address signs in.
    if (!isValidEmail(email)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      // The root navigator reacts to the auth state and routes onward.
      await signIn(email, password);
    } catch (e) {
      setError(friendlyError(e, 'Could not sign in. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    if (code.length !== 6) return;
    setError(null);
    setBusy(true);
    try {
      await completeMfa(code);
    } catch (e) {
      setError(friendlyError(e, 'That code didn’t work. Try again.'));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <PlanetGlow placement="auth" />
      <AuthChrome onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <NiteLogo width={80} style={{ alignSelf: 'flex-start' }} />
        <Text style={styles.title}>{pendingMfa ? 'two-step\nverification.' : 'welcome back.'}</Text>
        <Text style={styles.sub}>
          {pendingMfa
            ? 'enter the 6-digit code from your\nauthenticator app.'
            : 'sign in to keep your night, campus,\nand plans connected.'}
        </Text>

        {pendingMfa ? (
          <>
            <View style={styles.fields}>
              <AuthField
                icon="shield"
                placeholder="6-digit code"
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
              />
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton label={busy ? 'checking…' : 'verify'} onPress={verifyCode} disabled={busy || code.length !== 6} style={styles.button} />
            <Pressable onPress={() => { cancelMfa(); setCode(''); setError(null); }}>
              <Text style={styles.switch}>wrong account? <Text style={styles.link}>start over</Text></Text>
            </Pressable>
          </>
        ) : (
          <>

        <View style={styles.fields}>
          <AuthField
            icon="mail"
            placeholder="email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <AuthField
            icon="lock"
            placeholder="password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <PrimaryButton label={busy ? 'signing in…' : 'sign in'} onPress={submit} disabled={busy} style={styles.button} />

        <Pressable onPress={forgot}>
          <Text style={styles.switch}>forgot password? <Text style={styles.link}>reset</Text></Text>
        </Pressable>

        <Pressable onPress={() => navigation.navigate('CreateAccount')}>
          <Text style={styles.switch}>new here? <Text style={styles.link}>create account</Text></Text>
        </Pressable>

        <SocialDivider />
        <SocialButtons onError={setError} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: LAYOUT.authHorizontal, paddingTop: 161, paddingBottom: 60 },
  title: { ...TYPE.authTitle, marginTop: 31, color: COLORS.title },
  sub: { ...TYPE.authSub, marginTop: 8, color: '#9A9A9A' },
  fields: { marginTop: 21, gap: 11 },
  error: { marginTop: 14, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  notice: { marginTop: 14, color: '#C47BFF', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  button: { marginTop: 24 },
  switch: { marginTop: 18, textAlign: 'center', color: '#8E8E8E', fontFamily: FONTS.regular, fontSize: 10.5 },
  link: { color: '#C47BFF', textDecorationLine: 'underline' },
});
