import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { splitBreeds, type PetInput } from '@/features/pets/petSchema';
import { copy } from '@/lib/copy';
import { ageLabel, formatDate, isValidDateOnly } from '@/lib/dates';
import { useLargeText } from '@/lib/useLargeText';
import { coatGradients, colors, overlays } from '@/theme/tokens';
import { fontNames, typography } from '@/theme/typography';

type Dog = Pick<PetInput, 'name' | 'photoDataUrl' | 'breed' | 'sex' | 'birthDate' | 'coat'>;

const identity = ({ sex, birthDate }: Dog) =>
  [sex !== 'unknown' && copy.petForm.sexes[sex], ageLabel(birthDate)].filter(Boolean).join(' · ');

const gradient = ({ coat }: Dog) => ({
  backgroundColor: coatGradients[coat][0],
  experimental_backgroundImage: `linear-gradient(135deg, ${coatGradients[coat][0]} 0%, ${coatGradients[coat][1]} 100%)`,
});

// The photo, or the first letter of the name on the card color.
function DogPhoto({ dog, size }: { dog: Dog; size: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (dog.photoDataUrl) {
    return <Image accessible={false} source={{ uri: dog.photoDataUrl }} style={[styles.photo, shape]} />;
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.photo, shape, gradient(dog)]}
    >
      <Text allowFontScaling={false} style={[styles.letter, { fontSize: size * 0.42 }]}>
        {dog.name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

// full: long values and large text wrap instead of being cut off, for places where the card may grow.
// Large text always wraps. The bottom strip also wraps for several breeds, which do not fit in one column.
export function DogCard({ dog, weight, full = false }: { dog: Dog; weight?: string; full?: boolean }) {
  const { birthDate } = dog;
  const large = useLargeText();
  const wrap = full || large || splitBreeds(dog.breed).length > 1;
  const facts = [
    [copy.dogs.breed, dog.breed || copy.dogs.notSet],
    [copy.dogs.born, birthDate && isValidDateOnly(birthDate) ? formatDate(birthDate) : copy.dogs.notSet],
    [copy.dogs.weight, weight ?? copy.dogs.noWeight],
  ];
  return (
    <View style={[styles.card, gradient(dog)]}>
      <View style={styles.top}>
        <View style={styles.names}>
          <View style={styles.brand}>
            <Ionicons
              accessibilityElementsHidden
              importantForAccessibility="no"
              name="paw"
              size={14}
              color={colors.onPrimary}
            />
            <Text style={styles.brandText}>{copy.appName}</Text>
          </View>
          <Text
            accessibilityRole={full ? 'header' : undefined}
            numberOfLines={full || large ? undefined : 2}
            style={styles.name}
          >
            {dog.name}
          </Text>
          <Text style={styles.identity}>{identity(dog)}</Text>
        </View>
        <DogPhoto dog={dog} size={64} />
      </View>
      <View style={[styles.strip, wrap && styles.wrap]}>
        {facts.map(([label, value]) => (
          <View key={label} style={wrap ? styles.fullFact : styles.fact}>
            <Text numberOfLines={wrap ? undefined : 1} style={styles.factLabel}>
              {label}
            </Text>
            <Text numberOfLines={wrap ? undefined : 1} style={styles.factValue}>
              {value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function DogRow({ dog, note }: { dog: Dog; note: string }) {
  return (
    <View style={styles.row}>
      <DogPhoto dog={dog} size={56} />
      <View style={styles.names}>
        <Text style={styles.rowName}>{dog.name}</Text>
        <Text style={styles.rowText}>{[dog.breed, identity(dog)].filter(Boolean).join(' · ')}</Text>
        <Text style={styles.rowText}>{note}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 200,
    justifyContent: 'space-between',
    gap: 16,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: overlays.ring,
    boxShadow: `0px 10px 24px 0px ${overlays.cardShadow}`,
  },
  top: {
    flexDirection: 'row',
    gap: 12,
  },
  names: {
    flex: 1,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  brandText: {
    ...typography.label,
    color: colors.onPrimary,
  },
  name: {
    fontFamily: fontNames.black,
    fontSize: 24,
    lineHeight: 30,
    color: colors.onPrimary,
  },
  identity: {
    ...typography.label,
    fontFamily: fontNames.medium,
    color: colors.onPrimary,
  },
  photo: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  letter: {
    fontFamily: fontNames.black,
    color: colors.onPrimary,
  },
  strip: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: overlays.scrim,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  fact: {
    flex: 1,
  },
  fullFact: {
    flexGrow: 1,
    maxWidth: '100%',
  },
  factLabel: {
    ...typography.overline,
    color: overlays.cardText,
  },
  factValue: {
    ...typography.label,
    color: colors.onPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowName: {
    ...typography.h3,
    color: colors.text,
  },
  rowText: {
    ...typography.label,
    fontFamily: fontNames.medium,
    color: colors.textMuted,
  },
});
