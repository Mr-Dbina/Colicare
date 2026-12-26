import { getApps, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getFirestore, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';

// Refuse to run unless the emulator host is set so this script can never touch the real project.
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulatorHost) {
  throw new Error('FIRESTORE_EMULATOR_HOST is not set. Run through firebase emulators:exec or export the emulator host.');
}

function parseHost(hostPort: string): { host: string; port: number } {
  const [host = '127.0.0.1', portRaw = '8085'] = hostPort.split(':');
  return { host, port: Number(portRaw) || 8085 };
}

async function main() {
  const app = getApps()[0] ?? initializeApp({ projectId: 'demo-colicare-rules' });
  const db = getFirestore(app);
  const { host, port } = parseHost(emulatorHost!);
  connectFirestoreEmulator(db, host, port);

  const now = Date.now();
  const day = (offsetDays: number) => {
    const date = new Date(now + offsetDays * 86_400_000);
    return date.toISOString().slice(0, 10);
  };
  const audit = {
    updatedBy: 'owner-uid',
    updatedByName: 'Chris',
    updatedAt: serverTimestamp(),
  };
  const created = {
    ...audit,
    createdBy: 'owner-uid',
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users/owner-uid'), {
    uid: 'owner-uid',
    displayName: 'Chris',
    email: 'owner@colicare.test',
    preferredUnit: 'kg',
    remindersEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'users/co-uid'), {
    uid: 'co-uid',
    displayName: 'Sam',
    email: 'coparent@colicare.test',
    preferredUnit: 'kg',
    remindersEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const petBase = {
    name: 'Papu',
    sex: 'male',
    sterilized: false,
    coat: 'charcoal',
    ownerId: 'owner-uid',
    memberUids: ['owner-uid', 'co-uid'],
    pendingInviteCode: null,
    deletedAt: null,
    createdBy: 'owner-uid',
    createdAt: serverTimestamp(),
    ...audit,
  };
  await setDoc(doc(db, 'pets/pet-papu'), petBase);
  await setDoc(doc(db, 'pets/pet-papu/members/owner-uid'), {
    uid: 'owner-uid',
    role: 'owner',
    displayName: 'Chris',
    email: 'owner@colicare.test',
    joinedAt: serverTimestamp(),
    inviteCode: null,
  });
  await setDoc(doc(db, 'pets/pet-papu/members/co-uid'), {
    uid: 'co-uid',
    role: 'member',
    displayName: 'Sam',
    email: 'coparent@colicare.test',
    joinedAt: serverTimestamp(),
    inviteCode: 'ABCD2345KJ',
  });

  await setDoc(doc(db, 'pets/pet-papu/preventive/vaccine-rabies'), {
    type: 'vaccine',
    name: 'Rabies',
    doneDate: day(-30),
    intervalMonths: 12,
    nextDueDate: day(335),
    ...created,
  });
  await setDoc(doc(db, 'pets/pet-papu/preventive/deworming'), {
    type: 'deworming',
    name: '',
    doneDate: day(-20),
    intervalMonths: 3,
    nextDueDate: day(70),
    ...created,
  });
  await setDoc(doc(db, 'pets/pet-papu/visits/visit-emergency'), {
    kind: 'emergency',
    date: day(-5),
    time: '14:30',
    whatHappened: 'Ate something, mouth bubbled',
    doctor: 'Dr. Reyes',
    medicines: [{ name: 'X', response: 'Bubbles stopped in 20 minutes' }],
    ...created,
  });
  await setDoc(doc(db, 'pets/pet-papu/visits/visit-groom'), {
    kind: 'grooming',
    date: day(-10),
    groomer: 'Paw Spa',
    services: ['bath', 'nails'],
    nextGroomDate: day(50),
    ...created,
  });
  await setDoc(doc(db, 'pets/pet-papu/labs/lab-cbc'), {
    date: day(-7),
    testName: 'CBC',
    value: 'Normal',
    ...created,
  });
  await setDoc(doc(db, 'pets/pet-papu/weights/' + day(-2)), {
    date: day(-2),
    weightKg: 12.4,
    ...created,
  });

  const inviteExpiry = Timestamp.fromMillis(now + 23 * 3_600_000);
  await setDoc(doc(db, 'invites/ABCD2345KJ'), {
    code: 'ABCD2345KJ',
    petId: 'pet-papu',
    petName: 'Papu',
    createdBy: 'owner-uid',
    ownerName: 'Chris',
    status: 'active',
    createdAt: serverTimestamp(),
    expiresAt: inviteExpiry,
    usedBy: null,
    usedAt: null,
  });

  console.log('Emulator seed data written for demo-colicare-rules.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
