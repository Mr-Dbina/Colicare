import { createdAudit, updatedAudit, type Writer } from '@/lib/audit';
import { collection, db, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from '@/lib/firebase';
import { paths, type PetSubcollection } from '@/lib/paths';

import type { PetRecords } from './types';

type RecordSubcollection = Exclude<PetSubcollection, 'members'>;

// Like pets.ts: these promises settle only when the server answers.
export async function addRecord(petId: string, sub: RecordSubcollection, data: object, writer: Writer): Promise<void> {
  await setDoc(doc(collection(db, paths.sub(petId, sub))), { ...data, ...createdAudit(writer) });
}

export async function updateRecord(
  petId: string,
  sub: RecordSubcollection,
  id: string,
  data: object,
  writer: Writer,
): Promise<void> {
  await updateDoc(doc(db, paths.subDoc(petId, sub, id)), { ...data, ...updatedAudit(writer) });
}

export async function deleteRecord(petId: string, sub: RecordSubcollection, id: string): Promise<void> {
  await deleteDoc(doc(db, paths.subDoc(petId, sub, id)));
}

export function watchSub<S extends PetSubcollection>(
  petId: string,
  sub: S,
  onRows: (rows: PetRecords[S], pending: boolean) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    collection(db, paths.sub(petId, sub)),
    { includeMetadataChanges: true },
    (snapshot) =>
      onRows(
        snapshot.docs.map((row) => ({ ...row.data(), id: row.id })) as unknown as PetRecords[S],
        snapshot.metadata.hasPendingWrites,
      ),
    onError,
  );
}
