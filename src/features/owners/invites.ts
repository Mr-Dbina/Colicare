import type { Pet } from '@/features/pets/petSchema';
import { updatedAudit, type Writer } from '@/lib/audit';
import { INVITE_TTL_MS } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { AppError, toAppError } from '@/lib/errors';
import { db, doc, onSnapshot, runTransaction, serverTimestamp, Timestamp, writeBatch } from '@/lib/firebase';
import { paths } from '@/lib/paths';

import { generateInviteCode, isInviteCode, normalizeInviteCode } from './inviteCode';

export type Invite = {
  code: string;
  petId: string;
  petName: string;
  createdBy: string;
  ownerName: string;
  status: 'active' | 'used';
  createdAt: Timestamp | null;
  expiresAt: Timestamp;
  usedBy: string | null;
  usedAt: Timestamp | null;
};

const CODE_ATTEMPTS = 3;

function friendlier(error: unknown, offline: string, denied: string): AppError {
  const appError = toAppError(error);
  if (appError.code === 'OFFLINE') return new AppError('OFFLINE', offline, true);
  if (appError.code === 'PERMISSION_DENIED') return new AppError('INVITE_NOT_FOUND', denied);
  return appError;
}

// A transaction needs the server, so a code is never shown before it works. Replaces any earlier code.
export async function createInvite(petId: string, writer: Writer): Promise<string> {
  const petRef = doc(db, paths.pet(petId));
  try {
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
      const code = generateInviteCode();
      const inviteRef = doc(db, paths.invite(code));
      const created = await runTransaction(db, async (tx) => {
        const taken = await tx.get(inviteRef);
        const pet = (await tx.get(petRef)).data() as Pet | undefined;
        if (taken.exists()) return false;
        if (!pet) throw new AppError('NOT_FOUND', copy.invites.petMissing);
        if (pet.memberUids.length > 1) throw new AppError('CONFLICT', copy.invites.full);

        if (pet.pendingInviteCode) tx.delete(doc(db, paths.invite(pet.pendingInviteCode)));
        tx.set(inviteRef, {
          code,
          petId,
          petName: pet.name,
          createdBy: writer.uid,
          ownerName: writer.displayName,
          status: 'active',
          createdAt: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + INVITE_TTL_MS),
          usedBy: null,
          usedAt: null,
        });
        tx.update(petRef, { pendingInviteCode: code, ...updatedAudit(writer) });
        return true;
      });
      if (created) return code;
    }
  } catch (error) {
    throw friendlier(error, copy.invites.offlineCreate, copy.errors.generic);
  }
  throw new AppError('INTERNAL_ERROR', copy.errors.generic, true);
}

export async function revokeInvite(petId: string, code: string, writer: Writer): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, paths.invite(code)));
  batch.update(doc(db, paths.pet(petId)), { pendingInviteCode: null, ...updatedAudit(writer) });
  await batch.commit();
}

export function watchInvite(
  code: string,
  onInvite: (invite: Invite | undefined) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    doc(db, paths.invite(code)),
    (snapshot) => onInvite(snapshot.data() as Invite | undefined),
    onError,
  );
}

// Joins the dog and returns its name. The rules hide a dog from non-members, so every check here
// uses the invite only. The rules refuse a revoked code or a full dog.
export async function redeemInvite(text: string, writer: Writer): Promise<string> {
  const code = normalizeInviteCode(text);
  if (!isInviteCode(code)) throw new AppError('VALIDATION_ERROR', copy.invites.format);
  const inviteRef = doc(db, paths.invite(code));
  try {
    return await runTransaction(db, async (tx) => {
      const invite = (await tx.get(inviteRef)).data() as Invite | undefined;
      if (!invite) throw new AppError('INVITE_NOT_FOUND', copy.invites.notFound);
      if (invite.createdBy === writer.uid) throw new AppError('ALREADY_MEMBER', copy.invites.already);
      if (invite.status === 'used') throw new AppError('INVITE_USED', copy.invites.used);
      if (invite.expiresAt.toMillis() <= Date.now()) throw new AppError('INVITE_EXPIRED', copy.invites.expired);

      tx.update(doc(db, paths.pet(invite.petId)), {
        memberUids: [invite.createdBy, writer.uid],
        pendingInviteCode: null,
        ...updatedAudit(writer),
      });
      tx.set(doc(db, paths.subDoc(invite.petId, 'members', writer.uid)), {
        uid: writer.uid,
        role: 'member',
        displayName: writer.displayName,
        email: writer.email,
        joinedAt: serverTimestamp(),
        inviteCode: code,
      });
      tx.update(inviteRef, { status: 'used', usedBy: writer.uid, usedAt: serverTimestamp() });
      return invite.petName;
    });
  } catch (error) {
    throw friendlier(error, copy.invites.offlineJoin, copy.invites.notFound);
  }
}
