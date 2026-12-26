import { createdAudit, updatedAudit, type Writer } from '@/lib/audit';
import { collection, db, doc, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch } from '@/lib/firebase';
import { changedFields } from '@/lib/fields';
import { paths } from '@/lib/paths';

import { cleanPet, type Pet, type PetInput } from './petSchema';

// Writes show on this phone at once. Their promises settle only when the server answers, so
// offline screens must not wait for them.
export function createPet(input: PetInput, writer: Writer): { petId: string; saved: Promise<void> } {
  const pet = doc(collection(db, paths.pets));
  const batch = writeBatch(db);
  batch.set(pet, {
    ...cleanPet(input),
    ownerId: writer.uid,
    memberUids: [writer.uid],
    pendingInviteCode: null,
    deletedAt: null,
    ...createdAudit(writer),
  });
  batch.set(doc(db, paths.subDoc(pet.id, 'members', writer.uid)), {
    uid: writer.uid,
    role: 'owner',
    displayName: writer.displayName,
    email: writer.email,
    joinedAt: serverTimestamp(),
    inviteCode: null,
  });
  return { petId: pet.id, saved: batch.commit() };
}

export async function updatePet(pet: Pet, input: PetInput, writer: Writer): Promise<void> {
  const changes = changedFields<PetInput>(pet, cleanPet(input));
  if (Object.keys(changes).length === 0) return;
  await updateDoc(doc(db, paths.pet(pet.id)), { ...changes, ...updatedAudit(writer) });
}

export async function softDeletePet(petId: string, writer: Writer): Promise<void> {
  await updateDoc(doc(db, paths.pet(petId)), { deletedAt: serverTimestamp(), ...updatedAudit(writer) });
}

export function watchMyPets(
  uid: string,
  onPets: (pets: Pet[], pending: boolean, fromCache: boolean) => void,
  onError: (error: unknown) => void,
): () => void {
  const mine = query(
    collection(db, paths.pets),
    where('memberUids', 'array-contains', uid),
    where('deletedAt', '==', null),
  );
  return onSnapshot(
    mine,
    { includeMetadataChanges: true },
    (snapshot) =>
      onPets(
        snapshot.docs.map((pet) => ({ ...pet.data(), id: pet.id }) as Pet),
        snapshot.metadata.hasPendingWrites,
        snapshot.metadata.fromCache,
      ),
    onError,
  );
}
