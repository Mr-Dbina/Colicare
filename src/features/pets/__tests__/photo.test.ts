import { photoDataUrl, pickPhoto } from '../photo';

const mockResize = jest.fn();
const mockSave = jest.fn();
const mockLaunch = jest.fn();

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({
      resize: (size: unknown) => {
        mockResize(size);
        return { renderAsync: async () => ({ saveAsync: mockSave }) };
      },
    }),
  },
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: () => mockLaunch() }));
jest.mock('@/lib/firebase', () => ({}));

const big = { base64: 'x'.repeat(600_000) };

beforeEach(() => {
  mockResize.mockReset();
  mockSave.mockReset().mockResolvedValue({ base64: 'abc' });
});

describe('dog photo', () => {
  it('uses the 512 px photo when it fits', async () => {
    await expect(photoDataUrl('file://dog.jpg')).resolves.toBe('data:image/jpeg;base64,abc');
    expect(mockResize.mock.calls).toEqual([[{ width: 512, height: 512 }]]);
  });

  it('tries 384 px when the first one is too large', async () => {
    mockSave.mockResolvedValueOnce(big);
    await expect(photoDataUrl('file://dog.jpg')).resolves.toBe('data:image/jpeg;base64,abc');
    expect(mockResize).toHaveBeenLastCalledWith({ width: 384, height: 384 });
  });

  it('rejects a photo that is still too large', async () => {
    mockSave.mockResolvedValue(big);
    await expect(photoDataUrl('file://dog.jpg')).rejects.toThrow('Photo is too large. Try a different one.');
  });

  it('returns nothing when the picker is closed', async () => {
    mockLaunch.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickPhoto()).resolves.toBeUndefined();
  });
});
