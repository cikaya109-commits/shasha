import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';

/** Graue Sprechblase mit drei Punkten: das Gegenüber schreibt gerade. */
export function TypingBubble({ label, background, border, dot }: { label: string; background: string; border: string; dot: string }) {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        values.forEach((v) => v.setValue(0.7));
        return;
      }
      loop = Animated.loop(
        Animated.stagger(
          160,
          values.map((v) =>
            Animated.sequence([
              Animated.timing(v, { toValue: 1, duration: 300, useNativeDriver: true }),
              Animated.timing(v, { toValue: 0.3, duration: 300, useNativeDriver: true }),
            ]),
          ),
        ),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [values]);

  return (
    <View style={styles.wrap}>
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={label}
        accessibilityLiveRegion="polite"
        style={[styles.bubble, { backgroundColor: background, borderColor: border }]}
      >
        {values.map((v, i) => (
          <Animated.View key={i} style={[styles.dot, { backgroundColor: dot, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0.3, 1], outputRange: [0, -3] }) }] }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // wie die Blasen des Gegenübers: am Anfang der Zeile, untere Anfangsecke spitz
  wrap: { width: '100%', alignItems: 'flex-start', marginTop: 6 },
  bubble: { flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, borderBottomStartRadius: 6, borderWidth: 1, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
