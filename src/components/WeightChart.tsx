import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { formatWeight, type WeightUnit } from '@/lib/units';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const WIDTH = 240;
const HEIGHT = 120;
const PAD = 8;

type Entry = { date: string; weightKg: number };

// Spaced by date, so a long gap between two entries looks long.
export function chartPoints(entries: Entry[]): { x: number; y: number }[] {
  const times = entries.map(({ date }) => Date.parse(date));
  const values = entries.map(({ weightKg }) => weightKg);
  const [start, low] = [times[0], Math.min(...values)];
  const span = times[times.length - 1] - start;
  const range = Math.max(...values) - low;
  return entries.map((_, index) => ({
    x: span === 0 ? WIDTH / 2 : PAD + ((times[index] - start) / span) * (WIDTH - 2 * PAD),
    y: range === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((values[index] - low) / range) * (HEIGHT - 2 * PAD),
  }));
}

// weights: at least one, oldest to newest.
export function WeightChart({ weights, unit }: { weights: Entry[]; unit: WeightUnit }) {
  const points = chartPoints(weights);
  const [first, latest] = [weights[0], weights[weights.length - 1]];
  const values = weights.map(({ weightKg }) => weightKg);
  const low = formatWeight(Math.min(...values), unit);
  const high = formatWeight(Math.max(...values), unit);
  const summary = copy.weight.chart(
    weights.length,
    `${formatWeight(first.weightKg, unit)} on ${formatDate(first.date)}`,
    `${formatWeight(latest.weightKg, unit)} on ${formatDate(latest.date)}`,
    low,
    high,
  );

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary}>
      <View style={styles.row}>
        <View style={[styles.range, low === high && styles.middle]}>
          <Text style={styles.small}>{high}</Text>
          {low !== high && <Text style={styles.small}>{low}</Text>}
        </View>
        <View style={styles.plot}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            {[PAD, HEIGHT / 2, HEIGHT - PAD].map((y) => (
              <Line key={y} x1={0} x2={WIDTH} y1={y} y2={y} stroke={colors.border} strokeWidth={1} />
            ))}
            <Polyline
              points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map(({ x, y }, index) => (
              <Circle
                key={weights[index].date}
                cx={x}
                cy={y}
                r={index === points.length - 1 ? 5 : 2.5}
                fill={colors.primary}
              />
            ))}
          </Svg>
        </View>
      </View>
      <View style={[styles.dates, weights.length === 1 && styles.middle]}>
        <Text style={styles.small}>{formatDate(first.date)}</Text>
        {weights.length > 1 && <Text style={styles.small}>{formatDate(latest.date)}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  range: {
    justifyContent: 'space-between',
  },
  middle: {
    justifyContent: 'center',
  },
  plot: {
    flex: 1,
    aspectRatio: WIDTH / HEIGHT,
  },
  dates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 12,
    marginTop: 8,
  },
  small: {
    ...typography.small,
    color: colors.textMuted,
  },
});
