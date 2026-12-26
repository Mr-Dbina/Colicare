import { useLocalSearchParams } from 'expo-router';

import { NoDog, NoRecord } from '@/components/ListStates';
import { useDog } from '@/features/pets/useDog';
import { useData } from '@/features/records/DataProvider';
import { WeightForm } from '@/features/records/WeightForm';

// recordId edits that weight. Without it the form adds a new one.
export default function WeightPage() {
  const { recordId } = useLocalSearchParams<{ petId: string; recordId?: string }>();
  const { records } = useData();
  const pet = useDog();
  if (!pet) return <NoDog />;

  // Adding waits for the saved weights too: without them the form cannot ask before replacing one.
  const own = records[pet.id];
  const weight = own?.weights.find(({ id }) => id === recordId);
  if (!own || (recordId && !weight)) return <NoRecord loaded={own !== undefined} />;
  return <WeightForm pet={pet} weight={weight} weights={own.weights} />;
}
