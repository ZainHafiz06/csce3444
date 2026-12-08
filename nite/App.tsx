import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from '@expo-google-fonts/jetbrains-mono';
import { RootStackParamList } from './src/navigation/types';
import LoaderScreen from './src/screens/LoaderScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import SignInScreen from './src/screens/SignInScreen';
import CreateAccountScreen from './src/screens/CreateAccountScreen';
import VerifyEmailScreen from './src/screens/VerifyEmailScreen';
import HomeFindScreen from './src/screens/HomeFindScreen';
import HomePlanScreen from './src/screens/HomePlanScreen';
import LiveLinesScreen from './src/screens/LiveLinesScreen';
import SafeRouteScreen from './src/screens/SafeRouteScreen';
import RouteNavigationScreen from './src/screens/RouteNavigationScreen';
import EventDetailScreen from './src/screens/EventDetailScreen';
import CrashLinkScreen from './src/screens/CrashLinkScreen';
import GhostScreen from './src/screens/GhostScreen';
import FinderScreen from './src/screens/FinderScreen';
import MessagesScreen from './src/screens/MessagesScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CreateEventScreen from './src/screens/CreateEventScreen';
import MyEventsScreen from './src/screens/MyEventsScreen';
import GuestsScreen from './src/screens/GuestsScreen';
import InvitesScreen from './src/screens/InvitesScreen';
import VenuesScreen from './src/screens/VenuesScreen';
import ReelsScreen from './src/screens/ReelsScreen';
import CreateReelScreen from './src/screens/CreateReelScreen';
import ErrorBoundary from './src/components/ErrorBoundary';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { COLORS } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navRef = createNavigationContainerRef<RootStackParamList>();

const PRE_AUTH: (keyof RootStackParamList)[] = ['Loader', 'Welcome', 'SignIn', 'CreateAccount'];

/**
 * Keeps the navigator in step with the auth state, so sign-in, sign-up,
 * email verification, sign-out and account deletion route themselves.
 */
function AuthGate() {
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'loading' || !navRef.isReady()) return;
    const current = navRef.getCurrentRoute()?.name as keyof RootStackParamList | undefined;
    if (!current || current === 'Loader') return; // Loader decides the first hop itself.

    const reset = (name: keyof RootStackParamList) => navRef.reset({ index: 0, routes: [{ name } as never] });

    if (status === 'signedOut' && !PRE_AUTH.includes(current)) reset('Welcome');
    else if (status === 'signedOut' && current === 'VerifyEmail') reset('Welcome');
    else if (status === 'unverified' && current !== 'VerifyEmail') reset('VerifyEmail');
    else if (status === 'ready' && (PRE_AUTH.includes(current) || current === 'VerifyEmail')) reset('HomeFind');
  }, [status]);

  return null;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
  });

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <NavigationContainer
            ref={navRef}
            theme={{
              ...DarkTheme,
              colors: { ...DarkTheme.colors, background: COLORS.background },
            }}
          >
            <AuthGate />
            <StatusBar hidden />
            <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
              <Stack.Screen name="Loader" component={LoaderScreen} />
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="SignIn" component={SignInScreen} />
              <Stack.Screen name="CreateAccount" component={CreateAccountScreen} />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="HomeFind" component={HomeFindScreen} />
              <Stack.Screen name="HomePlan" component={HomePlanScreen} />
              <Stack.Screen name="LiveLines" component={LiveLinesScreen} />
              <Stack.Screen name="SafeRoute" component={SafeRouteScreen} />
              <Stack.Screen name="RouteNavigation" component={RouteNavigationScreen} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
              <Stack.Screen name="EventDetail" component={EventDetailScreen} options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="CrashLink" component={CrashLinkScreen} />
              <Stack.Screen name="Ghost" component={GhostScreen} />
              <Stack.Screen name="Finder" component={FinderScreen} />
              <Stack.Screen name="Messages" component={MessagesScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="CreateEvent" component={CreateEventScreen} />
              <Stack.Screen name="MyEvents" component={MyEventsScreen} />
              <Stack.Screen name="Guests" component={GuestsScreen} />
              <Stack.Screen name="Invites" component={InvitesScreen} />
              <Stack.Screen name="Venues" component={VenuesScreen} />
              <Stack.Screen name="Reels" component={ReelsScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="CreateReel" component={CreateReelScreen} options={{ animation: 'slide_from_bottom' }} />
            </Stack.Navigator>
          </NavigationContainer>
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
