// Each phone's own small vibrations: one for a choice, one for something done.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const android = Platform.OS === 'android';
const quietly = (p: Promise<unknown>) => { p.catch(() => {}); };

export const tick = () => quietly(android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click) : Haptics.selectionAsync());
export const done = () => quietly(android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
