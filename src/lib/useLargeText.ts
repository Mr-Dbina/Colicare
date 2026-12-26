import { useWindowDimensions } from 'react-native';

// From this text size on, layouts with fixed columns use full rows instead.
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= 1.3;
}
