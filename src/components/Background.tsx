import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Hintergrund: eine Farbe oder ein Verlauf (senkrecht oder schräg). */
export function Background({ colors, diagonal = false }: { colors: readonly string[]; diagonal?: boolean }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2={diagonal ? '1' : '0'} y2="1">
          {colors.map((c, i) => (
            <Stop key={c + i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bg)" />
    </Svg>
  );
}
