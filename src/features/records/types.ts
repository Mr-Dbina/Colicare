import type { Audit } from '@/lib/audit';
import type { GroomingService, MedicineRoute, PreventiveType } from '@/lib/constants';
import type { Timestamp } from '@/lib/firebase';

type Saved<T> = T & Audit & { id: string };

export type PreventiveInput = {
  type: PreventiveType;
  name: string | null;
  doneDate: string;
  intervalMonths: number;
  nextDueDate: string;
  note: string | null;
};

export type Medicine = {
  name: string;
  dose: string | null;
  route: MedicineRoute | null;
  frequency: string | null;
  days: number | null;
  response: string | null;
};

type TreatmentInput = {
  date: string;
  notes: string | null;
  clinic: string | null;
  doctor: string | null;
  treatment: string | null;
  outcome: string | null;
  followUpDate: string | null;
  medicines: Medicine[];
};
export type HospitalInput = TreatmentInput & { kind: 'hospital'; reason: string };
export type EmergencyInput = TreatmentInput & {
  kind: 'emergency';
  time: string | null;
  whatHappened: string;
  symptoms: string | null;
};
export type GroomingInput = {
  kind: 'grooming';
  date: string;
  notes: string | null;
  groomer: string | null;
  services: GroomingService[];
  nextGroomDate: string | null;
};
export type VisitInput = HospitalInput | EmergencyInput | GroomingInput;

export type LabInput = {
  date: string;
  testName: string;
  value: string | null;
  unit: string | null;
  referenceRange: string | null;
  note: string | null;
};

export type WeightInput = { date: string; weightKg: number; note: string | null };

export type Preventive = Saved<PreventiveInput>;
export type Visit = Saved<HospitalInput> | Saved<EmergencyInput> | Saved<GroomingInput>;
export type Lab = Saved<LabInput>;
export type Weight = Saved<WeightInput>;
export type Member = {
  id: string;
  uid: string;
  role: 'owner' | 'member';
  displayName: string;
  email: string;
  joinedAt: Timestamp | null;
  inviteCode: string | null;
};

export type PetRecords = {
  preventive: Preventive[];
  visits: Visit[];
  labs: Lab[];
  weights: Weight[];
  members: Member[];
};
