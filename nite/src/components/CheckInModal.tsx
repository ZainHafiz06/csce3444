import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import FormModal from './FormModal';
import PrimaryButton from './PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { CheckIn, TrustedContact } from '../types';

type Props = {
  visible: boolean;
  onClose: () => void;
  active: CheckIn | null;
  contacts: TrustedContact[];
  onStart: (minutes: number) => Promise<void>;
  onSafe: () => Promise<void>;
  onAddContacts: () => void;
};

const OPTIONS = [15, 30, 60, 120];

export function formatCountdown(seconds: number) {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? m.toString().padStart(2, '0') : m.toString();
  return `${h ? `${h}:` : ''}${mm}:${sec.toString().padStart(2, '0')}`;
}

export function useCountdown(endsAtIso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAtIso) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [endsAtIso]);
  return endsAtIso ? Math.max(0, Math.round((new Date(endsAtIso).getTime() - now) / 1000)) : null;
}

/**
 * A real dead-man's switch: if the timer ends without "I'm safe", the
 * checkInWatcher Cloud Function texts and pushes every trusted contact.
 */
export default function CheckInModal({ visible, onClose, active, contacts, onStart, onSafe, onAddContacts }: Props) {
  const left = useCountdown(active?.endsAt ?? null);
  const [busy, setBusy] = useState(false);
  const [minutes, setMinutes] = useState(30);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal visible={visible} title="check-in timer" onClose={onClose}>
      {active ? (
        <>
          <Text style={styles.countdown}>{formatCountdown(left ?? 0)}</Text>
          <Text style={styles.body}>
            If this reaches zero and you haven’t marked yourself safe, your {contacts.length} trusted contact
            {contacts.length === 1 ? '' : 's'} will be alerted with your last known location.
          </Text>
          <PrimaryButton label="i’m safe" disabled={busy} onPress={() => run(onSafe)} style={{ marginTop: 10 }} />
        </>
      ) : contacts.length === 0 ? (
        <>
          <Text style={styles.body}>Add at least one trusted contact so someone is alerted if you don’t check in.</Text>
          <PrimaryButton label="add trusted contact" onPress={onAddContacts} style={{ marginTop: 10 }} />
        </>
      ) : (
        <>
          <Text style={styles.body}>How long until you’ll be somewhere safe?</Text>
          <View style={styles.options}>
            {OPTIONS.map((m) => (
              <Text key={m} onPress={() => setMinutes(m)} style={[styles.option, minutes === m && styles.optionOn]}>
                {m < 60 ? `${m} min` : `${m / 60} hr`}
              </Text>
            ))}
          </View>
          <PrimaryButton label="start timer" disabled={busy} onPress={() => run(() => onStart(minutes))} style={{ marginTop: 14 }} />
        </>
      )}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  countdown: { color: COLORS.title, fontFamily: FONTS.semibold, fontSize: 36, textAlign: 'center', marginBottom: 12 },
  body: { color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 16 },
  options: { flexDirection: 'row', gap: 8, marginTop: 14 },
  option: {
    flex: 1,
    textAlign: 'center',
    overflow: 'hidden',
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.tile,
    color: '#CFCFCF',
    fontFamily: FONTS.regular,
    fontSize: 10.5,
  },
  optionOn: { backgroundColor: COLORS.findTile, color: COLORS.findBright, borderWidth: 1, borderColor: COLORS.find },
});
