import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { useData } from '@/features/records/DataProvider';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { cardStyle, Screen } from './Screen';

export function DogActions() {
  const router = useRouter();
  return (
    <View style={styles.actions}>
      <SubmitButton label={copy.dogs.add} busy={false} onPress={() => router.push('/pets/new')} />
      <LinkButton label={copy.dogs.join} onPress={() => router.push('/join')} />
    </View>
  );
}

export function NoDogs() {
  return (
    <View style={styles.card}>
      <Ionicons
        accessibilityElementsHidden
        importantForAccessibility="no"
        name="paw-outline"
        size={48}
        color={colors.textMuted}
      />
      <Text style={styles.title}>{copy.dogs.empty}</Text>
      <Text style={styles.body}>{copy.dogs.emptyBody}</Text>
      <DogActions />
    </View>
  );
}

// Pulses while something loads. Reanimated keeps it still while Android's "Remove animations" is on.
function Skeleton({ height }: { height: number }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.5, { duration: 600 }), -1, true));
  }, [opacity]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={copy.loading}
      accessibilityRole="progressbar"
      style={[styles.skeleton, { height }, pulse]}
    />
  );
}

// failed: a listener stopped with an error, so the data will not arrive.
export function Loading({ failed, height }: { failed: boolean; height: number }) {
  if (failed) {
    return (
      <Text accessibilityRole="alert" style={styles.error}>
        {copy.errors.generic}
      </Text>
    );
  }
  return <Skeleton height={height} />;
}

// For a form whose record is still loading or was deleted.
export function NoRecord({ loaded }: { loaded: boolean }) {
  const router = useRouter();
  const { failed } = useData();
  return (
    <Screen>
      {loaded ? (
        <Text accessibilityRole="alert" style={styles.title}>
          {copy.preventive.missing}
        </Text>
      ) : (
        <Loading failed={failed} height={200} />
      )}
      <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
    </Screen>
  );
}

// For a page whose dog is still loading, was deleted, or is no longer shared.
export function NoDog() {
  const router = useRouter();
  const { pets, failed } = useData();
  return (
    <Screen>
      {pets ? (
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.title}>
            {copy.invites.petMissing}
          </Text>
          <LinkButton label={copy.dogPage.goHome} onPress={() => router.dismissTo('/home')} />
        </View>
      ) : (
        <Loading failed={failed} height={200} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: 12,
    marginTop: 8,
  },
  error: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
  skeleton: {
    borderRadius: 24,
    // surface2 is almost the same color as the page.
    backgroundColor: colors.edge,
  },
});
