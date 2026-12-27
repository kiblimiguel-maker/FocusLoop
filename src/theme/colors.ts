import { Platform, ViewStyle } from 'react-native';

/**
 * Warm sand and green product tokens.
 * The palette keeps the original Stitch direction, with quieter surfaces
 * and stronger contrast for a production mobile UI.
 */
export const Colors = {
  brandDeep: '#001715',
  brandDeepSoft: '#06241f',
  brandGreen: '#29b477',
  brandDeepGreen: '#07784b',
  brandGlow: '#82f070',
  brandMint: '#cfeab2',

  primary: '#1a6b43',
  primaryContainer: '#38855a',
  primarySoft: '#dbeedb',
  primaryFixed: '#a4f4c0',
  primaryFixedDim: '#89d7a5',
  onPrimary: '#ffffff',

  secondary: '#486551',
  secondaryContainer: '#caebd1',
  onSecondary: '#ffffff',

  tertiary: '#487c9d',
  tertiarySoft: '#dcebf2',

  warning: '#8c6f45',
  warningSoft: '#efe2cc',

  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onError: '#ffffff',
  onErrorContainer: '#93000a',

  background: '#e6d7c3',
  warmBackground: '#e6d7c3',
  warmBackgroundDeep: '#d7c4aa',
  warmBackgroundTranslucent90: 'rgba(230, 215, 195, 0.9)',
  warmBackgroundTranslucent95: 'rgba(230, 215, 195, 0.95)',

  surface: '#fbf7ef',
  surfaceBright: '#fffdf8',
  surfaceDim: '#d8dbd5',
  surfaceVariant: '#e0ded3',
  surfaceContainer: '#f3eadc',
  surfaceContainerLow: '#f8f1e7',
  surfaceContainerHigh: '#e9ddca',
  surfaceContainerHighest: '#ded0ba',
  surfaceContainerLowest: '#fffaf3',

  onSurface: '#181d19',
  onSurfaceVariant: '#586154',
  onBackground: '#181d19',

  outline: '#74806f',
  outlineVariant: '#c8bda9',
  outlineSoft: 'rgba(88, 97, 84, 0.14)',

  inverseSurface: '#2d312d',
  inverseOnSurface: '#eff2eb',
  inversePrimary: '#89d7a5',

  ringTrack: 'rgba(88, 97, 84, 0.12)',
  primaryGlow: 'rgba(56, 133, 90, 0.4)',
  primaryGlowStrong: 'rgba(56, 133, 90, 0.5)',
  primaryGlowSubtle: 'rgba(56, 133, 90, 0.16)',
  ambientShadow: 'rgba(77, 68, 53, 0.14)',
};

export const Spacing = {
  unit: 4,
  stackXs: 6,
  stackSm: 8,
  stackMd: 16,
  stackLg: 32,
  gutterCard: 16,
  marginMain: 22,
  sectionGap: 40,
};

export const FontSizes = {
  h1: 40,
  h2: 32,
  h3: 24,
  bodyLg: 18,
  bodyMd: 16,
  bodySm: 14,
  labelMd: 13,
  labelSm: 12,
  navLabel: 10,
};

export const Radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

function createShadow(
  y: number,
  blur: number,
  opacity: number,
  elevation: number
): ViewStyle {
  if (Platform.OS === 'web') {
    return {
      boxShadow: `0 ${y}px ${blur}px rgba(77, 68, 53, ${opacity})`,
    } as ViewStyle;
  }

  return {
    shadowColor: '#4d4435',
    shadowOffset: { width: 0, height: y },
    shadowOpacity: opacity,
    shadowRadius: blur,
    elevation,
  };
}

export const Shadows = {
  soft: createShadow(10, 28, 0.14, 3),
  large: createShadow(-12, 36, 0.18, 8),
};
