import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { DogRow } from '@/components/DogCard';
import { DogActions, Loading, NoDogs } from '@/components/ListStates';
import { Screen } from '@/components/Screen';
import { useData } from '@/features/records/DataProvider';
import { copy } from '@/lib/copy';

export default function Dogs() {
  const router = useRouter();
  const { pets, failed } = useData();
  return (
    <Screen title={copy.dogs.title}>
      {!pets && <Loading failed={failed} height={88} />}
      {pets?.length === 0 && <NoDogs />}
      {pets?.map((pet) => (
        <Pressable
          key={pet.id}
          accessibilityRole="button"
          onPress={() => router.navigate({ pathname: '/pets/[petId]/records', params: { petId: pet.id } })}
        >
          <DogRow dog={pet} note={copy.dogs.furparents(pet.memberUids.length)} />
        </Pressable>
      ))}
      {pets && pets.length > 0 && <DogActions />}
    </Screen>
  );
}
