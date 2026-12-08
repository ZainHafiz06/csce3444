import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { doc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Ask for permission, fetch the Expo push token and store it on the user doc. */
export async function registerForPush(uid: string): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'nite',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#7F3FBF',
    });
    await Notifications.setNotificationChannelAsync('safety', {
      name: 'Safety alerts',
      importance: Notifications.AndroidImportance.MAX,
      lightColor: '#C46CFF',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null;

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  await setDoc(doc(db, 'users', uid, 'private', 'push'), { token: data, platform: Platform.OS }, { merge: true });
  return data;
}

/** Local notification, used for check-in timer reminders. */
export async function scheduleLocal(title: string, body: string, secondsFromNow: number): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, secondsFromNow) },
  });
}

export async function cancelLocal(id: string) {
  await Notifications.cancelScheduledNotificationAsync(id);
}
