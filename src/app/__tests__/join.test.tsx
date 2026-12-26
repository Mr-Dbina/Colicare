import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';

import Join from '../(app)/join';

const mockRouter = { back: jest.fn(), dismissTo: jest.fn() };
const mockRedeem = jest.fn();
const mockRetry = jest.fn();
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' };
let mockProfile: typeof ANA | undefined;
let mockOffline: boolean;

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: mockProfile, retryProfile: mockRetry }),
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ offline: mockOffline }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/features/owners/invites', () => ({ redeemInvite: (...args: unknown[]) => mockRedeem(...args) }));

const join = () => screen.getByRole('button', { name: 'Join' });
const press = () => act(async () => fireEvent.press(join()));
const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Invite code'), text);

beforeEach(() => {
  for (const mock of [...Object.values(mockRouter), mockRedeem, mockRetry]) mock.mockReset();
  mockProfile = ANA;
  mockOffline = false;
});

describe('Join with code', () => {
  it('joins once and opens Home with the dog name', async () => {
    let finish = (_name: string) => {};
    mockRedeem.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
    await render(<Join />);
    expect(screen.getByRole('header', { name: 'Join with code' })).toBeTruthy();
    expect(screen.getByText("Ask the dog's owner for the 10-character code.")).toBeTruthy();
    await type('abcd2-345kj');
    await press();
    expect(join()).toBeBusy();
    await press();
    expect(mockRedeem.mock.calls).toEqual([['abcd2-345kj', ANA]]);
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    await act(async () => finish('Papu'));
    expect(mockRouter.dismissTo.mock.calls).toEqual([[{ pathname: '/home', params: { joined: 'Papu' } }]]);
  });

  it.each([
    new AppError('VALIDATION_ERROR', 'Enter the 10-character code.'),
    new AppError('INVITE_NOT_FOUND', "That code doesn't work. Ask for a new one."),
    new AppError('INVITE_EXPIRED', 'That code has expired. Ask for a new one.'),
    new AppError('INVITE_USED', 'That code was already used.'),
    new AppError('ALREADY_MEMBER', "You're already on this dog."),
    new AppError('CONFLICT', 'This dog already has 2 furparents.'),
    new AppError('OFFLINE', "Joining needs internet. Try again when you're online.", true),
    new AppError('INTERNAL_ERROR', 'Something went wrong. Please try again.', true),
  ])('shows the reason, keeps the code, and clears the message on typing ($code)', async (error) => {
    mockRedeem.mockRejectedValue(error);
    await render(<Join />);
    await type('ABCD2345KJ');
    await press();
    expect(screen.getByText(error.message)).toBeTruthy();
    expect(screen.getByLabelText('Invite code').props.value).toBe('ABCD2345KJ');
    expect(join()).toBeEnabled();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    await type('ABCD2345K');
    expect(screen.queryByText(error.message)).toBeNull();
  });

  it('cannot join while offline and says why', async () => {
    mockOffline = true;
    await render(<Join />);
    expect(screen.getByText("Joining needs internet. Try again when you're online.")).toBeTruthy();
    expect(join()).toBeDisabled();
  });

  it('retries a missing profile instead of joining', async () => {
    mockProfile = undefined;
    await render(<Join />);
    await type('ABCD2345KJ');
    await press();
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockRedeem).not.toHaveBeenCalled();
  });

  it('goes back', async () => {
    await render(<Join />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
