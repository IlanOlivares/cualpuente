import { useFonts } from 'expo-font';
import { InterTight_400Regular } from '@expo-google-fonts/inter-tight/400Regular';
import { InterTight_500Medium } from '@expo-google-fonts/inter-tight/500Medium';
import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { AlertsProvider, OpenFromNotification } from '../data/alerts';
import { StoreProvider } from '../data/store';
import { color } from '../theme';

SplashScreen.preventAutoHideAsync();

// The splash screen goes only once a screen is really drawn, or an empty one
// would show in between. The timer is for a screen that never gets that far.
const reveal = () => { SplashScreen.hideAsync(); };

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: color.night, primary: color.white } };

export default function Layout() {
  const [loaded, error] = useFonts({ InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold });
  const ready = loaded || Boolean(error);
  useEffect(() => {
    if (!ready) return;
    const late = setTimeout(reveal, 3000);
    return () => clearTimeout(late);
  }, [ready]);
  if (!ready) return null;
  return (
    <ThemeProvider value={theme}>
      <StoreProvider>
        <AlertsProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.night } }}
            screenLayout={({ children }) => <View style={{ flex: 1 }} onLayout={reveal}>{children}</View>} />
          <OpenFromNotification />
        </AlertsProvider>
      </StoreProvider>
    </ThemeProvider>
  );
}
