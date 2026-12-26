import { StyleSheet, Text } from 'react-native';

import { WeightChart } from '@/components/WeightChart';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { formatChange, formatWeight, type WeightUnit } from '@/lib/units';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { RecordSection } from './RecordSection';
import { weightSeries } from './selectors';
import type { Weight } from './types';

const CHART_ENTRIES = 12;

type Props = { petId: string; weights: Weight[]; unit?: WeightUnit };

export function WeightSection({ petId, weights, unit = 'kg' }: Props) {
  const history = weightSeries(weights, weights.length).reverse();
  const [latest, previous] = history;
  return (
    <RecordSection
      petId={petId}
      title={copy.add.weight}
      page="weight"
      sub="weights"
      rows={history.map((weight) => ({
        id: weight.id,
        date: weight.date,
        name: copy.add.weight,
        heading: formatWeight(weight.weightKg, unit),
        details: [[copy.preventive.note, weight.note]],
        audit: weight,
      }))}
    >
      {latest && (
        <>
          <Text style={styles.strong}>{copy.weight.latest(formatWeight(latest.weightKg, unit))}</Text>
          {previous && (
            <Text style={styles.muted}>
              {copy.weight.since(
                formatChange(previous.weightKg, latest.weightKg, unit) ?? copy.weight.noChange,
                formatDate(previous.date),
              )}
            </Text>
          )}
          <WeightChart unit={unit} weights={weightSeries(weights, CHART_ENTRIES)} />
        </>
      )}
    </RecordSection>
  );
}

const styles = StyleSheet.create({
  strong: {
    ...typography.h3,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
});
