import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';
import { useAuth } from '../auth/AuthContext';
import NiteLogo from '../components/NiteLogo';
import RadialGlow from '../components/RadialGlow';

type Props = NativeStackScreenProps<RootStackParamList, 'Loader'>;

/**
 * Branding only, while the app boots. Waits for Firebase to restore the
 * persisted session, then routes: verified -> HomeFind, signed in but
 * unverified -> VerifyEmail, otherwise Welcome. Keep it minimal.
 */
export default function LoaderScreen({ navigation }: Props) {
  const { status } = useAuth();
  const [minElapsed, setMinElapsed] = useState(false);
  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.96));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, damping: 12, stiffness: 80, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => setMinElapsed(true), 1250);
    return () => clearTimeout(timer);
  }, [opacity, scale]);

  useEffect(() => {
    if (!minElapsed || status === 'loading') return;
    navigation.replace(status === 'ready' ? 'HomeFind' : status === 'unverified' ? 'VerifyEmail' : 'Welcome');
  }, [minElapsed, status, navigation]);

  return (
    <View style={styles.root}>
      <RadialGlow size={320} intensity={0.14} />
      <Animated.View style={{ opacity, transform: [{ scale }] }}>
        <NiteLogo width={130} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
});
