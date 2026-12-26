import type { Audit } from '@/lib/audit';
import { COATS, MAX_PHOTO_CHARS, SEXES, type Coat, type Sex } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { cleanTexts, compactErrors, pastDateError, textErrors, type Errors } from '@/lib/fields';
import type { Timestamp } from '@/lib/firebase';

const TEXT_LIMITS = {
  breed: 60,
  color: 60,
  microchip: 40,
  allergies: 500,
  conditions: 500,
  vetName: 80,
  vetPhone: 30,
  insurance: 120,
  notes: 1000,
};

export type PetInput = Record<keyof typeof TEXT_LIMITS, string | null> & {
  name: string;
  photoDataUrl: string | null;
  sex: Sex;
  birthDate: string | null;
  sterilized: boolean;
  coat: Coat;
};

export type Pet = PetInput &
  Audit & {
    id: string;
    ownerId: string;
    memberUids: string[];
    pendingInviteCode: string | null;
    deletedAt: Timestamp | null;
  };

// All breeds share the one breed field, because the rules accept no other. A fraction such as 1/2 is not split.
export function splitBreeds(breed: string | null): string[] {
  const breeds = (breed ?? '')
    .split(/×|(?<!\d)\/|\sx\s/i)
    .map((part) => part.trim())
    .filter(Boolean);
  return breeds.length > 0 ? breeds : [''];
}

export function joinBreeds(breeds: string[]): string {
  return breeds
    .map((breed) => breed.trim())
    .filter(Boolean)
    .join(' × ');
}

export function cleanPet(input: PetInput): PetInput {
  return {
    ...cleanTexts(input, TEXT_LIMITS),
    name: input.name.trim(),
    photoDataUrl: input.photoDataUrl,
    sex: input.sex,
    birthDate: input.birthDate,
    sterilized: input.sterilized,
    coat: input.coat,
  };
}

export function petErrors(input: PetInput, today: string): Errors {
  const name = input.name.trim();
  return compactErrors({
    ...textErrors(input, TEXT_LIMITS),
    name: name.length >= 1 && name.length <= 40 ? undefined : copy.validation.petName,
    birthDate: input.birthDate === null ? undefined : pastDateError(input.birthDate, today),
    sex: SEXES.includes(input.sex) ? undefined : copy.validation.choose,
    coat: COATS.includes(input.coat) ? undefined : copy.validation.choose,
    photoDataUrl: (input.photoDataUrl?.length ?? 0) > MAX_PHOTO_CHARS ? copy.validation.photoTooLarge : undefined,
  });
}
