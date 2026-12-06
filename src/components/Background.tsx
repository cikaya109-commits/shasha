import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Hintergrund: eine Farbe oder ein Verlauf (senkrecht oder schräg). */
export function Background({ colors, diagonal = false }: { colors: readonly string[]; diagonal?: boolean }) {
  // Eigene ID pro Hintergrund: sonst übernimmt eine Seite im Web den Verlauf einer anderen.
  const id = 'bg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={diagonal ? '1' : '0'} y2="1">
          {colors.map((c, i) => (
            <Stop key={c + i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
