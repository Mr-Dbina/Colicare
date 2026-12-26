import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Keyboard, Linking, StyleSheet, Switch, Text, View } from 'react-native';

import { Choices } from '@/components/Choices';
import { showDialog } from '@/components/DialogHost';
import { Loading } from '@/components/ListStates';
import { cardStyle, Screen } from '@/components/Screen';
import { AuthField, SecondaryButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { SignedIn } from '@/features/auth/SignedIn';
import { nameError } from '@/features/auth/validation';
import { remindersAllowed } from '@/features/reminders/scheduler';
import { copy } from '@/lib/copy';
import type { Profile } from '@/lib/firebase';
import type { WeightUnit } from '@/lib/units';
import { useNow } from '@/lib/useNow';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const UNITS: readonly (readonly [WeightUnit, string])[] = [
  ['kg', 'kg'],
  ['lb', 'lb'],
];

function NameField({ saved }: { saved: string }) {
  const { updateProfile } = useAuth();
  const [typed, setTyped] = useState(saved);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const name = typed.trim();

  function save() {
    const problem = nameError(name);
    setError(problem);
    if (problem || name === saved) return;
    Keyboard.dismiss();
    updateProfile({ displayName: name });
    setTyped(name);
    setDone(true);
  }

  return (
    <View>
      <AuthField
        autoComplete="name"
        labelAbove
        label={copy.settings.name}
        value={typed}
        error={error}
        hint={done && name === saved ? copy.settings.nameSaved : undefined}
        returnKeyType="done"
        onChangeText={(text) => {
          setTyped(text);
          setError(undefined);
          setDone(false);
        }}
        onSubmitEditing={save}
      />
      {name !== saved && <SecondaryButton label={copy.settings.saveName} onPress={save} />}
    </View>
  );
}

function Reminders({ enabled }: { enabled: boolean }) {
  const { updateProfile } = useAuth();
  // Android's permission dialog and settings both send the app to the back, so returning reads it again.
  const now = useNow();
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    let active = true;
    remindersAllowed().then(
      (next) => active && setAllowed(next),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [now]);

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.heading}>{copy.settings.reminders}</Text>
        <Switch
          accessibilityLabel={copy.settings.reminders}
          value={enabled}
          onValueChange={(remindersEnabled) => updateProfile({ remindersEnabled })}
          thumbColor={colors.surface}
          trackColor={{ false: colors.textMuted, true: colors.success }}
        />
      </View>
      <Text style={styles.muted}>{copy.settings.remindersHint}</Text>
      {enabled && !allowed && (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.blocked}>
            {copy.settings.blocked}
          </Text>
          <SecondaryButton
            label={copy.settings.openPhoneSettings}
            onPress={() => void Linking.openSettings().catch(() => showDialog({ title: copy.errors.generic }))}
          />
        </>
      )}
    </View>
  );
}

function Preferences({ profile }: { profile: Profile }) {
  const { updateProfile } = useAuth();
  return (
    <>
      <View style={styles.card}>
        <Choices
          label={copy.settings.unit}
          options={UNITS}
          value={profile.preferredUnit}
          onChange={(preferredUnit) => updateProfile({ preferredUnit })}
        />
      </View>
      <Reminders enabled={profile.remindersEnabled} />
    </>
  );
}

export default function Settings() {
  const { profile, profileFailed } = useAuth();
  return (
    <Screen title={copy.settings.title}>
      <View style={styles.card}>
        {profile && <NameField saved={profile.displayName} />}
        <SignedIn />
      </View>
      {/* A failed profile has its own message and Retry in the card above. */}
      {profile ? <Preferences profile={profile} /> : !profileFailed && <Loading failed={false} height={200} />}
      <Text style={styles.version}>{copy.settings.version(Constants.expoConfig?.version ?? '')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    gap: 8,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heading: {
    ...typography.h3,
    flex: 1,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  blocked: {
    ...typography.body,
    marginBottom: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.warningSoft,
    color: colors.warning,
  },
  version: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
