import { Nunito_500Medium, Nunito_700Bold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { DialogHost } from '@/components/DialogHost';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { cancelReminders } from '@/features/reminders/scheduler';
import { updateWidget } from '@/features/widget/widget';
import { colors } from '@/theme/tokens';

const FONT_WAIT_MS = 3000;

function Navigator() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  // Reminders and the widget name the pets, so they must not outlive the session.
  useEffect(() => {
    if (user !== null) return;
    void cancelReminders();
    void updateWidget('signedOut');
  }, [user]);
  // Until the saved session is known. Otherwise the login screen flashes for a signed-in user.
  if (user === undefined) return null;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: reduced ? 'none' : 'default',
      }}
    />
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Nunito_500Medium, Nunito_700Bold, Nunito_900Black });
  const [waitedEnough, setWaitedEnough] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setWaitedEnough(true), FONT_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  // Android keeps the width measured with the system font, so text drawn before Nunito loads is cut off.
  // shortcut: fonts slower than FONT_WAIT_MS can still clip, embed them with the expo-font plugin at the next APK build.
  if (!fontsLoaded && !fontError && !waitedEnough) return null;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Navigator />
      <DialogHost />
    </AuthProvider>
  );
}
