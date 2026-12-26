import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { AddSheet } from './AddSheet';

const ICONS = {
  home: 'home-outline',
  dogs: 'paw-outline',
  records: 'folder-outline',
  settings: 'settings-outline',
} as const;

export function PillTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);

  return (
    <View style={[styles.area, { paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const name = route.name as keyof typeof ICONS;
          const active = index === state.index;
          return (
            <Fragment key={route.key}>
              {index === state.routes.length / 2 && (
                <Pressable
                  accessibilityLabel={copy.tabs.add}
                  accessibilityRole="button"
                  onPress={() => setAdding(true)}
                  style={({ pressed }) => [styles.add, pressed && styles.pressed]}
                >
                  <Ionicons name="add" size={28} color={colors.onPrimary} />
                </Pressable>
              )}
              <Pressable
                accessibilityLabel={copy.tabs[name]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!active && !event.defaultPrevented) navigateToTab(route.key);
                }}
                style={[styles.tab, active && styles.active]}
              >
                <Ionicons name={ICONS[name]} size={22} color={active ? colors.onPrimary : colors.textMuted} />
                {active && (
                  <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.label}>
                    {copy.tabs[name]}
                  </Text>
                )}
              </Pressable>
            </Fragment>
          );
        })}
      </View>
      <AddSheet open={adding} onClose={() => setAdding(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: colors.bg,
  },
  bar: {
    width: '100%',
    maxWidth: 480,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.surface,
  },
  tab: {
    minWidth: 48,
    minHeight: 48,
    flexDirection: 'row',
    flexShrink: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 24,
  },
  active: {
    paddingHorizontal: 14,
    backgroundColor: colors.primary,
  },
  label: {
    ...typography.label,
    flexShrink: 1,
    color: colors.onPrimary,
  },
  add: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
});
