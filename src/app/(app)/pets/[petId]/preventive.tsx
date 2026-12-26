import { useLocalSearchParams } from 'expo-router';

import { NoDog, NoRecord } from '@/components/ListStates';
import { useDog } from '@/features/pets/useDog';
import { useData } from '@/features/records/DataProvider';
import { PreventiveForm } from '@/features/records/PreventiveForm';
import { PREVENTIVE_TYPES } from '@/lib/constants';

type Params = { petId: string; type?: string; recordId?: string; mode?: 'done' };

// recordId edits that record, or with mode=done adds the next one. Without it the form adds a new record.
export default function PreventivePage() {
  const { type, recordId, mode } = useLocalSearchParams<Params>();
  const { records } = useData();
  const pet = useDog();
  if (!pet) return <NoDog />;
  if (!recordId) {
    return <PreventiveForm pet={pet} type={PREVENTIVE_TYPES.find((option) => option === type) ?? 'vaccine'} />;
  }

  const own = records[pet.id];
  const record = own?.preventive.find(({ id }) => id === recordId);
  if (record) return <PreventiveForm markDone={mode === 'done'} pet={pet} record={record} type={record.type} />;
  return <NoRecord loaded={own !== undefined} />;
}
