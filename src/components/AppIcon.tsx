import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors } from '../theme/colors';
import { loopPath } from '../utils/loopPath';

const MARK = loopPath(50, 24.2, 11.2);

/** Das App-Icon, so wie es im Dock und auf dem Home-Bildschirm liegt. */
export default function AppIcon({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect width="100" height="100" rx="22.5" fill={Colors.brandDeepGreen} />
      <Path d={MARK} fill={Colors.surfaceBright} />
      <Circle cx="50" cy="50" r="7.5" fill={Colors.brandGlow} />
    </Svg>
  );
}
