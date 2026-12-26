// Runs the app's own write functions against the real rules. The JS SDK stands in for the
// React Native Firebase package, which only runs on a phone.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, serverTimestamp, setLogLevel, Timestamp, updateDoc, type Firestore } from 'firebase/firestore';

import { saveProfile } from '@/features/auth/profile';
import { createInvite, redeemInvite, revokeInvite } from '@/features/owners/invites';
import { removeMember } from '@/features/owners/members';
import type { Pet, PetInput } from '@/features/pets/petSchema';
import { createPet, softDeletePet, updatePet, watchMyPets } from '@/features/pets/pets';
import { addLab, updateLab } from '@/features/records/labs';
import { addPreventive, markDoneInput, updatePreventive } from '@/features/records/preventive';
import { deleteRecord, watchSub } from '@/features/records/store';
import type { EmergencyInput, GroomingInput, HospitalInput, PetRecords, VisitInput } from '@/features/records/types';
import { addVisit, updateVisit } from '@/features/records/visits';
import { saveWeight } from '@/features/records/weights';
import type { PetSubcollection } from '@/lib/paths';

let mockDb: unknown;
jest.mock('@/lib/firebase', () => {
  const sdk = jest.requireActual('firebase/firestore');
  return Object.defineProperty({ ...sdk }, 'db', { get: () => mockDb });
});
jest.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => randomBytes(count) }), { virtual: true });

setLogLevel('silent');

const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@colicare.test' };
const BEN = { uid: 'ben', displayName: 'Ben', email: 'ben@colicare.test' };
const CAT = { uid: 'cat', displayName: 'Cat', email: 'cat@colicare.test' };

const PAPU: PetInput = {
  name: ' Papu ',
  photoDataUrl: null,
  breed: ' ',
  sex: 'male',
  birthDate: '2020-02-29',
  color: null,
  microchip: null,
  sterilized: true,
  allergies: null,
  conditions: null,
  vetName: null,
  vetPhone: null,
  insurance: null,
  notes: 'Likes ice',
  coat: 'charcoal',
};

let testEnv: RulesTestEnvironment;
const dbs = new Map<string, unknown>();

// Which account the app code is signed in as.
function signInAs({ uid }: { uid: string }) {
  if (!dbs.has(uid)) dbs.set(uid, testEnv.authenticatedContext(uid).firestore());
  mockDb = dbs.get(uid);
}

async function read<T>(path: string): Promise<T | undefined> {
  let data: unknown;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    data = (await getDoc(doc(context.firestore(), path))).data();
  });
  return data as T | undefined;
}

async function rows<S extends PetSubcollection>(petId: string, sub: S): Promise<PetRecords[S]> {
  let found: unknown;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const snapshot = await getDocs(collection(context.firestore(), `pets/${petId}/${sub}`));
    found = snapshot.docs.map((row) => ({ ...row.data(), id: row.id }));
  });
  return found as PetRecords[S];
}

async function newPet(): Promise<Pet> {
  signInAs(ANA);
  const { petId, saved } = createPet(PAPU, ANA);
  await saved;
  return { ...(await read<Pet>(`pets/${petId}`))!, id: petId };
}

async function sharedPet(): Promise<Pet> {
  const { id } = await newPet();
  const code = await createInvite(id, ANA);
  signInAs(BEN);
  await redeemInvite(code, BEN);
  return { ...(await read<Pet>(`pets/${id}`))!, id };
}

const denied = { code: 'permission-denied' };

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-colicare-data',
    firestore: { rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
afterAll(() => testEnv.cleanup());
beforeEach(async () => {
  // New clients too: an old one still lists dogs of earlier tests from its cache.
  dbs.clear();
  await testEnv.clearFirestore();
});

describe('settings', () => {
  const saved = { uid: 'ana', displayName: 'Ana', email: ANA.email, preferredUnit: 'kg', remindersEnabled: true };
  beforeEach(async () => {
    signInAs(ANA);
    const now = serverTimestamp();
    await setDoc(doc(mockDb as Firestore, 'users/ana'), { ...saved, createdAt: now, updatedAt: now });
  });

  it.each([{ displayName: 'Ana Reyes' }, { preferredUnit: 'lb' as const }, { remindersEnabled: false }])(
    'saves %p and nothing else',
    async (change) => {
      await saveProfile('ana', change);
      expect(await read('users/ana')).toMatchObject({ ...saved, ...change });
    },
  );

  it("refuses another account's settings", async () => {
    signInAs(BEN);
    await expect(saveProfile('ana', { preferredUnit: 'lb' })).rejects.toMatchObject(denied);
  });
});

describe('pets', () => {
  it('creates a dog with its owner member and trimmed fields', async () => {
    const pet = await newPet();
    expect(pet).toMatchObject({ name: 'Papu', breed: null, notes: 'Likes ice', ownerId: 'ana', memberUids: ['ana'] });
    expect(await rows(pet.id, 'members')).toMatchObject([{ uid: 'ana', role: 'owner', email: ANA.email }]);
  });

  it('saves only the changed fields, so edits by two furparents both stay', async () => {
    const pet = await sharedPet();
    await updatePet(pet, { ...PAPU, name: 'Papu', color: 'Brown' }, BEN);
    signInAs(ANA);
    await updatePet(pet, { ...PAPU, name: 'Papu II' }, ANA);
    expect(await read(`pets/${pet.id}`)).toMatchObject({ name: 'Papu II', color: 'Brown', updatedByName: 'Ana' });
  });

  it('accepts several breeds in the one breed field, up to its limit', async () => {
    const pet = await newPet();
    const breed = `Shih Tzu × ${'P'.repeat(49)}`;
    expect(breed).toHaveLength(60);
    await updatePet(pet, { ...PAPU, breed }, ANA);
    expect(await read(`pets/${pet.id}`)).toMatchObject({ name: 'Papu', breed });
  });

  it('writes nothing when nothing changed', async () => {
    const pet = await newPet();
    await updatePet(pet, PAPU, ANA);
    expect((await read<Pet>(`pets/${pet.id}`))!.updatedAt).toEqual(pet.updatedAt);
  });

  it('lets only the owner delete a dog, which then leaves the list', async () => {
    const pet = await sharedPet();
    await expect(softDeletePet(pet.id, BEN)).rejects.toMatchObject(denied);

    signInAs(ANA);
    const lists: string[][] = [];
    const errors: unknown[] = [];
    const stop = watchMyPets(
      'ana',
      (pets) => lists.push(pets.map(({ id }) => id)),
      (error) => errors.push(error),
    );
    await softDeletePet(pet.id, ANA);
    stop();
    expect(lists).toContainEqual([pet.id]);
    expect(lists.at(-1)).toEqual([]);
    expect(errors).toEqual([]);
  });
});

describe('records', () => {
  const medicine = {
    name: ' Activated charcoal ',
    dose: '1 tab',
    route: 'oral',
    frequency: null,
    days: 3,
    response: 'Calmer',
  } as const;
  const hospital: HospitalInput = {
    kind: 'hospital',
    date: '2026-02-01',
    reason: 'Checkup',
    notes: null,
    clinic: ' ',
    doctor: null,
    treatment: null,
    outcome: null,
    followUpDate: '2026-02-08',
    medicines: [medicine],
  };
  const { reason: _reason, ...treatment } = hospital;
  const emergency: EmergencyInput = {
    ...treatment,
    kind: 'emergency',
    time: '23:15',
    whatHappened: 'Ate something',
    symptoms: null,
    medicines: [medicine, { ...medicine, name: 'Saline', route: 'injection' }],
  };
  const grooming: GroomingInput = {
    kind: 'grooming',
    date: '2026-02-01',
    notes: null,
    groomer: null,
    services: ['bath', 'nails'],
    nextGroomDate: '2026-03-01',
  };

  it('Mark done adds a new record and leaves the old one unchanged', async () => {
    const pet = await newPet();
    const rabies = {
      type: 'vaccine',
      name: 'Rabies',
      doneDate: '2025-01-10',
      intervalMonths: 12,
      nextDueDate: '2026-01-10',
      note: null,
    } as const;
    await addPreventive(pet.id, rabies, ANA);
    const [old] = await rows(pet.id, 'preventive');
    await addPreventive(pet.id, markDoneInput(old, '2026-01-31'), ANA);
    const all = await rows(pet.id, 'preventive');
    expect(all).toHaveLength(2);
    expect(all).toContainEqual(old);
    expect(all).toContainEqual(expect.objectContaining({ doneDate: '2026-01-31', nextDueDate: '2027-01-31' }));
  });

  it('edits and deletes a preventive record', async () => {
    const pet = await newPet();
    // A leftover vaccine name must not reach a deworming record, because the rules refuse it.
    const input = {
      type: 'deworming',
      name: 'Rabies',
      doneDate: '2026-01-10',
      intervalMonths: 3,
      nextDueDate: '2026-04-10',
      note: null,
    } as const;
    await addPreventive(pet.id, input, ANA);
    const [saved] = await rows(pet.id, 'preventive');
    expect(saved.name).toBeNull();
    await updatePreventive(pet.id, saved, { ...input, note: ' Gave half ' }, ANA);
    expect(await rows(pet.id, 'preventive')).toMatchObject([{ note: 'Gave half', createdBy: 'ana' }]);
    await deleteRecord(pet.id, 'preventive', saved.id);
    expect(await rows(pet.id, 'preventive')).toEqual([]);
  });

  it('sends only the changed preventive fields, and nothing when none changed', async () => {
    const pet = await newPet();
    const input = {
      type: 'vaccine',
      name: 'Rabies',
      doneDate: '2026-01-10',
      intervalMonths: 12,
      nextDueDate: '2027-01-10',
      note: null,
    } as const;
    await addPreventive(pet.id, input, ANA);
    const [opened] = await rows(pet.id, 'preventive');
    await updatePreventive(pet.id, opened, { ...input, note: 'Left leg' }, ANA);
    // This second form was opened before the note was saved.
    await updatePreventive(pet.id, opened, { ...input, nextDueDate: '2027-02-01' }, ANA);
    const [both] = await rows(pet.id, 'preventive');
    expect(both).toMatchObject({ note: 'Left leg', nextDueDate: '2027-02-01' });
    await updatePreventive(pet.id, both, { ...both, note: ' Left leg ' }, ANA);
    expect(await rows(pet.id, 'preventive')).toEqual([both]);
  });

  it.each<VisitInput>([hospital, emergency, grooming])('saves and edits a visit ($kind)', async (input) => {
    const pet = await newPet();
    await addVisit(pet.id, input, ANA);
    const [saved] = await rows(pet.id, 'visits');
    expect(saved).toMatchObject({ kind: input.kind, date: '2026-02-01' });
    if (saved.kind !== 'grooming')
      expect(saved).toMatchObject({
        clinic: null,
        medicines: [{ name: 'Activated charcoal' }, {}].slice(0, saved.medicines.length),
      });
    await updateVisit(pet.id, saved, { ...input, notes: 'Fine now' }, ANA);
    expect(await rows(pet.id, 'visits')).toMatchObject([{ notes: 'Fine now' }]);
    await expect(updateVisit(pet.id, saved, { ...input, date: '2026-01-01' }, ANA)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('sends only the changed visit fields, and nothing when none changed', async () => {
    const pet = await sharedPet();
    signInAs(ANA);
    await addVisit(pet.id, hospital, ANA);
    const [opened] = await rows(pet.id, 'visits');
    if (opened.kind !== 'hospital') throw new Error('wrong kind');
    await updateVisit(pet.id, opened, { ...opened, medicines: [...opened.medicines, medicine] }, ANA);
    // Ben opened the form before Ana saved.
    signInAs(BEN);
    await updateVisit(pet.id, opened, { ...opened, doctor: 'Dr. Cruz' }, BEN);
    const [both] = await rows(pet.id, 'visits');
    expect(both).toMatchObject({ doctor: 'Dr. Cruz', medicines: [{}, {}], updatedBy: 'ben', createdBy: 'ana' });
    await updateVisit(pet.id, both, { ...both }, ANA);
    expect(await rows(pet.id, 'visits')).toEqual([both]);
  });

  it('does not count the same services in another order as a change', async () => {
    const pet = await newPet();
    await addVisit(pet.id, grooming, ANA);
    const [saved] = await rows(pet.id, 'visits');
    await updateVisit(pet.id, saved, { ...grooming, services: ['nails', 'bath'] }, ANA);
    expect(await rows(pet.id, 'visits')).toEqual([saved]);
  });

  it('saves 10 medicines with every field at its limit', async () => {
    const pet = await newPet();
    const long = (length: number) => 'x'.repeat(length);
    const full = { name: long(60), dose: long(40), route: 'oral', frequency: long(40), days: 365, response: long(200) };
    const medicines = Array.from({ length: 10 }, () => full) as HospitalInput['medicines'];
    await addVisit(pet.id, { ...hospital, medicines }, ANA);
    expect(await rows(pet.id, 'visits')).toMatchObject([{ medicines }]);
  });

  it('saves and edits a lab result', async () => {
    const pet = await newPet();
    const lab = { date: '2026-02-01', testName: 'CBC', value: '<0.1', unit: '', referenceRange: null, note: null };
    await addLab(pet.id, lab, ANA);
    const [saved] = await rows(pet.id, 'labs');
    await updateLab(pet.id, saved, { ...lab, date: '2026-01-30' }, ANA);
    expect(await rows(pet.id, 'labs')).toMatchObject([{ date: '2026-01-30', value: '<0.1', unit: null }]);
  });

  it('sends only the changed lab and weight fields, and nothing when none changed', async () => {
    const pet = await sharedPet();
    signInAs(ANA);
    const date = '2026-02-01';
    await addLab(pet.id, { date, testName: 'CBC', value: null, unit: null, referenceRange: null, note: null }, ANA);
    await saveWeight(pet.id, { date, weightKg: 12.4, note: null }, undefined, ANA);
    const [lab] = await rows(pet.id, 'labs');
    const [weight] = await rows(pet.id, 'weights');
    await updateLab(pet.id, lab, { ...lab, value: '12' }, ANA);
    await saveWeight(pet.id, { ...weight, weightKg: 12.9 }, weight, ANA);
    // Ben opened both forms before Ana saved.
    signInAs(BEN);
    await updateLab(pet.id, lab, { ...lab, note: 'Fasted' }, BEN);
    await saveWeight(pet.id, { ...weight, note: 'After food' }, weight, BEN);
    const [bothLab] = await rows(pet.id, 'labs');
    const [bothWeight] = await rows(pet.id, 'weights');
    expect(bothLab).toMatchObject({ value: '12', note: 'Fasted', createdBy: 'ana', updatedBy: 'ben' });
    expect(bothWeight).toMatchObject({ weightKg: 12.9, note: 'After food', createdBy: 'ana', updatedBy: 'ben' });
    signInAs(ANA);
    await updateLab(pet.id, bothLab, bothLab, ANA);
    await saveWeight(pet.id, bothWeight, bothWeight, ANA);
    expect(await rows(pet.id, 'labs')).toEqual([bothLab]);
    expect(await rows(pet.id, 'weights')).toEqual([bothWeight]);
  });

  it('replaces the weight of the same day and keeps who created it', async () => {
    const pet = await sharedPet();
    await saveWeight(pet.id, { date: '2026-02-01', weightKg: 12.4, note: null }, undefined, BEN);
    const [saved] = await rows(pet.id, 'weights');
    signInAs(ANA);
    await saveWeight(pet.id, { date: '2026-02-01', weightKg: 12.9, note: null }, saved, ANA);
    expect(await rows(pet.id, 'weights')).toMatchObject([
      { id: '2026-02-01', weightKg: 12.9, createdBy: 'ben', updatedBy: 'ana' },
    ]);
  });
});

describe('invites', () => {
  it('shares a dog, then the owner removes the co-parent and can invite again', async () => {
    const pet = await sharedPet();
    expect(pet).toMatchObject({ memberUids: ['ana', 'ben'], pendingInviteCode: null });
    expect(await rows(pet.id, 'members')).toHaveLength(2);

    signInAs(ANA);
    await expect(createInvite(pet.id, ANA)).rejects.toMatchObject({ code: 'CONFLICT' });
    await removeMember(pet, 'ben', ANA);
    expect(await read(`pets/${pet.id}`)).toMatchObject({ memberUids: ['ana'] });
    expect(await rows(pet.id, 'members')).toMatchObject([{ uid: 'ana' }]);
    await expect(createInvite(pet.id, ANA)).resolves.toHaveLength(10);
  });

  it('takes the dog off the phone of a removed co-parent, who cannot remove the owner', async () => {
    const pet = await sharedPet();
    await expect(removeMember(pet, 'ana', BEN)).rejects.toMatchObject(denied);
    let shown: string[] | undefined;
    let refused: unknown;
    const stop = watchMyPets(
      'ben',
      (pets) => (shown = pets.map(({ id }) => id)),
      (error) => (refused = error),
    );
    const until = async (done: () => boolean) => {
      for (let i = 0; i < 100 && !done(); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
      expect(done()).toBe(true);
    };
    await until(() => shown?.[0] === pet.id);

    signInAs(ANA);
    await removeMember(pet, 'ben', ANA);
    // DataProvider signs the co-parent out in both cases.
    await until(() => shown?.length === 0 || refused !== undefined);
    stop();
    signInAs(BEN);
    const error = await new Promise((resolve) => watchSub(pet.id, 'visits', () => {}, resolve));
    expect(error).toMatchObject(denied);
  });

  it('accepts a code typed with spaces, dashes and small letters, and returns the dog name', async () => {
    const { id } = await newPet();
    const code = await createInvite(id, ANA);
    signInAs(BEN);
    await expect(redeemInvite(` ${code.slice(0, 5).toLowerCase()}-${code.slice(5)} `, BEN)).resolves.toBe('Papu');
  });

  it('explains each code that cannot be used', async () => {
    const { id } = await newPet();
    const first = await createInvite(id, ANA);
    await expect(redeemInvite(first, ANA)).rejects.toMatchObject({ code: 'ALREADY_MEMBER' });

    const second = await createInvite(id, ANA);
    signInAs(BEN);
    await expect(redeemInvite('ABC', BEN)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(redeemInvite(first, BEN)).rejects.toMatchObject({ code: 'INVITE_NOT_FOUND' });
    await redeemInvite(second, BEN);
    signInAs(CAT);
    await expect(redeemInvite(second, CAT)).rejects.toMatchObject({ code: 'INVITE_USED' });
  });

  it('refuses an expired code, a revoked code, and a code the dog no longer points to', async () => {
    const { id } = await newPet();
    const expired = await createInvite(id, ANA);
    await testEnv.withSecurityRulesDisabled((context) =>
      updateDoc(doc(context.firestore(), `invites/${expired}`), { expiresAt: Timestamp.fromMillis(Date.now() - 1000) }),
    );
    signInAs(BEN);
    await expect(redeemInvite(expired, BEN)).rejects.toMatchObject({ code: 'INVITE_EXPIRED' });

    signInAs(ANA);
    const revoked = await createInvite(id, ANA);
    await revokeInvite(id, revoked, ANA);
    expect(await read<Pet>(`pets/${id}`)).toMatchObject({ pendingInviteCode: null });

    const orphan = await createInvite(id, ANA);
    await testEnv.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), `pets/${id}`), { pendingInviteCode: null }, { merge: true }),
    );
    signInAs(BEN);
    await expect(redeemInvite(revoked, BEN)).rejects.toMatchObject({ code: 'INVITE_NOT_FOUND' });
    await expect(redeemInvite(orphan, BEN)).rejects.toMatchObject({ code: 'INVITE_NOT_FOUND' });
  });
});

it('gives a non-member a denied error on the record listener', async () => {
  const { id } = await newPet();
  signInAs(CAT);
  const error = await new Promise((resolve) => watchSub(id, 'labs', () => {}, resolve));
  expect(error).toMatchObject(denied);
});
