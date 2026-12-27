import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../data/store';
import { readableSky } from '../readable-sky';
import { COLUMN, PAD } from '../theme';
import { Icon } from './Icon';
import { Tap } from './Tap';

// A screen beyond the first: the way back, then its content in one column.
export function Page({ children }: { children: ReactNode }) {
  const { t, now } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: readableSky(new Date(now)).ground }} showsVerticalScrollIndicator={false}
      contentContainerStyle={{ width: '100%', maxWidth: COLUMN + PAD * 2, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: insets.top + 4, paddingBottom: insets.bottom + 48 }}>
      <Tap onPress={back} accessibilityLabel={t.back} hitSlop={8} style={{ width: 48, marginLeft: -13, alignItems: 'center' }}><Icon name="back" size={22} /></Tap>
      {children}
    </ScrollView>
  );
}
