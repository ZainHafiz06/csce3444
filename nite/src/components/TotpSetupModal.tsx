import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import FormModal from './FormModal';
import PlainInput from './PlainInput';
import PrimaryButton from './PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { TotpEnrollment, useAuth } from '../auth/AuthContext';
import { friendlyError } from '../lib/api';

type Props = { visible: boolean; onClose: () => void; onDone: () => void };

/** Authenticator-app (TOTP) setup: scan or tap the code, then confirm with a 6-digit code. */
export default function TotpSetupModal({ visible, onClose, onDone }: Props) {
  return (
    <FormModal visible={visible} title="two-step verification" onClose={onClose}>
      {/* Mounted only while open, so every opening starts a fresh enrollment. */}
      {visible ? <Body onDone={onDone} /> : null}
    </FormModal>
  );
}

function Body({ onDone }: { onDone: () => void }) {
  const { beginTotpEnrollment, finishTotpEnrollment } = useAuth();
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    beginTotpEnrollment()
      .then((e) => live && setEnrollment(e))
      .catch((e) => live && setError(friendlyError(e, 'Could not start setup.')));
    return () => {
      live = false;
    };
  }, [beginTotpEnrollment]);

  const confirm = async () => {
    if (!enrollment || code.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      await finishTotpEnrollment(enrollment, code);
      onDone();
    } catch (e) {
      setError(friendlyError(e, 'That code didn’t work. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!enrollment ? (
        error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={COLORS.findBright} />
      ) : (
        <View style={{ gap: 12 }}>
          <Text style={styles.body}>
            scan this with Google Authenticator, Authy, 1Password or any authenticator app. on this phone, tap “open in app”.
          </Text>
          <View style={styles.qr}>
            <QRCode value={enrollment.uri} size={150} backgroundColor="#FFFFFF" color="#0C0C0C" />
          </View>
          <Pressable onPress={() => Linking.openURL(enrollment.uri).catch(() => setError('No authenticator app found. Install one, or type the key below.'))}>
            <Text style={styles.link}>open in app</Text>
          </Pressable>
          <Text style={styles.key} selectable>{enrollment.key}</Text>
          <Text style={styles.hint}>can’t scan? type that key into your app.</Text>
          <PlainInput placeholder="6-digit code from the app" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton label={busy ? 'checking…' : 'turn on'} onPress={confirm} disabled={busy || code.length !== 6} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  body: { color: '#BDBDBD', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 16 },
  qr: { alignSelf: 'center', padding: 10, backgroundColor: '#FFFFFF', borderRadius: 12 },
  link: { color: '#C47BFF', fontFamily: FONTS.medium, fontSize: 11, textAlign: 'center', textDecorationLine: 'underline' },
  key: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11, textAlign: 'center', letterSpacing: 1 },
  hint: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9, textAlign: 'center' },
  error: { color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 15 },
});
