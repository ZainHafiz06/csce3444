import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import FormModal from './FormModal';
import PlainInput from './PlainInput';
import PrimaryButton from './PrimaryButton';
import { COLORS, FONTS } from '../theme';
import { TrustedContact } from '../types';
import { addContact, removeContact } from '../services/tripService';

type Props = {
  visible: boolean;
  onClose: () => void;
  uid: string;
  contacts: TrustedContact[];
};

const MAX_CONTACTS = 5;

/** Trusted contacts are alerted by SMS if a check-in timer expires. */
export default function ContactsModal({ visible, onClose, uid, contacts }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await addContact(uid, name, phone);
      setName('');
      setPhone('');
    } catch (e) {
      setError((e as Error).message || 'Could not add contact.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal visible={visible} title="trusted contacts" onClose={onClose}>
      <View style={styles.list}>
        {contacts.length === 0 ? <Text style={styles.body}>No contacts yet.</Text> : null}
        {contacts.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.phone}>{c.phone}</Text>
            </View>
            <Pressable hitSlop={10} onPress={() => removeContact(uid, c.id)}>
              <Feather name="trash-2" size={15} color={COLORS.icon} />
            </Pressable>
          </View>
        ))}
      </View>

      {contacts.length < MAX_CONTACTS ? (
        <View style={styles.form}>
          <PlainInput placeholder="name" value={name} onChangeText={setName} />
          <PlainInput placeholder="mobile number" value={phone} onChangeText={setPhone} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton label="add contact" disabled={busy || !name.trim() || !phone.trim()} onPress={add} />
        </View>
      ) : (
        <Text style={styles.body}>You can add up to {MAX_CONTACTS} contacts.</Text>
      )}
      <Text style={[styles.body, { marginTop: 12 }]}>
        Contacts only hear from nite if you start a check-in or share a trip, and they never see your account.
      </Text>
    </FormModal>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.tile, borderRadius: 12, padding: 12 },
  name: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 11.5 },
  phone: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 9.5, marginTop: 1 },
  form: { gap: 10 },
  body: { color: '#A5A5A5', fontFamily: FONTS.regular, fontSize: 10.5, lineHeight: 16 },
  error: { color: '#E0708A', fontFamily: FONTS.regular, fontSize: 10 },
});
