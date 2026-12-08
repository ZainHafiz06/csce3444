import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { FEATURE_HEADERS, RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import FinderItemCard from '../components/FinderItemCard';
import StateMessage from '../components/StateMessage';
import FormModal from '../components/FormModal';
import PlainInput from '../components/PlainInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS, FONTS, LAYOUT } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { createItem, resolveItem, sendClaim, watchItems } from '../services/finderService';
import { friendlyError } from '../lib/api';
import { FinderItem, FinderReportType } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Finder'>;

/** Campus lost and found — report, browse, and message the person who posted. */
export default function FinderScreen(_: Props) {
  const nav = useShellNav();
  const { user, profile } = useAuth();
  const [items, setItems] = useState<FinderItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [reportType, setReportType] = useState<FinderReportType | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [selected, setSelected] = useState<FinderItem | null>(null);
  const [claimText, setClaimText] = useState('');
  const [claimSent, setClaimSent] = useState(false);

  useEffect(
    () =>
      watchItems(
        (list) => {
          setItems(list);
          setError(null);
        },
        () => setError('Could not load reports. Check your connection.'),
      ),
    [],
  );

  const closeReport = () => setReportType(null);

  const submit = async () => {
    if (!user || !reportType || !title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await createItem(user.uid, { reportType, title, description, approximateLocation: location });
      setTitle('');
      setDescription('');
      setLocation('');
      closeReport();
    } catch (e) {
      setFormError(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
  };

  const mine = !!selected && selected.reporterId === user?.uid;

  const sendMessage = async () => {
    if (!user || !selected || !claimText.trim()) return;
    setSubmitting(true);
    try {
      await sendClaim({ item: selected, claimant: { uid: user.uid, name: profile?.displayName || 'A student' }, message: claimText });
      setClaimSent(true);
      setClaimText('');
    } catch (e) {
      setFormError(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
  };

  const closeDetail = () => {
    setSelected(null);
    setClaimSent(false);
    setClaimText('');
    setFormError(null);
  };

  return (
    <FindShell
      title={FEATURE_HEADERS.Finder}
      mode="find"
      activeFeature="Finder"
      {...nav}
      headerAction={{ label: 'report item', onPress: () => setReportType('lost') }}
    >
      <View style={styles.actions}>
        <Pressable style={styles.actionButton} onPress={() => setReportType('lost')}>
          <Feather name="alert-circle" size={13} color={COLORS.findBright} />
          <Text style={styles.actionText}>Report Lost Item</Text>
        </Pressable>
        <Pressable style={styles.actionButton} onPress={() => setReportType('found')}>
          <Feather name="check-circle" size={13} color={COLORS.plan} />
          <Text style={styles.actionText}>Report Found Item</Text>
        </Pressable>
      </View>

      <SectionHeader>recent reports:</SectionHeader>
      {!items || error || items.length === 0 ? (
        <StateMessage loading={!items && !error} error={error} empty="no nearby reports yet." />
      ) : (
        <View style={styles.feed}>
          {items.map((item) => <FinderItemCard key={item.id} item={item} onPress={() => setSelected(item)} />)}
        </View>
      )}

      <FormModal
        visible={!!reportType}
        title={reportType === 'lost' ? 'report lost item' : 'report found item'}
        onClose={closeReport}
      >
        <View style={styles.fields}>
          <PlainInput placeholder="item title" value={title} onChangeText={setTitle} />
          <PlainInput placeholder="description" value={description} onChangeText={setDescription} multiline />
          <PlainInput placeholder="approximate location (optional)" value={location} onChangeText={setLocation} />
        </View>
        {formError ? <StateMessage error={formError} /> : null}
        <PrimaryButton
          label="submit report"
          onPress={submit}
          disabled={!title.trim() || !description.trim() || submitting}
          style={styles.submit}
        />
      </FormModal>

      <FormModal visible={!!selected} title={selected?.title ?? ''} onClose={closeDetail}>
        {selected ? (
          <>
            <Text style={styles.detail}>{selected.description}</Text>
            {selected.approximateLocation ? <Text style={styles.detailMeta}>{selected.approximateLocation}</Text> : null}
            {mine ? (
              selected.status === 'open' ? (
                <PrimaryButton
                  label="mark as resolved"
                  onPress={async () => {
                    await resolveItem(selected.id).catch(() => undefined);
                    closeDetail();
                  }}
                  style={styles.submit}
                />
              ) : (
                <Text style={styles.detailMeta}>resolved.</Text>
              )
            ) : selected.status === 'resolved' ? (
              <Text style={styles.detailMeta}>this report has been resolved.</Text>
            ) : claimSent ? (
              <Text style={styles.sent}>sent — they’ll reply in your Messages.</Text>
            ) : (
              <>
                <View style={{ marginTop: 14 }}>
                  <PlainInput
                    placeholder={selected.reportType === 'lost' ? 'I found it — how can we meet?' : 'this is mine — describe it'}
                    value={claimText}
                    onChangeText={setClaimText}
                    multiline
                  />
                </View>
                {formError ? <StateMessage error={formError} /> : null}
                <PrimaryButton label="send message" onPress={sendMessage} disabled={!claimText.trim() || submitting} style={styles.submit} />
              </>
            )}
          </>
        ) : null}
      </FormModal>
    </FindShell>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, marginTop: LAYOUT.tilesToSection },
  actionButton: {
    flex: 1,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.tile,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 9.5 },
  feed: { gap: 10 },
  fields: { gap: 11 },
  submit: { marginTop: 16 },
  detail: { color: '#CFCFCF', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 17 },
  detailMeta: { marginTop: 8, color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10 },
  sent: { marginTop: 14, color: COLORS.findBright, fontFamily: FONTS.regular, fontSize: 11 },
});
