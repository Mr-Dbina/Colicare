import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { fontNames } from '@/theme/typography';

// Decorative sample from the login design, hidden from screen readers. It never shows real records.
export function HealthRecordCard({ ready }: { ready: boolean }) {
  const text = copy.auth.signIn.record;
  const rows = [
    { label: text.vaccines, status: text.upToDate, done: true },
    { label: text.visits, status: text.saved, done: true },
    { label: text.weight, status: ready ? text.ready : text.waiting, done: ready },
  ];

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.card}>
      <View style={styles.header}>
        <Svg width={18} height={18} viewBox="0 0 18 18">
          <Path d="M6 0h6v6h6v6h-6v6H6v-6H0V6h6Z" fill={colors.signal} />
        </Svg>
        <Text style={styles.heading}>{text.heading}</Text>
        <Svg width={92} height={22} viewBox="0 0 92 22">
          <Path
            d="M0 12h26l4-5 4 5h6l5-11 6 20 5-9h7l4-4 4 4h21"
            fill="none"
            stroke={colors.signal}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <View style={styles.rows}>
        {rows.map((row, index) => (
          <View key={row.label} style={[styles.row, index > 0 && styles.divider]}>
            <View style={[styles.check, row.done && styles.checked]}>
              {row.done && (
                <Svg width={11} height={11} viewBox="0 0 12 12">
                  <Path
                    d="M2 6.5 5 9.5 10 2.5"
                    fill="none"
                    stroke={colors.onPrimary}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              )}
            </View>
            <View style={styles.rowText}>
              <Text style={styles.label}>{row.label}</Text>
              <Text style={styles.status}>{row.status}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.edge,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.edge,
    backgroundColor: colors.surface2,
  },
  heading: {
    flex: 1,
    fontFamily: fontNames.black,
    fontSize: 15.2,
    color: colors.text,
  },
  rows: {
    paddingHorizontal: 14,
  },
  row: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  check: {
    width: 19,
    height: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.shade,
  },
  checked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  // At large system font sizes the status moves below the label instead of squeezing it.
  rowText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 11,
  },
  label: {
    flexShrink: 1,
    fontFamily: fontNames.bold,
    fontSize: 14.4,
    color: colors.text,
  },
  status: {
    fontFamily: fontNames.medium,
    fontSize: 14.4,
    color: colors.textMuted,
  },
});
