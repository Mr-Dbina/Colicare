import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/features/records/DataProvider';

import type { Pet } from './petSchema';

// The dog named in the address. undefined while loading, and once it was deleted or is no longer shared.
export function useDog(): Pet | undefined {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return useData().pets?.find(({ id }) => id === petId);
}
