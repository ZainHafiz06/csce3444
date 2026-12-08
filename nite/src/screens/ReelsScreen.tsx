import React, { useCallback, useEffect, useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, ViewToken } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import BottomNav from '../components/BottomNav';
import ReelItem from '../components/ReelItem';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { Reel } from '../types';
import { deleteReel, reportReel, watchReels } from '../services/reelService';
import { friendlyError } from '../lib/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Reels'>;

/** Instagram-style reels feed: one full-screen video per page, swipe up for the next. */
export default function ReelsScreen({ navigation }: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focused, setFocused] = useState(true);

  useEffect(() => watchReels(setReels, (e) => setError(friendlyError(e, 'Could not load reels.'))), []);

  // Stop playback while another screen (an event, the composer) is on top.
  useEffect(() => {
    const a = navigation.addListener('focus', () => setFocused(true));
    const b = navigation.addListener('blur', () => setFocused(false));
    return () => {
      a();
      b();
    };
  }, [navigation]);

  // FlatList requires these two props to keep the same identity across renders.
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems[0]?.item as Reel | undefined;
    if (first) setActiveId(first.id);
  });
  const [viewability] = useState({ itemVisiblePercentThreshold: 80 });

  const confirmDelete = useCallback((reel: Reel) => {
    Alert.alert('Delete this reel?', 'It will be removed for everyone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteReel(reel.id).catch((e) => Alert.alert('Could not delete', friendlyError(e))),
      },
    ]);
  }, []);

  const onMore = useCallback(
    (reel: Reel) => {
      if (!user) return;
      const mine = reel.hostId === user.uid;
      const label = mine ? 'Delete reel' : 'Report reel';
      const run = () =>
        mine
          ? confirmDelete(reel)
          : reportReel(user.uid, reel.id).then(() => Alert.alert('Thanks', 'We’ll review this reel.')).catch((e) => Alert.alert('Could not report', friendlyError(e)));
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions({ options: ['Cancel', label], cancelButtonIndex: 0, destructiveButtonIndex: 1 }, (i) => i === 1 && run());
      } else {
        Alert.alert(label, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: 'destructive', onPress: run }]);
      }
    },
    [user, confirmDelete],
  );

  const current = activeId ?? reels?.[0]?.id ?? null;

  return (
    <View style={styles.root}>
      {reels && reels.length > 0 && user ? (
        <FlatList
          data={reels}
          keyExtractor={(r) => r.id}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          windowSize={3}
          maxToRenderPerBatch={2}
          initialNumToRender={1}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewability}
          renderItem={({ item }) => (
            <ReelItem
              reel={item}
              height={height}
              active={focused && item.id === current}
              uid={user.uid}
              onOpenEvent={(eventId) => navigation.navigate('EventDetail', { eventId })}
              onMore={onMore}
            />
          )}
        />
      ) : (
        <View style={styles.empty}>
          <Feather name="film" size={34} color={COLORS.icon} />
          <Text style={styles.emptyTitle}>{reels === null && !error ? 'loading reels…' : error ?? 'no reels yet.'}</Text>
          {reels && reels.length === 0 ? (
            <>
              <Text style={styles.emptySub}>Be the first — film a quick clip of your event.</Text>
              <Pressable style={styles.cta} onPress={nav.onCreate}>
                <Text style={styles.ctaText}>post a reel</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      )}

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Text style={styles.title}>reels</Text>
        <Pressable onPress={nav.onCreate} hitSlop={10} accessibilityLabel="Post a reel">
          <Feather name="camera" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      <BottomNav active="reels" onSelect={nav.onSelectTab} onCreate={nav.onCreate} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#FFFFFF', fontFamily: FONTS.semibold, fontSize: 22, letterSpacing: -0.6 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 40 },
  emptyTitle: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 14, textAlign: 'center' },
  emptySub: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 11, textAlign: 'center' },
  cta: { marginTop: 6, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 14, backgroundColor: COLORS.find },
  ctaText: { color: '#FFFFFF', fontFamily: FONTS.medium, fontSize: 12 },
});
