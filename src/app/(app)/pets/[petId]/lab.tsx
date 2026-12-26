import { useLocalSearchParams } from 'expo-router';

import { NoDog, NoRecord } from '@/components/ListStates';
import { useDog } from '@/features/pets/useDog';
import { useData } from '@/features/records/DataProvider';
import { LabForm } from '@/features/records/LabForm';

// recordId edits that lab result. Without it the form adds a new one.
export default function LabPage() {
  const { recordId } = useLocalSearchParams<{ petId: string; recordId?: string }>();
  const { records } = useData();
  const pet = useDog();
  if (!pet) return <NoDog />;
  if (!recordId) return <LabForm pet={pet} />;

  const own = records[pet.id];
  const lab = own?.labs.find(({ id }) => id === recordId);
  if (lab) return <LabForm lab={lab} pet={pet} />;
  return <NoRecord loaded={own !== undefined} />;
}
