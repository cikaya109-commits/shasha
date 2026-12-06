import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { brand } from '@/theme/tokens';

/** Logo aus dem Stitch-Prototyp: Schirm, darunter ein blaues und ein rosa Herz. */

const UMBRELLA =
  'M12 3.5C7.2 3.5 3.5 7 3.5 11.2C4.8 10.2 6.4 10.2 7.7 11.2C9 10.2 10.6 10.2 11.9 11.2C13.2 10.2 14.8 10.2 16.1 11.2C17.4 10.2 19 10.2 20.5 11.2C20.5 7 16.8 3.5 12 3.5Z';
const BLUE_HEART =
  'M7.2 15.6C7.2 14.7 7.9 14 8.7 14C9.2 14 9.6 14.3 9.6 14.3C9.6 14.3 10 14 10.5 14C11.3 14 12 14.7 12 15.6C12 17 9.6 18.6 9.6 18.6C9.6 18.6 7.2 17 7.2 15.6Z';
const PINK_HEART =
  'M12 16.1C12 15.2 12.7 14.5 13.5 14.5C14 14.5 14.4 14.8 14.4 14.8C14.4 14.8 14.8 14.5 15.3 14.5C16.1 14.5 16.8 15.2 16.8 16.1C16.8 17.5 14.4 19.1 14.4 19.1C14.4 19.1 12 17.5 12 16.1Z';

type Props = {
  /** Grösse des Feldes hinter dem Logo in Punkten. */
  size?: number;
  tileColor: string;
  inkColor: string;
  /** Animation an/aus (z. B. für Tests oder «Bewegung reduzieren»). */
  animated?: boolean;
  /** Match-Animation: Schirm schwebt von oben ein, Herzen kommen von weiter aussen. */
  celebrate?: boolean;
};

export function Logo({ size = 64, tileColor, inkColor, animated = true, celebrate = false }: Props) {
  const glyph = Math.round(size * 0.69);
  const unit = glyph / 24; // 1 Einheit der Zeichnung in Punkten

  const approach = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const float = useRef(new Animated.Value(animated && celebrate ? 0 : 1)).current;

  useEffect(() => {
    if (!animated) return;
    const anim = Animated.sequence([
      Animated.delay(250),
      ...(celebrate
        ? [Animated.timing(float, { toValue: 1, duration: 900, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true })]
        : []),
      Animated.timing(approach, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.delay(900),
        ]),
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animated, celebrate, approach, pulse, float]);

  const distance = (celebrate ? 16 : 7) * unit; // so weit stehen die Herzen am Anfang auseinander
  const blueX = approach.interpolate({ inputRange: [0, 1], outputRange: [-distance, 0] });
  const pinkX = approach.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  const umbrellaY = float.interpolate({ inputRange: [0, 1], outputRange: [-glyph * 0.9, 0] });
  const umbrellaOpacity = float.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] });
  const heartOpacity = approach.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="shayra."
      style={[styles.tile, { width: size, height: size, borderRadius: size / 4, backgroundColor: tileColor }, celebrate && { overflow: 'visible' }]}
    >
      <View style={{ width: glyph, height: glyph }}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: umbrellaOpacity, transform: [{ translateY: umbrellaY }] }]}>
          <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
            <Path d={UMBRELLA} fill={inkColor} />
            <Path d="M12 2V3.5" stroke={inkColor} strokeWidth={1.5} strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: heartOpacity, transformOrigin: "50% 70%", transform: [{ translateX: blueX }, { scale: pulse }] }]}
        >
          <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
            <Path d={BLUE_HEART} fill={brand.heartBlue} transform="translate(9.6 16.3) scale(1.4) translate(-9.6 -16.3)" />
          </Svg>
        </Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: heartOpacity, transformOrigin: "50% 70%", transform: [{ translateX: pinkX }, { scale: pulse }] }]}
        >
          <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
            <Path d={PINK_HEART} fill={brand.pinkLight} transform="translate(14.4 16.8) scale(1.4) translate(-14.4 -16.8)" />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
