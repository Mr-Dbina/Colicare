import { StyleSheet, Text } from 'react-native';

import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { RecordSection } from './RecordSection';
import { labHistory } from './selectors';
import type { Lab } from './types';

function result({ testName, value, unit }: Lab): string {
  const amount = [value, unit].filter(Boolean).join(' ');
  return amount ? `${testName}: ${amount}` : testName;
}

export function LabSection({ petId, labs }: { petId: string; labs: Lab[] }) {
  const history = labHistory(labs);
  const newest = history.at(0);
  return (
    <RecordSection
      petId={petId}
      title={copy.home.lab}
      page="lab"
      sub="labs"
      rows={history.map((lab) => ({
        id: lab.id,
        date: lab.date,
        name: lab.testName,
        heading: result(lab),
        details: [
          [copy.lab.fields.referenceRange, lab.referenceRange],
          [copy.lab.fields.note, lab.note],
        ],
        audit: lab,
      }))}
    >
      {newest && (
        <>
          <Text style={styles.strong}>{copy.lab.last(formatDate(newest.date))}</Text>
          <Text style={styles.body}>{result(newest)}</Text>
        </>
      )}
    </RecordSection>
  );
}

const styles = StyleSheet.create({
  strong: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
});
