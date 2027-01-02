import { fireEvent, render, screen } from '@testing-library/react-native';

import { AddSheet } from '../AddSheet';

const mockPush = jest.fn();
let mockPets: { id: string; name: string }[] | undefined;
jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ pets: mockPets }) }));

const PAPU = { id: 'papu', name: 'Papu' };
const form = (petId: string) => ({ pathname: '/pets/[petId]/preventive', params: { petId } });
const onClose = jest.fn();
beforeEach(() => {
  mockPets = [PAPU];
  mockPush.mockReset();
  onClose.mockReset();
});

describe('Add sheet', () => {
  it('closes and opens the Add dog form', async () => {
    await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add pet' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/pets/new');
  });

  it('opens Preventive care directly for the only dog', async () => {
    await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Preventive care' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush.mock.calls).toEqual([[form('papu')]]);
  });

  it('asks which dog when there are more, and starts over after closing', async () => {
    mockPets = [PAPU, { id: 'puma', name: 'Puma' }];
    await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Preventive care' }));
    expect(screen.getByRole('header', { name: 'Which pet?' })).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockPush.mock.calls).toEqual([[form('puma')]]);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('header', { name: 'Add' })).toBeTruthy();
  });

  it.each([
    ['Hospital visit', 'hospital'],
    ['Emergency', 'emergency'],
    ['Grooming', 'grooming'],
  ])('opens %s for the chosen dog', async (name, kind) => {
    mockPets = [PAPU, { id: 'puma', name: 'Puma' }];
    await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name }));
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockPush.mock.calls).toEqual([[{ pathname: '/pets/[petId]/visit', params: { petId: 'puma', kind } }]]);
  });

  it.each([
    ['Lab result', 'lab'],
    ['Weight', 'weight'],
  ])('opens %s for the only dog, and for the chosen one', async (name, page) => {
    const { rerender } = await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name }));
    expect(mockPush.mock.calls).toEqual([[{ pathname: `/pets/[petId]/${page}`, params: { petId: 'papu' } }]]);
    mockPets = [PAPU, { id: 'puma', name: 'Puma' }];
    await rerender(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name }));
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: `/pets/[petId]/${page}`, params: { petId: 'puma' } });
  });

  it.each([[[]], [undefined]])('disables records without a dog (%p)', async (pets) => {
    mockPets = pets;
    await render(<AddSheet open onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Preventive care, Add a pet first' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Emergency, Add a pet first' })).toBeDisabled();
  });

  it('closes and opens Join with code, also without a dog', async () => {
    mockPets = [];
    await render(<AddSheet open onClose={onClose} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Join with code' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush.mock.calls).toEqual([['/join']]);
  });
});
