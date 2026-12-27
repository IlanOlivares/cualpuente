// Notifications on this phone: permission, and the address alerts are sent to.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { T, type Lang } from '../shared';

// Alerts also show while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export type Permission = 'on' | 'ask' | 'off';
const read = (p: { granted: boolean; canAskAgain: boolean }): Permission => (p.granted ? 'on' : p.canAskAgain ? 'ask' : 'off');

export const permission = async (): Promise<Permission> => read(await Notifications.getPermissionsAsync());

// Only ever called when someone sets an alert.
export async function askPermission(lang: Lang): Promise<boolean> {
  // Android shows its question only once there is a channel to ask about.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alerts', { name: T[lang].alerts, importance: Notifications.AndroidImportance.HIGH });
  }
  return (await Notifications.getPermissionsAsync()).granted || (await Notifications.requestPermissionsAsync()).granted;
}

// The project id comes from Expo's build service, once the app is set up there.
export async function pushToken(): Promise<string> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('no Expo project id');
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
