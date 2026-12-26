import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { MAX_PHOTO_CHARS } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

const ATTEMPTS = [
  { size: 512, compress: 0.6 },
  { size: 384, compress: 0.5 },
];

export async function photoDataUrl(uri: string): Promise<string> {
  for (const { size, compress } of ATTEMPTS) {
    const image = await ImageManipulator.manipulate(uri).resize({ width: size, height: size }).renderAsync();
    const { base64 } = await image.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    if (base64 && dataUrl.length <= MAX_PHOTO_CHARS) return dataUrl;
  }
  throw new AppError('PAYLOAD_TOO_LARGE', copy.validation.photoTooLarge);
}

// undefined when the picker is closed without a photo.
export async function pickPhoto(): Promise<string | undefined> {
  const result = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  return result.canceled ? undefined : photoDataUrl(result.assets[0].uri);
}
