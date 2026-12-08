import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import PrimaryButton from './PrimaryButton';
import { COLORS, FONTS } from '../theme';

type State = { failed: boolean };

/** Last line of defence: a render crash shows a branded retry instead of a white screen. */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    // Hook for a crash reporter (Sentry, Crashlytics …).
    console.error('[nite] uncaught render error', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.root}>
        <Text style={styles.title}>something went wrong.</Text>
        <Text style={styles.body}>nite hit an unexpected error. Your data is safe.</Text>
        <PrimaryButton label="try again" onPress={() => this.setState({ failed: false })} style={{ alignSelf: 'stretch', marginTop: 20 }} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', paddingHorizontal: 43 },
  title: { color: COLORS.title, fontFamily: FONTS.medium, fontSize: 20 },
  body: { marginTop: 8, color: '#9A9A9A', fontFamily: FONTS.regular, fontSize: 11, lineHeight: 17 },
});
