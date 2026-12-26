import { serverTimestamp, type Profile, type Timestamp } from './firebase';

export type Writer = Pick<Profile, 'uid' | 'displayName' | 'email'>;

export type Audit = {
  createdBy: string;
  // null on this phone until the server confirms the write.
  createdAt: Timestamp | null;
  updatedBy: string;
  updatedByName: string;
  updatedAt: Timestamp | null;
};

export function updatedAudit(writer: Writer) {
  return { updatedBy: writer.uid, updatedByName: writer.displayName, updatedAt: serverTimestamp() };
}

export function createdAudit(writer: Writer) {
  return { createdBy: writer.uid, createdAt: serverTimestamp(), ...updatedAudit(writer) };
}
