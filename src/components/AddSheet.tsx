import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useData } from '@/features/records/DataProvider';
import { VISIT_KINDS } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { BottomSheet, SheetAction, sheetStyles } from './BottomSheet';

const RECORDS = ['preventive', ...VISIT_KINDS, 'lab', 'weight'] as const;

function Unavailable({ name, reason }: { name: string; reason: string }) {
  return (
    <Pressable
      accessibilityLabel={`${name}, ${reason}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
      disabled
      style={sheetStyles.row}
    >
      <Text style={[sheetStyles.name, styles.muted]}>{name}</Text>
      <Text style={styles.soon}>{reason}</Text>
    </Pressable>
  );
}

export function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { pets = [] } = useData();
  // The record to add once a dog is chosen.
  const [choosing, setChoosing] = useState<(typeof RECORDS)[number] | null>(null);

  function close() {
    setChoosing(null);
    onClose();
  }

  function addRecord(record: (typeof RECORDS)[number], petId: string) {
    close();
    if (record === 'preventive' || record === 'lab' || record === 'weight') {
      router.push({ pathname: `/pets/[petId]/${record}`, params: { petId } });
    } else router.push({ pathname: '/pets/[petId]/visit', params: { petId, kind: record } });
  }

  return (
    <BottomSheet open={open} title={choosing ? copy.add.whichDog : copy.add.title} onClose={close}>
      {choosing ? (
        pets.map(({ id, name }) => <SheetAction key={id} name={name} onPress={() => addRecord(choosing, id)} />)
      ) : (
        <>
          <SheetAction
            name={copy.dogs.add}
            onPress={() => {
              close();
              router.push('/pets/new');
            }}
          />
          {RECORDS.map((record) =>
            pets.length === 0 ? (
              <Unavailable key={record} name={copy.add[record]} reason={copy.add.noDog} />
            ) : (
              <SheetAction
                key={record}
                name={copy.add[record]}
                onPress={() => (pets.length === 1 ? addRecord(record, pets[0].id) : setChoosing(record))}
              />
            ),
          )}
          <SheetAction
            name={copy.dogs.join}
            onPress={() => {
              close();
              router.push('/join');
            }}
          />
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  muted: {
    color: colors.textMuted,
  },
  soon: {
    ...typography.label,
    color: colors.textMuted,
  },
});
