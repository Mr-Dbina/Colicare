export type PetSubcollection = 'members' | 'preventive' | 'visits' | 'labs' | 'weights';

// The only place that spells out Firestore paths.
export const paths = {
  user: (uid: string) => `users/${uid}`,
  pets: 'pets',
  pet: (petId: string) => `pets/${petId}`,
  sub: (petId: string, sub: PetSubcollection) => `pets/${petId}/${sub}`,
  subDoc: (petId: string, sub: PetSubcollection, id: string) => `pets/${petId}/${sub}/${id}`,
  invite: (code: string) => `invites/${code}`,
};
