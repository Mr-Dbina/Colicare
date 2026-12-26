import type { Pet } from '@/features/pets/petSchema';
import { updatedAudit, type Writer } from '@/lib/audit';
import { db, doc, writeBatch } from '@/lib/firebase';
import { paths } from '@/lib/paths';

// Owner only. The rules need both writes together.
export async function removeMember(pet: Pet, memberUid: string, writer: Writer): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, paths.subDoc(pet.id, 'members', memberUid)));
  batch.update(doc(db, paths.pet(pet.id)), { memberUids: [pet.ownerId], ...updatedAudit(writer) });
  await batch.commit();
}
