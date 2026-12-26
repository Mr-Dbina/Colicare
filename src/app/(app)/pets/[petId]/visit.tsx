import { useLocalSearchParams } from 'expo-router';

import { NoDog, NoRecord } from '@/components/ListStates';
import { useDog } from '@/features/pets/useDog';
import { useData } from '@/features/records/DataProvider';
import { VisitForm } from '@/features/records/VisitForm';
import { VISIT_KINDS } from '@/lib/constants';

type Params = { petId: string; kind?: string; recordId?: string };

// recordId edits that visit. Without it the form adds a visit of the given kind.
export default function VisitPage() {
  const { kind, recordId } = useLocalSearchParams<Params>();
  const { records } = useData();
  const pet = useDog();
  if (!pet) return <NoDog />;
  if (!recordId) return <VisitForm kind={VISIT_KINDS.find((option) => option === kind) ?? 'hospital'} pet={pet} />;

  const own = records[pet.id];
  const visit = own?.visits.find(({ id }) => id === recordId);
  if (visit) return <VisitForm kind={visit.kind} pet={pet} visit={visit} />;
  return <NoRecord loaded={own !== undefined} />;
}
