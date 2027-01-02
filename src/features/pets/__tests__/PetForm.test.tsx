import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { pickDate } from '@/lib/testing/pickDate';

import { PetForm } from '../PetForm';
import type { Pet } from '../petSchema';

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDialog = jest.fn();
const mockPick = jest.fn();
const mockBack = jest.fn();
const mockToast = jest.fn();
const mockRetry = jest.fn();
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' };
let mockProfile: typeof ANA | undefined;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: mockProfile, retryProfile: mockRetry }),
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ offline: false }) }));
jest.mock('@/components/Toast', () => ({ showToast: (text: string) => mockToast(text) }));
jest.mock('../pets', () => ({
  createPet: (...args: unknown[]) => mockCreate(...args),
  updatePet: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('@/components/DialogHost', () => ({ showDialog: (dialog: object) => mockDialog(dialog) }));
jest.mock('../photo', () => ({ pickPhoto: () => mockPick() }));

const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save pet' }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const pickBirthDate = (date: string) => pickDate('Birth date', date);

beforeEach(() => {
  mockProfile = ANA;
  for (const mock of [mockCreate, mockUpdate, mockDialog, mockPick, mockBack, mockRetry, mockToast]) mock.mockReset();
  mockCreate.mockReturnValue({ petId: 'papu', saved: new Promise(() => {}) });
  mockUpdate.mockReturnValue(new Promise(() => {}));
});

describe('Add dog form', () => {
  // Offline, the save only settles after reconnecting, so the form must not wait for it.
  it('saves the dog and closes without waiting for the server', async () => {
    await render(<PetForm />);
    await type('Name', 'Papu');
    await type('Breed or species', 'Aspin');
    await pickBirthDate('2022-07-19');
    await fireEvent.press(screen.getByRole('radio', { name: 'Female' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Yes' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Sage' }));
    await save();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Papu',
        breed: 'Aspin',
        birthDate: '2022-07-19',
        sex: 'female',
        sterilized: true,
        coat: 'sage',
        photoDataUrl: null,
      }),
      ANA,
    );
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('needs only a name', async () => {
    await render(<PetForm />);
    await type('Name', 'Papu');
    await save();
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ birthDate: null, sex: 'unknown', coat: 'charcoal' });
  });

  it('saves once when Save is tapped twice', async () => {
    await render(<PetForm />);
    await type('Name', 'Papu');
    await save();
    await save();
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('shows field errors and saves nothing', async () => {
    await render(<PetForm />);
    await save();
    expect(screen.getByText('Enter a name of 1 to 40 characters.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
    await type('Name', 'Papu');
    expect(screen.queryByText('Enter a name of 1 to 40 characters.')).toBeNull();
  });

  it('adds and removes a photo, and explains one that is too large', async () => {
    mockPick.mockResolvedValueOnce('data:image/jpeg;base64,abc');
    await render(<PetForm />);
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo' }));
    expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();
    mockPick.mockRejectedValueOnce(new Error('unreadable'));
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
  });

  it('says so when the server refuses the dog later', async () => {
    mockCreate.mockReturnValue({ petId: 'papu', saved: Promise.reject(new Error('denied')) });
    await render(<PetForm />);
    await type('Name', 'Papu');
    await act(async () => save());
    expect(mockDialog).toHaveBeenCalledWith({ title: "Papu wasn't saved", body: expect.any(String) });
  });

  it('keeps the form open and retries when the profile is missing', async () => {
    mockProfile = undefined;
    await render(<PetForm />);
    await type('Name', 'Papu');
    await save();
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('Breeds', () => {
  const add = () => fireEvent.press(screen.getByRole('button', { name: '+ Add another breed' }));
  const savedBreed = () => mockCreate.mock.calls[0][0].breed;

  it('saves several breeds as one text and ignores a blank one', async () => {
    await render(<PetForm />);
    await type('Name', 'Papu');
    await type('Breed or species', 'Shih Tzu');
    await add();
    await type('Breed 2', 'Poodle');
    await add();
    await save();
    expect(savedBreed()).toBe('Shih Tzu × Poodle');
  });

  it('removes the chosen breed', async () => {
    await render(<PetForm />);
    expect(screen.queryByRole('button', { name: /^Remove breed/ })).toBeNull();
    await type('Name', 'Papu');
    await type('Breed or species', 'Shih Tzu');
    await add();
    await type('Breed 2', 'Poodle');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove breed, Shih Tzu' }));
    expect(screen.getByLabelText('Breed or species').props.value).toBe('Poodle');
    await save();
    expect(savedBreed()).toBe('Poodle');
  });

  // The rules allow 60 characters for all breeds together.
  it('explains when the breeds are too long together', async () => {
    await render(<PetForm />);
    await type('Name', 'Papu');
    await type('Breed or species', 'x'.repeat(30));
    await add();
    await type('Breed 2', 'y'.repeat(30));
    await save();
    expect(screen.getByText('Keep all breeds together to 60 characters or fewer.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe('Edit dog form', () => {
  const PAPU = {
    id: 'papu',
    ownerId: 'ana',
    name: 'Papu',
    breed: 'Aspin',
    birthDate: '2022-07-19',
    sex: 'male',
    sterilized: true,
    color: null,
    photoDataUrl: null,
    coat: 'sky',
  } as Pet;

  // The calendar offers no future day, but a phone with a wrong clock can have saved one.
  it('refuses a saved birth date in the future', async () => {
    await render(<PetForm pet={{ ...PAPU, birthDate: '2099-01-01' }} />);
    await save();
    expect(screen.getByText("This date can't be in the future.")).toBeTruthy();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('starts with the saved details', async () => {
    await render(<PetForm pet={PAPU} />);
    expect(screen.getByRole('header', { name: 'Edit basics' })).toBeTruthy();
    expect(screen.getByLabelText('Name').props.value).toBe('Papu');
    expect(screen.getByRole('button', { name: 'Birth date' })).toHaveTextContent('Jul 19, 2022');
    expect(screen.getByRole('radio', { name: 'Male' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sky' })).toBeChecked();
  });

  // updatePet sends what differs from the dog it is given. Comparing with the newest dog
  // would undo what the other furparent changed while this form was open.
  it('saves against the dog as it was when the form opened', async () => {
    const { rerender } = await render(<PetForm pet={PAPU} />);
    await type('Breed or species', 'Poodle');
    await rerender(<PetForm pet={{ ...PAPU, color: 'Brown' }} />);
    await save();
    expect(mockUpdate.mock.calls).toEqual([[PAPU, expect.objectContaining({ breed: 'Poodle', color: null }), ANA]]);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('opens saved breeds in their own fields and keeps the saved text when they are not touched', async () => {
    const mixed = { ...PAPU, breed: 'Shih Tzu / Poodle' };
    await render(<PetForm pet={mixed} />);
    expect(screen.getByLabelText('Breed or species').props.value).toBe('Shih Tzu');
    expect(screen.getByLabelText('Breed 2').props.value).toBe('Poodle');
    await type('Name', 'Papi');
    await save();
    expect(mockUpdate.mock.calls[0][1]).toMatchObject({ name: 'Papi', breed: 'Shih Tzu / Poodle' });
  });

  it('says so when the server refuses the change later', async () => {
    mockUpdate.mockRejectedValue(new Error('denied'));
    await render(<PetForm pet={PAPU} />);
    await act(async () => save());
    expect(mockDialog).toHaveBeenCalledWith({ title: "Papu wasn't saved", body: expect.any(String) });
  });
});
