import { useWindowDimensions } from 'react-native';

export const DESKTOP_MIN_WIDTH = 1000;
export const DESKTOP_CONTENT_WIDTH = 1080;

export function useIsDesktop() {
  return useWindowDimensions().width >= DESKTOP_MIN_WIDTH;
}
