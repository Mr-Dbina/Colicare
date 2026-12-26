import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirestore, setLogLevel } from 'firebase/firestore';

setLogLevel('error');

const PROJECT_ID = 'demo-colicare-rules';
const OWNER = 'owner-uid';
const CO = 'co-uid';
const OUTSIDER = 'outsider-uid';
const PET = 'pet-papu';
const PET2 = 'pet-puma';
const CODE = 'ABCD2345KJ';
const CODE2 = 'EFGH2345KJ';
const RULES = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: RULES, host: '127.0.0.1', port: 8085 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

type AuthContext = ReturnType<RulesTestEnvironment['authenticatedContext']>;
type TestFirestore = ReturnType<AuthContext['firestore']>;
type AnonContext = ReturnType<RulesTestEnvironment['unauthenticatedContext']>;
const authContexts = new Map<string, AuthContext>();
const authDbs = new Map<string, TestFirestore>();
const authDb = (uid: string): TestFirestore => {
  let context = authContexts.get(uid);
  if (!context) {
    context = testEnv.authenticatedContext(uid);
    authContexts.set(uid, context);
  }
  let db = authDbs.get(uid);
  if (!db) {
    db = context.firestore();
    authDbs.set(uid, db);
  }
  return db;
};
let anonContext: AnonContext | null = null;
let anonFirestore: TestFirestore | null = null;
const anonDb = (): TestFirestore => {
  anonContext ??= testEnv.unauthenticatedContext();
  anonFirestore ??= anonContext.firestore() as TestFirestore;
  return anonFirestore;
};

const createdAt = () => Timestamp.fromMillis(Date.now());
const future = (hours = 23) => Timestamp.fromMillis(Date.now() + hours * 3_600_000);
const past = () => Timestamp.fromMillis(Date.now() - 3_600_000);

function auditCreate(uid: string, name: string) {
  return {
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedByName: name,
    updatedAt: serverTimestamp(),
  };
}

function auditUpdate(uid: string, name: string) {
  return {
    updatedBy: uid,
    updatedByName: name,
    updatedAt: serverTimestamp(),
  };
}

function userData(uid: string, displayName: string, email = `${uid}@colicare.test`) {
  return {
    uid,
    displayName,
    email,
    preferredUnit: 'kg',
    remindersEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function petCreate(uid = OWNER, overrides: Record<string, unknown> = {}) {
  return {
    name: 'Papu',
    photoDataUrl: null,
    breed: null,
    sex: 'male',
    birthDate: null,
    color: null,
    microchip: null,
    sterilized: false,
    allergies: null,
    conditions: null,
    vetName: null,
    vetPhone: null,
    insurance: null,
    notes: null,
    coat: 'charcoal',
    ownerId: uid,
    memberUids: [uid],
    pendingInviteCode: null,
    deletedAt: null,
    ...auditCreate(uid, uid === OWNER ? 'Chris' : 'Sam'),
    ...overrides,
  };
}

function memberCreate(
  uid: string,
  role: 'owner' | 'member',
  inviteCode: string | null = null,
  displayName = uid === OWNER ? 'Chris' : 'Sam',
) {
  return {
    uid,
    role,
    displayName,
    email: `${uid}@colicare.test`,
    joinedAt: serverTimestamp(),
    inviteCode,
  };
}

function preventiveData(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    type: 'vaccine',
    name: 'Rabies',
    doneDate: '2026-01-10',
    intervalMonths: 12,
    nextDueDate: '2027-01-10',
    note: null,
    ...auditCreate(uid, uid === OWNER ? 'Chris' : 'Sam'),
    ...overrides,
  };
}

function visitData(uid: string, kind: 'hospital' | 'emergency' | 'grooming', overrides: Record<string, unknown> = {}) {
  const audit = auditCreate(uid, uid === OWNER ? 'Chris' : 'Sam');
  if (kind === 'hospital') {
    return {
      kind,
      date: '2026-02-01',
      notes: null,
      reason: 'Checkup',
      clinic: null,
      doctor: null,
      treatment: null,
      outcome: null,
      followUpDate: null,
      medicines: [],
      ...audit,
      ...overrides,
    };
  }
  if (kind === 'emergency') {
    return {
      kind,
      date: '2026-02-01',
      time: '14:30',
      notes: null,
      whatHappened: 'Ate something',
      clinic: null,
      doctor: null,
      symptoms: null,
      treatment: null,
      outcome: null,
      followUpDate: null,
      medicines: [],
      ...audit,
      ...overrides,
    };
  }
  return {
    kind,
    date: '2026-02-01',
    notes: null,
    groomer: null,
    services: ['bath'],
    nextGroomDate: null,
    ...audit,
    ...overrides,
  };
}

function labData(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    date: '2026-02-01',
    testName: 'CBC',
    value: 'Normal',
    unit: null,
    referenceRange: null,
    note: null,
    ...auditCreate(uid, uid === OWNER ? 'Chris' : 'Sam'),
    ...overrides,
  };
}

function weightData(uid: string, date = '2026-02-01', overrides: Record<string, unknown> = {}) {
  return {
    date,
    weightKg: 12.4,
    note: null,
    ...auditCreate(uid, uid === OWNER ? 'Chris' : 'Sam'),
    ...overrides,
  };
}

function inviteData(uid: string, code: string, overrides: Record<string, unknown> = {}) {
  return {
    code,
    petId: PET,
    petName: 'Papu',
    createdBy: uid,
    ownerName: 'Chris',
    status: 'active',
    createdAt: serverTimestamp(),
    expiresAt: future(),
    usedBy: null,
    usedAt: null,
    ...overrides,
  };
}

async function seedUser(uid: string, name: string) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', uid), {
      uid,
      displayName: name,
      email: `${uid}@colicare.test`,
      preferredUnit: 'kg',
      remindersEnabled: true,
      createdAt: createdAt(),
      updatedAt: createdAt(),
    });
  });
}

async function seedPet(
  petId = PET,
  overrides: Record<string, unknown> = {},
  memberUids: string[] = [OWNER],
  ownerId = memberUids[0] ?? OWNER,
) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'pets', petId), {
      name: petId === PET ? 'Papu' : 'Puma',
      photoDataUrl: null,
      breed: null,
      sex: 'male',
      birthDate: null,
      color: null,
      microchip: null,
      sterilized: false,
      allergies: null,
      conditions: null,
      vetName: null,
      vetPhone: null,
      insurance: null,
      notes: null,
      coat: 'charcoal',
      ownerId,
      memberUids,
      pendingInviteCode: null,
      deletedAt: null,
      createdBy: ownerId,
      createdAt: createdAt(),
      updatedBy: ownerId,
      updatedByName: 'Chris',
      updatedAt: createdAt(),
      ...overrides,
    });
  });
}

async function seedMember(
  petId: string,
  uid: string,
  role: 'owner' | 'member' = 'member',
  inviteCode: string | null = null,
) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'pets', petId, 'members', uid), {
      uid,
      role,
      displayName: uid === OWNER ? 'Chris' : 'Sam',
      email: `${uid}@colicare.test`,
      joinedAt: createdAt(),
      inviteCode,
    });
  });
}

async function seedInvite(code = CODE, overrides: Record<string, unknown> = {}) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'invites', code), {
      code,
      petId: PET,
      petName: 'Papu',
      createdBy: OWNER,
      ownerName: 'Chris',
      status: 'active',
      createdAt: createdAt(),
      expiresAt: future(),
      usedBy: null,
      usedAt: null,
      ...overrides,
    });
  });
}

async function seedSharedPet() {
  await seedPet(PET, {}, [OWNER, CO]);
  await seedMember(PET, OWNER, 'owner');
  await seedMember(PET, CO, 'member', CODE);
}

async function seedRecord(
  sub: 'preventive' | 'visits' | 'labs' | 'weights',
  id: string,
  data: Record<string, unknown>,
) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'pets', PET, sub, id), {
      ...data,
      createdBy: OWNER,
      createdAt: createdAt(),
      updatedBy: OWNER,
      updatedByName: 'Chris',
      updatedAt: createdAt(),
    });
  });
}

describe('users', () => {
  it('lets a user create, read, and update only their own profile', async () => {
    const db = authDb(OWNER);
    await assertSucceeds(setDoc(doc(db, 'users', OWNER), userData(OWNER, 'Chris')));
    await assertSucceeds(getDoc(doc(db, 'users', OWNER)));
    await assertSucceeds(updateDoc(doc(db, 'users', OWNER), { displayName: 'Chris B', updatedAt: serverTimestamp() }));
    await assertFails(getDoc(doc(authDb(OUTSIDER), 'users', OWNER)));
    await assertFails(updateDoc(doc(authDb(OUTSIDER), 'users', OWNER), { displayName: 'Mallory', updatedAt: serverTimestamp() }));
    await assertFails(getDocs(collection(db, 'users')));
    await assertFails(deleteDoc(doc(db, 'users', OWNER)));
  });

  it('denies signed-out access and invalid profile values', async () => {
    const db = authDb(OWNER);
    await assertFails(setDoc(doc(anonDb(), 'users', OWNER), userData(OWNER, 'Chris')));
    await assertFails(setDoc(doc(db, 'users', OUTSIDER), userData(OUTSIDER, 'Sam')));
    await assertFails(setDoc(doc(db, 'users', OWNER), userData(OWNER, 'Chris', '')));
    await assertFails(
      setDoc(doc(db, 'users', OWNER), { ...userData(OWNER, 'Chris'), preferredUnit: 'stone' }),
    );
    await assertFails(
      setDoc(doc(db, 'users', OWNER), { ...userData(OWNER, 'Chris'), uid: 'other-uid' }),
    );
  });
});

describe('pets and members', () => {
  it('creates a pet with its owner member in one batch and reads it as a member', async () => {
    const db = authDb(OWNER);
    const batch = writeBatch(db);
    batch.set(doc(db, 'pets', PET), petCreate(OWNER));
    batch.set(doc(db, 'pets', PET, 'members', OWNER), memberCreate(OWNER, 'owner'));
    await assertSucceeds(batch.commit());

    await assertSucceeds(getDoc(doc(db, 'pets', PET)));
    await assertSucceeds(getDoc(doc(db, 'pets', PET, 'members', OWNER)));
    const q = query(
      collection(db, 'pets'),
      where('memberUids', 'array-contains', OWNER),
      where('deletedAt', '==', null),
    );
    await assertSucceeds(getDocs(q));
  });

  it('denies outsider and signed-out reads, and list without member filter', async () => {
    await seedPet(PET);
    await seedMember(PET, OWNER, 'owner');
    await assertFails(getDoc(doc(authDb(OUTSIDER), 'pets', PET)));
    await assertFails(getDoc(doc(authDb(OUTSIDER), 'pets', PET, 'members', OWNER)));
    await assertFails(getDoc(doc(anonDb(), 'pets', PET)));
    await assertFails(getDocs(collection(authDb(OWNER), 'pets')));
    await assertFails(getDocs(collection(authDb(OUTSIDER), 'pets')));
    await assertFails(
      getDocs(collection(anonDb(), 'pets')),
    );
  });

  it('enforces pet create invariants and validation', async () => {
    const db = authDb(OWNER);
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { memberUids: [OWNER, CO] })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { ownerId: CO })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { createdBy: CO })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { name: '' })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { name: 'a'.repeat(41) })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { sex: 'other' })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { coat: 'purple' })));
    await assertFails(
      setDoc(doc(db, 'pets', PET), petCreate(OWNER, { birthDate: '10-01-2026' })),
    );
    await assertFails(
      setDoc(doc(db, 'pets', PET), petCreate(OWNER, { photoDataUrl: 'data:image/png;base64,AAAA' })),
    );
    const bigPhoto = `data:image/jpeg;base64,${'A'.repeat(600_001)}`;
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { photoDataUrl: bigPhoto })));
    await assertFails(setDoc(doc(db, 'pets', PET), petCreate(OWNER, { pendingInviteCode: 'bad' })));
  });

  it('allows member basics edits and denies immutable field changes', async () => {
    await seedSharedPet();
    const ownerDb = authDb(OWNER);
    const coDb = authDb(CO);
    await assertSucceeds(updateDoc(doc(coDb, 'pets', PET), { notes: 'Allergic to chicken', ...auditUpdate(CO, 'Sam') }));
    await assertSucceeds(getDoc(doc(coDb, 'pets', PET)));
    await assertFails(updateDoc(doc(coDb, 'pets', PET), { ownerId: CO, ...auditUpdate(CO, 'Sam') }));
    await assertFails(updateDoc(doc(coDb, 'pets', PET), { memberUids: [OWNER, OUTSIDER], ...auditUpdate(CO, 'Sam') }));
    await assertFails(updateDoc(doc(coDb, 'pets', PET), { createdBy: CO, ...auditUpdate(CO, 'Sam') }));
    await assertFails(updateDoc(doc(ownerDb, 'pets', PET), { name: '' , ...auditUpdate(OWNER, 'Chris') }));
    await assertFails(updateDoc(doc(ownerDb, 'pets', PET), { notes: 'x' }));
    await assertFails(updateDoc(doc(authDb(OUTSIDER), 'pets', PET), { notes: 'hack', ...auditUpdate(OUTSIDER, 'Mallory') }));
  });

  it('allows only the owner to soft delete and denies hard delete', async () => {
    await seedSharedPet();
    await seedRecord('preventive', 'v1', preventiveData(OWNER));
    await assertFails(deleteDoc(doc(authDb(OWNER), 'pets', PET)));
    await assertFails(
      updateDoc(doc(authDb(CO), 'pets', PET), {
        deletedAt: serverTimestamp(),
        ...auditUpdate(CO, 'Sam'),
      }),
    );
    await assertSucceeds(
      updateDoc(doc(authDb(OWNER), 'pets', PET), {
        deletedAt: serverTimestamp(),
        ...auditUpdate(OWNER, 'Chris'),
      }),
    );
    await assertFails(getDoc(doc(authDb(OWNER), 'pets', PET)));
    await assertFails(getDoc(doc(authDb(CO), 'pets', PET)));
    await assertFails(getDoc(doc(authDb(OWNER), 'pets', PET, 'preventive', 'v1')));
    await assertFails(getDocs(collection(authDb(OWNER), 'pets', PET, 'preventive')));
    await assertFails(createPreventive(authDb(OWNER), 'v2'));
    await assertFails(updateDoc(doc(authDb(OWNER), 'pets', PET, 'preventive', 'v1'), { note: 'no', ...auditUpdate(OWNER, 'Chris') }));
    await assertFails(deleteDoc(doc(authDb(OWNER), 'pets', PET, 'preventive', 'v1')));
    await assertFails(getDoc(doc(authDb(CO), 'pets', PET, 'members', OWNER)));
  });

  it('allows owner removal of co-parent and denies co-parent admin changes', async () => {
    await seedSharedPet();
    const coDb = authDb(CO);
    await assertFails(deleteDoc(doc(coDb, 'pets', PET, 'members', OWNER)));
    await assertFails(updateDoc(doc(coDb, 'pets', PET), { memberUids: [OWNER], ...auditUpdate(CO, 'Sam') }));

    const ownerDb = authDb(OWNER);
    const batch = writeBatch(ownerDb);
    batch.delete(doc(ownerDb, 'pets', PET, 'members', CO));
    batch.update(doc(ownerDb, 'pets', PET), {
      memberUids: [OWNER],
      ...auditUpdate(OWNER, 'Chris'),
    });
    await assertSucceeds(batch.commit());
    await assertFails(getDoc(doc(coDb, 'pets', PET)));
    await assertFails(getDoc(doc(coDb, 'pets', PET, 'members', OWNER)));
    await assertFails(updateDoc(doc(ownerDb, 'pets', PET, 'members', OWNER), { displayName: 'X', joinedAt: serverTimestamp() }));
  });

  it('denies member document updates even for the owner', async () => {
    await seedSharedPet();
    await assertFails(
      updateDoc(doc(authDb(OWNER), 'pets', PET, 'members', CO), { displayName: 'Renamed' }),
    );
  });
});

describe('invites', () => {
  it('lets the owner create and revoke an invite only with the pet pending code', async () => {
    await seedPet(PET);
    await seedMember(PET, OWNER, 'owner');
    const db = authDb(OWNER);
    const batch = writeBatch(db);
    batch.set(doc(db, 'invites', CODE), inviteData(OWNER, CODE));
    batch.update(doc(db, 'pets', PET), {
      pendingInviteCode: CODE,
      ...auditUpdate(OWNER, 'Chris'),
    });
    await assertSucceeds(batch.commit());

    await assertSucceeds(getDoc(doc(authDb(CO), 'invites', CODE)));
    await assertFails(getDoc(doc(anonDb(), 'invites', CODE)));
    await assertFails(getDocs(collection(db, 'invites')));
    await assertFails(getDocs(collection(authDb(CO), 'invites')));

    await assertFails(deleteDoc(doc(db, 'invites', CODE)));

    const revoke = writeBatch(db);
    revoke.delete(doc(db, 'invites', CODE));
    revoke.update(doc(db, 'pets', PET), {
      pendingInviteCode: null,
      ...auditUpdate(OWNER, 'Chris'),
    });
    await assertSucceeds(revoke.commit());
  });

  it('denies non-owner invite create, expired/overlong invites, and invites for full pets', async () => {
    await seedPet(PET);
    await seedMember(PET, OWNER, 'owner');
    await assertFails(
      setDoc(doc(authDb(CO), 'invites', CODE), inviteData(CO, CODE)),
    );
    await assertFails(setDoc(doc(anonDb(), 'invites', CODE), inviteData(OWNER, CODE)));

    const overlong = writeBatch(authDb(OWNER));
    overlong.set(doc(authDb(OWNER), 'invites', CODE), inviteData(OWNER, CODE, { expiresAt: Timestamp.fromMillis(Date.now() + 25 * 3_600_000) }));
    overlong.update(doc(authDb(OWNER), 'pets', PET), { pendingInviteCode: CODE, ...auditUpdate(OWNER, 'Chris') });
    await assertFails(overlong.commit());

    const expiredBatch = writeBatch(authDb(OWNER));
    expiredBatch.set(doc(authDb(OWNER), 'invites', CODE), inviteData(OWNER, CODE, { expiresAt: past() }));
    expiredBatch.update(doc(authDb(OWNER), 'pets', PET), { pendingInviteCode: CODE, ...auditUpdate(OWNER, 'Chris') });
    await assertFails(expiredBatch.commit());

    const wrongCode = writeBatch(authDb(OWNER));
    wrongCode.set(doc(authDb(OWNER), 'invites', CODE), inviteData(OWNER, CODE, { code: 'BAD' }));
    wrongCode.update(doc(authDb(OWNER), 'pets', PET), { pendingInviteCode: CODE, ...auditUpdate(OWNER, 'Chris') });
    await assertFails(wrongCode.commit());

    await seedPet(PET2, {}, [OWNER, CO]);
    await seedMember(PET2, OWNER, 'owner');
    await seedMember(PET2, CO, 'member');
    const dbfull = authDb(OWNER);
    const full = writeBatch(dbfull);
    full.set(doc(dbfull, 'invites', CODE2), inviteData(OWNER, CODE2, { petId: PET2 }));
    full.update(doc(dbfull, 'pets', PET2), { pendingInviteCode: CODE2, ...auditUpdate(OWNER, 'Chris') });
    await assertFails(full.commit());
  });

  it('allows a joined co-parent to edit records until invitation expiry and rejects third join', async () => {
    await seedPet(PET, { pendingInviteCode: CODE });
    await seedMember(PET, OWNER, 'owner');
    await seedInvite(CODE);
    const coDb = authDb(CO);
    await assertSucceeds(
      runTransaction(coDb, async (tx) => {
        tx.update(doc(coDb, 'pets', PET), {
          memberUids: [OWNER, CO],
          pendingInviteCode: null,
          ...auditUpdate(CO, 'Sam'),
        });
        tx.set(doc(coDb, 'pets', PET, 'members', CO), memberCreate(CO, 'member', CODE));
        tx.update(doc(coDb, 'invites', CODE), {
          status: 'used',
          usedBy: CO,
          usedAt: serverTimestamp(),
        });
      }),
    );
    await assertSucceeds(createPreventive(coDb, 'v1', CO));

    // A third furparent cannot change memberUids or create a member doc.
    await seedInvite(CODE2);
    const outsiderDb = authDb(OUTSIDER);
    await assertFails(
      runTransaction(outsiderDb, async (tx) => {
        tx.update(doc(outsiderDb, 'pets', PET), {
          memberUids: [OWNER, OUTSIDER],
          pendingInviteCode: null,
          ...auditUpdate(OUTSIDER, 'Mallory'),
        });
        tx.set(doc(outsiderDb, 'pets', PET, 'members', OUTSIDER), memberCreate(OUTSIDER, 'member', CODE2));
        tx.update(doc(outsiderDb, 'invites', CODE2), {
          status: 'used',
          usedBy: OUTSIDER,
          usedAt: serverTimestamp(),
        });
      }),
    );
    await assertFails(createPreventive(outsiderDb, 'v-outsider'));
  });

  it('rejects expired, used, revoked, and own-code joins', async () => {
    await seedPet(PET, { pendingInviteCode: CODE });
    await seedMember(PET, OWNER, 'owner');
    await seedInvite(CODE, { expiresAt: past() });
    const coDb = authDb(CO);
    await assertFails(
      runTransaction(coDb, async (tx) => {
        tx.update(doc(coDb, 'pets', PET), { memberUids: [OWNER, CO], pendingInviteCode: null, ...auditUpdate(CO, 'Sam') });
        tx.set(doc(coDb, 'pets', PET, 'members', CO), memberCreate(CO, 'member', CODE));
        tx.update(doc(coDb, 'invites', CODE), { status: 'used', usedBy: CO, usedAt: serverTimestamp() });
      }),
    );

    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, 'invites', CODE), {
        code: CODE,
        petId: PET,
        petName: 'Papu',
        createdBy: OWNER,
        ownerName: 'Chris',
        status: 'used',
        createdAt: createdAt(),
        expiresAt: future(),
        usedBy: CO,
        usedAt: createdAt(),
      });
    });
    const outsiderDb = authDb(OUTSIDER);
    await assertFails(
      runTransaction(outsiderDb, async (tx) => {
        tx.update(doc(outsiderDb, 'pets', PET), { memberUids: [OWNER, OUTSIDER], pendingInviteCode: null, ...auditUpdate(OUTSIDER, 'Mallory') });
        tx.set(doc(outsiderDb, 'pets', PET, 'members', OUTSIDER), memberCreate(OUTSIDER, 'member', CODE));
        tx.update(doc(outsiderDb, 'invites', CODE), { status: 'used', usedBy: OUTSIDER, usedAt: serverTimestamp() });
      }),
    );

    await seedInvite(CODE2);
    await assertFails(
      runTransaction(authDb(OUTSIDER), async (tx) => {
        const db = authDb(OUTSIDER);
        tx.update(doc(db, 'pets', PET), { memberUids: [OWNER, OUTSIDER], pendingInviteCode: null, ...auditUpdate(OUTSIDER, 'Mallory') });
        tx.set(doc(db, 'pets', PET, 'members', OUTSIDER), memberCreate(OUTSIDER, 'member', CODE2));
        tx.update(doc(db, 'invites', CODE2), { status: 'used', usedBy: OUTSIDER, usedAt: serverTimestamp() });
      }),
    );

    const ownerDb = authDb(OWNER);
    await assertFails(
      runTransaction(ownerDb, async (tx) => {
        tx.update(doc(ownerDb, 'pets', PET), { memberUids: [OWNER, OWNER], pendingInviteCode: null, ...auditUpdate(OWNER, 'Chris') });
        tx.set(doc(ownerDb, 'pets', PET, 'members', OWNER), memberCreate(OWNER, 'member', CODE2));
        tx.update(doc(ownerDb, 'invites', CODE2), { status: 'used', usedBy: OWNER, usedAt: serverTimestamp() });
      }),
    );
  });
});

async function createPreventive(db: TestFirestore, id: string, uid = OWNER) {
  await setDoc(doc(db, 'pets', PET, 'preventive', id), preventiveData(uid));
}

describe('records', () => {
  it('allows members to CRUD preventive records and denies outsiders', async () => {
    await seedSharedPet();
    const ownerDb = authDb(OWNER);
    const coDb = authDb(CO);
    await assertSucceeds(createPreventive(ownerDb, 'v1'));
    await assertSucceeds(getDoc(doc(ownerDb, 'pets', PET, 'preventive', 'v1')));
    await assertSucceeds(getDocs(collection(coDb, 'pets', PET, 'preventive')));
    await assertSucceeds(
      updateDoc(doc(coDb, 'pets', PET, 'preventive', 'v1'), {
        note: 'Booster done',
        ...auditUpdate(CO, 'Sam'),
      }),
    );
    await assertSucceeds(deleteDoc(doc(coDb, 'pets', PET, 'preventive', 'v1')));

    const outsiderDb = authDb(OUTSIDER);
    await assertFails(getDoc(doc(outsiderDb, 'pets', PET, 'preventive', 'v1')));
    await assertFails(createPreventive(outsiderDb, 'v2', OUTSIDER));
    await assertFails(getDocs(collection(anonDb(), 'pets', PET, 'preventive')));
  });

  it('validates preventive fields, audit fields, and immutable type', async () => {
    await seedSharedPet();
    const db = authDb(OWNER);
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad1'), preventiveData(OWNER, { type: 'other' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad2'), preventiveData(OWNER, { name: '' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad3'), preventiveData(OWNER, { type: 'deworming', name: 'X' })));
    await assertSucceeds(setDoc(doc(db, 'pets', PET, 'preventive', 'ok1'), preventiveData(OWNER, { type: 'deworming', name: '' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad4'), preventiveData(OWNER, { doneDate: '2026-1-1' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad5'), preventiveData(OWNER, { intervalMonths: 0 })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad6'), preventiveData(OWNER, { intervalMonths: 61 })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad7'), preventiveData(OWNER, { nextDueDate: '2025-01-01' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad8'), { ...preventiveData(OWNER), createdBy: CO }));
    await assertFails(setDoc(doc(db, 'pets', PET, 'preventive', 'bad9'), { ...preventiveData(OWNER), createdAt: Timestamp.now() }));
    await assertFails(
      updateDoc(doc(db, 'pets', PET, 'preventive', 'ok1'), { type: 'vaccine', name: 'Rabies', ...auditUpdate(OWNER, 'Chris') }),
    );
    await assertFails(updateDoc(doc(db, 'pets', PET, 'preventive', 'ok1'), { note: 'x' }));
  });

  it('validates visits for all kinds and the medicine cap', async () => {
    await seedSharedPet();
    const db = authDb(OWNER);
    await assertSucceeds(setDoc(doc(db, 'pets', PET, 'visits', 'h1'), visitData(OWNER, 'hospital')));
    await assertSucceeds(setDoc(doc(db, 'pets', PET, 'visits', 'e1'), visitData(OWNER, 'emergency')));
    await assertSucceeds(setDoc(doc(db, 'pets', PET, 'visits', 'g1'), visitData(OWNER, 'grooming')));
    await assertSucceeds(setDoc(doc(db, 'pets', PET, 'visits', 'g2'), visitData(OWNER, 'grooming', { services: [], notes: 'Bath only' })));

    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'h-bad1'), visitData(OWNER, 'hospital', { reason: '' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'h-bad2'), visitData(OWNER, 'hospital', { medicines: Array.from({ length: 11 }, (_, i) => ({ name: `m${i}` })) })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'e-bad1'), visitData(OWNER, 'emergency', { whatHappened: '' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'e-bad2'), visitData(OWNER, 'emergency', { time: '25:99' })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'g-bad1'), visitData(OWNER, 'grooming', { services: ['bath', 'spa'] })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'g-bad2'), visitData(OWNER, 'grooming', { services: [], notes: null })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'g-bad3'), visitData(OWNER, 'grooming', { medicines: [{ name: 'x' }] })));
    await assertFails(setDoc(doc(db, 'pets', PET, 'visits', 'bad-kind'), { ...visitData(OWNER, 'hospital'), kind: 'other' }));
    await assertFails(
      updateDoc(doc(db, 'pets', PET, 'visits', 'h1'), { kind: 'emergency', ...auditUpdate(OWNER, 'Chris') }),
    );
    await assertFails(
      updateDoc(doc(db, 'pets', PET, 'visits', 'h1'), { date: '2026-02-02', ...auditUpdate(OWNER, 'Chris') }),
    );
  });

  it('validates labs and weights including doc ID date binding', async () => {
    await seedSharedPet();
    const coDb = authDb(CO);
    await assertSucceeds(setDoc(doc(coDb, 'pets', PET, 'labs', 'l1'), labData(CO)));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'labs', 'l2'), labData(CO, { testName: '' })));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'labs', 'l3'), labData(CO, { date: '2026/01/01' })));
    await assertSucceeds(updateDoc(doc(coDb, 'pets', PET, 'labs', 'l1'), { note: 'Updated', ...auditUpdate(CO, 'Sam') }));

    await assertSucceeds(setDoc(doc(coDb, 'pets', PET, 'weights', '2026-02-01'), weightData(CO, '2026-02-01')));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'weights', '2026-02-02'), weightData(CO, '2026-02-01')));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'weights', 'not-a-date'), weightData(CO, 'not-a-date')));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'weights', '2026-02-03'), weightData(CO, '2026-02-03', { weightKg: 0 })));
    await assertFails(setDoc(doc(coDb, 'pets', PET, 'weights', '2026-02-03'), weightData(CO, '2026-02-03', { weightKg: 500 })));
    await assertSucceeds(updateDoc(doc(coDb, 'pets', PET, 'weights', '2026-02-01'), { weightKg: 12.8, ...auditUpdate(CO, 'Sam') }));
  });

  it('applies member-only access to visits, labs, weights, members, and unknown paths', async () => {
    await seedSharedPet();
    await seedRecord('visits', 'r1', visitData(OWNER, 'hospital'));
    await seedRecord('labs', 'r1', labData(OWNER));
    await seedRecord('weights', '2026-02-01', weightData(OWNER));
    const coDb = authDb(CO);

    for (const [sub, id] of [['visits', 'r1'], ['labs', 'r1'], ['weights', '2026-02-01']] as const) {
      const path = `pets/${PET}/${sub}`;
      for (const db of [authDb(OUTSIDER), anonDb()]) {
        await assertFails(getDoc(doc(db, path, id)));
        await assertFails(getDocs(collection(db, path)));
        await assertFails(updateDoc(doc(db, path, id), auditUpdate(OUTSIDER, 'Mallory')));
        await assertFails(deleteDoc(doc(db, path, id)));
      }
      await assertSucceeds(getDoc(doc(coDb, path, id)));
      await assertSucceeds(getDocs(collection(coDb, path)));
      await assertFails(updateDoc(doc(coDb, path, id), { createdBy: CO, ...auditUpdate(CO, 'Sam') }));
      await assertSucceeds(updateDoc(doc(coDb, path, id), auditUpdate(CO, 'Sam')));
      await assertSucceeds(deleteDoc(doc(coDb, path, id)));
    }

    await assertFails(setDoc(doc(authDb(OUTSIDER), 'pets', PET, 'visits', 'x'), visitData(OUTSIDER, 'hospital')));
    await assertFails(setDoc(doc(authDb(OUTSIDER), 'pets', PET, 'labs', 'x'), labData(OUTSIDER)));
    await assertFails(setDoc(doc(authDb(OUTSIDER), 'pets', PET, 'weights', '2026-02-01'), weightData(OUTSIDER)));

    await assertSucceeds(getDocs(collection(coDb, 'pets', PET, 'members')));
    await assertFails(getDocs(collection(authDb(OUTSIDER), 'pets', PET, 'members')));
    // Removing a member without updating memberUids in the same batch would leave them with access.
    await assertFails(deleteDoc(doc(authDb(OWNER), 'pets', PET, 'members', CO)));

    await assertFails(getDoc(doc(authDb(OWNER), 'unknown', 'x')));
    await assertFails(setDoc(doc(authDb(OWNER), 'unknown', 'x'), { a: 1 }));
  });
});
