import { db, doc, serverTimestamp, updateDoc, type Profile } from '@/lib/firebase';
import { paths } from '@/lib/paths';

export type ProfileChanges = Partial<Pick<Profile, 'displayName' | 'preferredUnit' | 'remindersEnabled'>>;

// Like pets.ts: this promise settles only when the server answers.
export async function saveProfile(uid: string, changes: ProfileChanges): Promise<void> {
  await updateDoc(doc(db, paths.user(uid)), { ...changes, updatedAt: serverTimestamp() });
}
