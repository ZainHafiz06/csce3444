import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { COLORS, FONTS, LAYOUT, TYPE } from '../theme';
import { isValidEmail, passwordProblem } from '../data/validation';
import NiteLogo from '../components/NiteLogo';
import PlanetGlow from '../components/PlanetGlow';
import AuthChrome from '../components/AuthChrome';
import AuthField from '../components/AuthField';
import PrimaryButton from '../components/PrimaryButton';
import SocialButtons, { SocialDivider } from '../components/SocialButtons';
import { useAuth } from '../auth/AuthContext';
import { friendlyError } from '../lib/api';
import { ENV } from '../config/env';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateAccount'>;

/** Field order follows ui_reference/create_acc.png and must not change. */
export default function CreateAccountScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [university, setUniversity] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { signUp } = useAuth();

  const submit = async () => {
    if (!name.trim()) return setError('Enter your full name.');
    // Any valid email is accepted — a .edu address is NOT required.
    if (!isValidEmail(email)) return setError('Enter a valid email address.');
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError('Passwords do not match.');
    if (!accepted) return setError('Please agree to the Terms of Service and Privacy Policy.');
    setError(null);
    setBusy(true);
    try {
      // Creates the account, writes users/{uid}, and emails Firebase's verification link.
      // The root navigator then moves to VerifyEmail on its own.
      await signUp({ name, email, password, university });
    } catch (e) {
      setError(friendlyError(e, 'Could not create your account. Try again.'));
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
      <AuthChrome onBack={() => navigation.goBack()} step={1} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <NiteLogo width={80} style={{ alignSelf: 'flex-start' }} />
        <Text style={styles.title}>create your{'\n'}account.</Text>
        <Text style={styles.sub}>join a more connected{'\n'}student experience.</Text>

        <View style={styles.fields}>
          <AuthField icon="user" placeholder="full name" value={name} onChangeText={setName} textContentType="name" />
          <AuthField
            icon="mail"
            placeholder="email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <AuthField icon="lock" placeholder="password" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" />
          <AuthField icon="lock" placeholder="confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" />
          <AuthField icon="university" placeholder="university" value={university} onChangeText={setUniversity} dropdown />
        </View>

        <Pressable style={styles.termsRow} onPress={() => setAccepted((v) => !v)}>
          <View style={[styles.checkbox, accepted && styles.checked]}>
            {accepted ? <Feather name="check" size={13} color={COLORS.background} /> : null}
          </View>
          <Text style={styles.terms}>
            I agree to the <Text style={styles.link} onPress={() => Linking.openURL(ENV.termsUrl)}>Terms of Service</Text>{'\n'}and <Text style={styles.link} onPress={() => Linking.openURL(ENV.privacyUrl)}>Privacy Policy</Text>.
          </Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PrimaryButton label={busy ? 'creating…' : 'create account'} onPress={submit} disabled={busy} style={styles.button} />

        <SocialDivider />
        <SocialButtons onError={setError} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: LAYOUT.authHorizontal, paddingTop: 112, paddingBottom: 60 },
  title: { ...TYPE.authTitle, marginTop: 31, color: COLORS.title },
  sub: { ...TYPE.authSub, marginTop: 8, color: '#9A9A9A' },
  fields: { marginTop: 21, gap: 11 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 22, gap: 12 },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#5A5A5A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  terms: { flex: 1, color: '#A0A0A0', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  link: { color: '#C47BFF', textDecorationLine: 'underline' },
  error: { marginTop: 14, color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10, lineHeight: 15 },
  button: { marginTop: 35 },
});
