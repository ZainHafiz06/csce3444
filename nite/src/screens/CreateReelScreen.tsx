import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/types';
import { COLORS, FONTS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import { NiteEvent } from '../types';
import { watchMyEvents } from '../services/planService';
import { MAX_REEL_BYTES, MAX_REEL_SECONDS, uploadReel } from '../services/reelService';
import { friendlyError } from '../lib/api';
import StateMessage from '../components/StateMessage';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateReel'>;
type Picked = { uri: string; mimeType?: string };

/** Step 2 of posting: preview full-screen, write a caption, optionally tag an event, share. */
function Composer({ video, onBack, onDone }: { video: Picked; onBack: () => void; onDone: () => void }) {
  const { user, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(video.uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  const [caption, setCaption] = useState('');
  const [events, setEvents] = useState<NiteEvent[]>([]);
  const [tagged, setTagged] = useState<NiteEvent | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => (user ? watchMyEvents(user.uid, setEvents) : undefined), [user]);

  const share = async () => {
    if (!user || progress !== null) return;
    setError(null);
    setProgress(0);
    try {
      await uploadReel({
        uid: user.uid,
        hostName: profile?.displayName || user.displayName || 'someone',
        videoUri: video.uri,
        mimeType: video.mimeType,
        caption,
        event: tagged ? { id: tagged.id, title: tagged.title } : undefined,
        onProgress: setProgress,
      });
      onDone();
    } catch (e) {
      setProgress(null);
      setError(friendlyError(e, 'Could not post your reel. Check your connection and try again.'));
    }
  };

  const uploading = progress !== null;

  return (
    <View style={styles.root}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
      <View style={styles.dim} pointerEvents="none" />

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onBack} hitSlop={10} disabled={uploading}>
          <Feather name="x" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.topTitle}>new reel</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.bottomWrap}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <TextInput
            style={styles.caption}
            placeholder="write a caption…"
            placeholderTextColor={COLORS.subheader}
            value={caption}
            onChangeText={setCaption}
            maxLength={300}
            multiline
            editable={!uploading}
          />

          {events.length > 0 ? (
            <>
              <Text style={styles.label}>tag your event</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {events.map((e) => {
                  const on = tagged?.id === e.id;
                  return (
                    <Pressable key={e.id} style={[styles.chip, on && styles.chipOn]} onPress={() => setTagged(on ? null : e)} disabled={uploading}>
                      <Text style={[styles.chipText, on && { color: COLORS.findBright }]} numberOfLines={1}>{e.title}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {error ? <StateMessage error={error} /> : null}

          <Pressable style={[styles.share, uploading && { opacity: 0.7 }]} onPress={share} disabled={uploading}>
            {uploading ? <View style={[styles.progress, { width: `${Math.round((progress ?? 0) * 100)}%` }]} /> : null}
            <Text style={styles.shareText}>{uploading ? `sharing… ${Math.round((progress ?? 0) * 100)}%` : 'share'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export default function CreateReelScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [video, setVideo] = useState<Picked | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = (res: ImagePicker.ImagePickerResult) => {
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > MAX_REEL_BYTES) {
      setError(`That video is too large. Keep reels under ${Math.round(MAX_REEL_BYTES / 1024 / 1024)} MB.`);
      return;
    }
    if (a.duration && a.duration > (MAX_REEL_SECONDS + 1) * 1000) {
      setError(`Reels can be up to ${MAX_REEL_SECONDS} seconds.`);
      return;
    }
    setError(null);
    setVideo({ uri: a.uri, mimeType: a.mimeType });
  };

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'],
    videoMaxDuration: MAX_REEL_SECONDS,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    allowsEditing: true,
  };

  const library = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setError('Allow photo access in Settings to choose a video.');
    handle(await ImagePicker.launchImageLibraryAsync(options));
  };

  const camera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError('Allow camera access in Settings to record a reel.');
    try {
      handle(await ImagePicker.launchCameraAsync(options));
    } catch {
      setError('The camera isn’t available here. Choose a video from your library instead.');
    }
  };

  if (video) {
    return <Composer video={video} onBack={() => setVideo(null)} onDone={() => navigation.replace('Reels')} />;
  }

  return (
    <View style={[styles.pickRoot, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <Feather name="x" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.topTitle}>new reel</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.pickBody}>
        <View style={styles.pickIcon}>
          <Feather name="film" size={34} color={COLORS.findBright} />
        </View>
        <Text style={styles.pickTitle}>show off the night.</Text>
        <Text style={styles.pickSub}>Post a clip up to {MAX_REEL_SECONDS} seconds. Tag your event so people can find it.</Text>
        {error ? <StateMessage error={error} /> : null}
      </View>

      <View style={styles.pickActions}>
        <Pressable style={styles.primary} onPress={camera}>
          <Feather name="video" size={18} color="#0C0C0C" />
          <Text style={styles.primaryText}>record</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={library}>
          <Feather name="image" size={18} color="#FFFFFF" />
          <Text style={styles.secondaryText}>choose from library</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.18)' },
  topBar: { paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topTitle: { color: '#FFFFFF', fontFamily: FONTS.semibold, fontSize: 15 },
  bottomWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { paddingHorizontal: 20, paddingTop: 16, gap: 12, backgroundColor: 'rgba(12,12,12,0.88)', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  caption: {
    minHeight: 48,
    maxHeight: 96,
    color: '#FFFFFF',
    fontFamily: FONTS.regular,
    fontSize: 13,
    padding: 13,
    borderRadius: 14,
    backgroundColor: COLORS.field,
    textAlignVertical: 'top',
  },
  label: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 10 },
  chips: { gap: 8, paddingRight: 8 },
  chip: { maxWidth: 190, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 12, backgroundColor: '#242424', borderWidth: 1, borderColor: 'transparent' },
  chipOn: { backgroundColor: COLORS.findTile, borderColor: COLORS.find },
  chipText: { color: '#E6E6E6', fontFamily: FONTS.medium, fontSize: 11 },
  share: { height: 48, borderRadius: 24, backgroundColor: COLORS.find, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  progress: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: COLORS.findBright, opacity: 0.45 },
  shareText: { color: '#FFFFFF', fontFamily: FONTS.semibold, fontSize: 13 },

  pickRoot: { flex: 1, backgroundColor: COLORS.background },
  pickBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 44, gap: 12 },
  pickIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.findTile, borderWidth: 1, borderColor: COLORS.find, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  pickTitle: { color: COLORS.title, fontFamily: FONTS.regular, fontSize: 26, letterSpacing: -1 },
  pickSub: { color: COLORS.subheader, fontFamily: FONTS.regular, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  pickActions: { paddingHorizontal: 28, gap: 12 },
  primary: { height: 52, borderRadius: 26, backgroundColor: '#FFFFFF', flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#0C0C0C', fontFamily: FONTS.semibold, fontSize: 14 },
  secondary: { height: 52, borderRadius: 26, backgroundColor: '#1E1E1E', flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#FFFFFF', fontFamily: FONTS.medium, fontSize: 14 },
});
