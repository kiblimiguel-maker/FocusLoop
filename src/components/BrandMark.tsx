import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Colors, FontSizes } from '../theme/colors';
import { loopPath } from '../utils/loopPath';

const MARK = loopPath(50, 39, 18);

interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  color?: string;
  dotColor?: string;
}

export default function BrandMark({
  size = 42,
  showWordmark = false,
  color = Colors.brandDeepGreen,
  dotColor = Colors.brandGreen,
}: BrandMarkProps) {
  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={MARK} fill={color} />
        <Circle cx="50" cy="50" r="12" fill={dotColor} />
      </Svg>
      {showWordmark ? (
        <Text style={[styles.wordmark, { fontSize: Math.max(FontSizes.h3, size * 0.5) }]}>FocusLoop</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.6,
    color: Colors.brandDeep,
  },
});
