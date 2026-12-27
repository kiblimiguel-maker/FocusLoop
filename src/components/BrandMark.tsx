import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Colors, FontSizes } from '../theme/colors';

interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  tone?: 'light' | 'dark';
}

export default function BrandMark({ size = 42, showWordmark = false, tone = 'light' }: BrandMarkProps) {
  const textColor = tone === 'dark' ? Colors.brandMint : Colors.brandDeep;

  return (
    <View style={styles.row}>
      <View style={[styles.markWrap, { width: size, height: size, borderRadius: size / 2 }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="focusLoopMarkGradient" x1="15" y1="6" x2="82" y2="96">
              <Stop offset="0" stopColor={Colors.brandGlow} />
              <Stop offset="0.5" stopColor={Colors.brandGreen} />
              <Stop offset="1" stopColor={Colors.brandDeepGreen} />
            </LinearGradient>
          </Defs>
          <Circle cx="50" cy="50" r="36" stroke="url(#focusLoopMarkGradient)" strokeWidth="15" fill="none" />
          <Circle cx="50" cy="50" r="18" stroke="url(#focusLoopMarkGradient)" strokeWidth="13" fill="none" />
          <Path d="M19 51a31 31 0 0 1 31-31" stroke="rgba(214,255,190,0.42)" strokeWidth="15" strokeLinecap="round" fill="none" />
        </Svg>
      </View>
      {showWordmark ? <Text style={[styles.wordmark, { color: textColor }]}>FocusLoop</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: FontSizes.h3,
    fontWeight: '900',
    letterSpacing: 0,
  },
});
