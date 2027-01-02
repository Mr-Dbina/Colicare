import { Redirect, Stack } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { Toast } from '@/components/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { DataProvider, useData } from '@/features/records/DataProvider';
import { ReminderSync } from '@/features/reminders/ReminderSync';
import { WidgetSync } from '@/features/widget/WidgetSync';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';

// Signing out also clears the records saved on this phone.
function LostAccess() {
  const { permissionDenied } = useData();
  const { signOut } = useAuth();
  // After a failed sign-out the user can still sign out from Settings.
  const leave = useEffectEvent(() => void signOut(copy.errors.permissionDenied).catch(() => {}));
  useEffect(() => {
    if (permissionDenied) leave();
  }, [permissionDenied]);
  return null;
}

export default function AppLayout() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  if (!user) return <Redirect href="/" />;
  return (
    <DataProvider>
      <LostAccess />
      <ReminderSync />
      <WidgetSync />
      <GestureHandlerRootView style={styles.root}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: reduced ? 'none' : 'default',
          }}
        />
        <Toast />
      </GestureHandlerRootView>
    </DataProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
