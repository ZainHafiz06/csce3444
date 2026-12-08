import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FEATURE_HEADERS, RootStackParamList } from '../navigation/types';
import { useShellNav } from '../navigation/useShellNav';
import FindShell from '../components/FindShell';
import SectionHeader from '../components/SectionHeader';
import GhostPostCard from '../components/GhostPostCard';
import StateMessage from '../components/StateMessage';
import FormModal from '../components/FormModal';
import PlainInput from '../components/PlainInput';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../auth/AuthContext';
import { createPost, deletePost, reportContent, watchPosts } from '../services/ghostService';
import { friendlyError } from '../lib/api';
import { GhostPost } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Ghost'>;

/** An ephemeral nearby feed — posts expire after 24 h, never a permanent profile feed. */
export default function GhostScreen(_: Props) {
  const nav = useShellNav();
  const { user } = useAuth();
  const [posts, setPosts] = useState<GhostPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(
    () =>
      watchPosts(
        (p) => {
          setPosts(p);
          setError(null);
        },
        () => setError('Could not load posts. Check your connection.'),
      ),
    [],
  );

  const submit = async () => {
    if (!user || !text.trim() || posting) return;
    setPosting(true);
    setFormError(null);
    try {
      await createPost(user.uid, text, location);
      setText('');
      setLocation('');
      setComposerOpen(false);
    } catch (e) {
      setFormError(friendlyError(e));
    } finally {
      setPosting(false);
    }
  };

  const onLongPress = (post: GhostPost) => {
    if (!user) return;
    if (post.authorId === user.uid) {
      Alert.alert('Delete post?', 'This removes it for everyone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deletePost(post.id).catch(() => undefined) },
      ]);
    } else {
      Alert.alert('Report post?', 'Tell us why this post should be reviewed.', [
        { text: 'Cancel', style: 'cancel' },
        ...(['Harassment', 'Threats or danger', 'Spam', 'Other'] as const).map((reason) => ({
          text: reason,
          onPress: () => reportContent({ uid: user.uid, kind: 'ghost', targetId: post.id, reason }).catch(() => undefined),
        })),
      ]);
    }
  };

  return (
    <FindShell
      title={FEATURE_HEADERS.Ghost}
      mode="find"
      activeFeature="Ghost"
      {...nav}
      headerAction={{ label: 'new post', onPress: () => setComposerOpen(true) }}
    >
      <SectionHeader first>nearby right now:</SectionHeader>
      {!posts || error || posts.length === 0 ? (
        <StateMessage loading={!posts && !error} error={error} empty="nothing nearby yet." />
      ) : (
        <View style={styles.feed}>
          {posts.map((post) => <GhostPostCard key={post.id} post={post} onLongPress={() => onLongPress(post)} />)}
        </View>
      )}

      <FormModal visible={composerOpen} title="new ghost post" onClose={() => setComposerOpen(false)}>
        <View style={styles.fields}>
          <PlainInput placeholder="what's happening nearby?" value={text} onChangeText={setText} multiline />
          <PlainInput placeholder="approximate location (optional)" value={location} onChangeText={setLocation} />
        </View>
        {formError ? <StateMessage error={formError} /> : null}
        <PrimaryButton label="post" onPress={submit} disabled={!text.trim() || posting} style={styles.submit} />
      </FormModal>
    </FindShell>
  );
}

const styles = StyleSheet.create({
  feed: { gap: 10 },
  fields: { gap: 11 },
  submit: { marginTop: 16 },
});
