import { Tabs } from 'expo-router/js-tabs';

import { PillTabBar } from '@/components/PillTabBar';
import { colors } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={(props) => <PillTabBar {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="dogs" />
      <Tabs.Screen name="records" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
