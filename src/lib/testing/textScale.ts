import { Dimensions } from 'react-native';

// Tests only. 2 is Android's 200% text size.
export function setTextScale(fontScale: number) {
  const size = { width: 393, height: 873, scale: 2.75, fontScale };
  Dimensions.set({ window: size, screen: size });
}
