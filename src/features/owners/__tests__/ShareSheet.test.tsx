import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';

import { DialogHost } from '@/components/DialogHost';
import type { Pet } from '@/features/pets/petSchema';
import { AppError } from '@/lib/errors';

import { ShareSheet } from '../ShareSheet';

const mockCreate = jest.fn();
const mockRevoke = jest.fn();
const mockWatch = jest.fn();
const mockRemove = jest.fn();
const mockCopy = jest.fn();
const mockRetry = jest.fn();
let mockAuth: object;
let mockData: object;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: (text: string) => mockCopy(text) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('../members', () => ({ removeMember: (...args: unknown[]) => mockRemove(...args) }));
jest.mock('../invites', () => ({
  createInvite: (...args: unknown[]) => mockCreate(...args),
  revokeInvite: (...args: unknown[]) => mockRevoke(...args),
  watchInvite: (...args: unknown[]) => mockWatch(...args),
}));

const NOW = new Date(2026, 5, 15, 9).getTime();
const HOUR = 60 * 60 * 1000;
const CODE = 'ABCD2345KJ';
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' };
const at = { toMillis: () => 1 };
const PAPU = { id: 'papu', name: 'Papu', ownerId: 'ana', memberUids: ['ana'], pendingInviteCode: null, updatedAt: at };
const INVITED = { ...PAPU, pendingInviteCode: CODE };
const FULL = { ...PAPU, memberUids: ['ana', 'ben'] };
const OWNER = { id: 'ana', uid: 'ana', role: 'owner', displayName: 'Ana' };
const BEN = { id: 'ben', uid: 'ben', role: 'member', displayName: 'Ben' };
const OFFLINE = 'Sending an invite needs internet.';

const share = jest.spyOn(Share, 'share');
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => act(async () => fireEvent.press(button(name)));
const buttons = () => screen.getAllByRole('button');
const sheet = (pet: object) => (
  <>
    <ShareSheet open pet={pet as Pet} onClose={jest.fn()} />
    <DialogHost />
  </>
);
const invite = (left: number, more: object = {}) => ({
  code: CODE,
  status: 'active',
  expiresAt: { toMillis: () => NOW + left },
  ...more,
});
// Answers the invite listener, as Firestore does.
const answerInvite = (value: unknown) => act(async () => mockWatch.mock.lastCall![1](value));
const showInvite = async (left = 23.5 * HOUR) => {
  const view = await render(sheet(INVITED));
  await answerInvite(invite(left));
  return view;
};
const answer = press;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  for (const mock of [mockCreate, mockRevoke, mockWatch, mockRemove, mockCopy, mockRetry, share]) {
    mock.mockReset();
  }
  mockWatch.mockReturnValue(() => {});
  share.mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  mockCopy.mockResolvedValue(true);
  mockAuth = { user: { uid: 'ana' }, profile: ANA, retryProfile: mockRetry };
  mockData = { records: { papu: { members: [OWNER] } }, failed: false, offline: false };
});
afterEach(() => jest.useRealTimers());

describe('Share sheet without a code', () => {
  it('shows the members and creates a code', async () => {
    let finish = () => {};
    mockCreate.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await render(sheet(PAPU));
    expect(screen.getByRole('header', { name: 'Papu · Shared with' })).toBeTruthy();
    expect(screen.getByText('You · Creator')).toBeTruthy();
    expect(screen.getByText('1 of 2 furparents')).toBeTruthy();
    await press('Create invite code');
    expect(mockCreate.mock.calls).toEqual([['papu', ANA]]);
    expect(button('Create invite code')).toBeBusy();
    await act(async () => finish());
    expect(button('Create invite code')).not.toBeBusy();
  });

  it.each([
    new AppError('OFFLINE', OFFLINE, true),
    new AppError('CONFLICT', 'This pet already has 2 furparents.'),
    new AppError('INTERNAL_ERROR', 'Something went wrong. Please try again.'),
  ])('shows why no code was created ($code)', async (error) => {
    mockCreate.mockRejectedValue(error);
    await render(sheet(PAPU));
    await press('Create invite code');
    expect(screen.getByText(error.message)).toBeTruthy();
    expect(button('Create invite code')).toBeEnabled();
  });

  it('cannot create a code while offline', async () => {
    mockData = { ...mockData, offline: true };
    await render(sheet(PAPU));
    expect(screen.getByText(OFFLINE)).toBeTruthy();
    expect(button('Create invite code')).toBeDisabled();
  });

  // The server would still see the old code or the removed furparent.
  it('waits for the last change of the dog to reach the server', async () => {
    await render(sheet({ ...PAPU, updatedAt: null }));
    expect(button('Create invite code')).toBeDisabled();
  });

  it('retries a missing profile instead of creating a code', async () => {
    mockAuth = { ...mockAuth, profile: undefined };
    await render(sheet(PAPU));
    await press('Create invite code');
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('shows a loading state until the members have loaded', async () => {
    mockData = { ...mockData, records: {} };
    await render(sheet(PAPU));
    expect(screen.getByLabelText('Loading')).toBeTruthy();
  });
});

describe('Share sheet with a code', () => {
  it('loads the code first, and stops listening when closed', async () => {
    const stop = jest.fn();
    mockWatch.mockReturnValue(stop);
    const { rerender } = await render(sheet(INVITED));
    expect(mockWatch.mock.lastCall![0]).toBe(CODE);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    await rerender(<ShareSheet open={false} pet={INVITED as unknown as Pet} onClose={jest.fn()} />);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it.each([
    [24 * HOUR + 5000, 'Expires in 24 h'],
    [23.5 * HOUR, 'Expires in 23 h'],
    [HOUR, 'Expires in 1 h'],
    [HOUR - 1, 'Expires in 59 min'],
    [5000, 'Expires in 1 min'],
  ])('shows the code and the time left (%d ms)', async (left, text) => {
    await showInvite(left);
    expect(screen.getByText(CODE)).toBeTruthy();
    expect(screen.getByLabelText('A B C D 2 3 4 5 K J')).toBeTruthy();
    expect(screen.getByText(text)).toBeTruthy();
  });

  // At 200% the 10 characters would not fit on one line of the box.
  it('limits how large the code gets, so it stays on one line', async () => {
    await showInvite();
    expect(screen.getByText(CODE).props.maxFontSizeMultiplier).toBe(1.3);
  });

  it('sends the code with the time that is left', async () => {
    await showInvite();
    await press('Send invite code');
    expect(share.mock.calls).toEqual([[{ message: `Join Papu on Colicare. Invite code: ${CODE}. Expires in 23 h.` }]]);
  });

  it('copies only the code and says so', async () => {
    await showInvite();
    await press('Copy code');
    expect(mockCopy.mock.calls).toEqual([[CODE]]);
    expect(screen.getByText('Code copied.')).toBeTruthy();
  });

  it.each([
    ['Send invite code', () => share.mockRejectedValue(new Error('no app'))],
    ['Copy code', () => mockCopy.mockRejectedValue(new Error('refused'))],
  ])('says so when %s fails', async (name, fail) => {
    fail();
    await showInvite();
    await press(name);
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
  });

  it('replaces the code, and never shows the old one for the new', async () => {
    mockCreate.mockResolvedValue('NEWCODE234');
    const { rerender } = await showInvite();
    await press('New code');
    expect(mockCreate.mock.calls).toEqual([['papu', ANA]]);
    expect(screen.getByText('New code ready. The old one no longer works.')).toBeTruthy();
    await rerender(sheet({ ...PAPU, pendingInviteCode: 'NEWCODE234' }));
    expect(screen.queryByText(CODE)).toBeNull();
    expect(mockWatch.mock.lastCall![0]).toBe('NEWCODE234');
  });

  // Offline, the code keeps working until the change reaches the server.
  it('does not say a code is revoked before the server agrees', async () => {
    let finish = () => {};
    mockRevoke.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await showInvite();
    await press('Revoke');
    expect(mockRevoke.mock.calls).toEqual([['papu', CODE, ANA]]);
    expect(screen.getByText('Revoking. The code works until this syncs.')).toBeTruthy();
    expect(screen.queryByText('Code revoked.')).toBeNull();
    await act(async () => finish());
    expect(screen.getByText('Code revoked.')).toBeTruthy();
  });

  it('says so when the server refuses to revoke', async () => {
    mockRevoke.mockRejectedValue(new Error('denied'));
    await showInvite();
    await press('Revoke');
    expect(screen.getByRole('header', { name: "The code wasn't revoked" })).toBeTruthy();
    expect(screen.queryByText(/Revoking/)).toBeNull();
  });

  it('cannot replace the code while offline, but can still show, copy and revoke it', async () => {
    mockData = { ...mockData, offline: true };
    await showInvite();
    expect(screen.getByText(CODE)).toBeTruthy();
    expect(button('New code')).toBeDisabled();
    expect(button('Copy code')).toBeEnabled();
    expect(button('Revoke')).toBeEnabled();
  });

  it.each([
    ['expired', invite(-1), 'This code has expired.'],
    ['used', invite(HOUR, { status: 'used' }), 'This code no longer works.'],
    ['missing', undefined, 'This code no longer works.'],
  ])('hides a code that is %s and offers another', async (_state, value, text) => {
    await render(sheet(INVITED));
    await answerInvite(value);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText(CODE)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send invite code' })).toBeNull();
    expect(button('Create invite code')).toBeEnabled();
  });

  it('shows an error when the code cannot be loaded', async () => {
    await render(sheet(INVITED));
    await act(async () => mockWatch.mock.lastCall![2](new Error('broken')));
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(button('Create invite code')).toBeEnabled();
  });
});

describe('Share sheet of a shared dog', () => {
  beforeEach(() => {
    mockData = { ...mockData, records: { papu: { members: [BEN, OWNER] } } };
  });

  it('lists the creator first, and explains why nobody else can be invited', async () => {
    await render(sheet(FULL));
    expect(screen.getAllByText(/ · (Creator|Co-parent)$/).map((row) => row.props.children)).toEqual([
      'You · Creator',
      'Ben · Co-parent',
    ]);
    expect(screen.getByText('2 of 2 furparents')).toBeTruthy();
    expect(screen.getByText('Remove Ben to invite someone else.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create invite code' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull();
  });

  it('asks by name before removing, and Cancel removes nobody', async () => {
    await render(sheet(FULL));
    await press('Remove Ben');
    expect(screen.getByRole('header', { name: 'Remove Ben?' })).toBeTruthy();
    await answer('Cancel');
    expect(mockRemove).not.toHaveBeenCalled();
  });

  it('removes the co-parent, and confirms it only once the server agrees', async () => {
    let finish = () => {};
    mockRemove.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await render(sheet(FULL));
    await press('Remove Ben');
    await answer('Remove');
    expect(mockRemove.mock.calls).toEqual([[FULL, 'ben', ANA]]);
    expect(screen.getByText('Removing Ben. They keep access until this syncs.')).toBeTruthy();
    await act(async () => finish());
    expect(screen.getByText('Ben was removed.')).toBeTruthy();
  });

  it('says so when the server refuses the removal', async () => {
    mockRemove.mockRejectedValue(new Error('denied'));
    await render(sheet(FULL));
    await press('Remove Ben');
    await answer('Remove');
    expect(screen.getByRole('header', { name: "Ben wasn't removed" })).toBeTruthy();
    expect(screen.queryByText(/Removing/)).toBeNull();
  });

  it('shows the co-parent the members and no owner actions', async () => {
    mockAuth = { ...mockAuth, user: { uid: 'ben' } };
    await render(sheet(FULL));
    expect(screen.getByText('Ana · Creator')).toBeTruthy();
    expect(screen.getByText('You · Co-parent')).toBeTruthy();
    expect(buttons()).toHaveLength(1);
    expect(button('Close')).toBeTruthy();
    expect(screen.queryByText(/to invite someone else/)).toBeNull();
  });

  it('never shows or loads a code for someone who is not the owner', async () => {
    mockAuth = { ...mockAuth, user: { uid: 'ben' } };
    await render(sheet({ ...INVITED, memberUids: ['ana'] }));
    expect(mockWatch).not.toHaveBeenCalled();
    expect(buttons()).toHaveLength(1);
  });
});
