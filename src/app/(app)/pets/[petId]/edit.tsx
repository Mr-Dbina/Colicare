import { NoDog } from '@/components/ListStates';
import { PetForm } from '@/features/pets/PetForm';
import { useDog } from '@/features/pets/useDog';

export default function EditDog() {
  const pet = useDog();
  return pet ? <PetForm pet={pet} /> : <NoDog />;
}
