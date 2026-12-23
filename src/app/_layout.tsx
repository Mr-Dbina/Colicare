import {
  Nunito_500Medium,
  Nunito_700Bold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/theme/tokens';

export default function RootLayout() {
  // Never gate rendering on fonts: if loading is slow or fails, the system sans fallback stays visible.
  useFonts({ Nunito_500Medium, Nunito_700Bold, Nunito_900Black });

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}
