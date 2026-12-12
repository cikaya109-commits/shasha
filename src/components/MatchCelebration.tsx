import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { Logo } from '@/components/Logo';
import { PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

export type CelebrationMatch = { matchId: string; name: string; percent: number | null; photo: string | null };

const CONFETTI_COUNT = 40;
const CONFETTI_MS = 3400;

/**
 * Match-Animation laut SPEC: Schirm schwebt ein, blaues Herz von links und rosa Herz
 * von rechts treffen sich darunter und pochen, danach ca. 3–4 s Konfetti mit Sternen.
 * Bei «Bewegung reduzieren» gibt es nur das ruhige Endbild.
 */
export function MatchCelebration({ match, onWrite, onLater }: { match: CelebrationMatch | null; onWrite: () => void; onLater: () => void }) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const rtl = isRTL(i18n.language as Language);
  const [reduceMotion, setReduceMotion] = useState(false);
  const textIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!match) return;
    textIn.setValue(reduceMotion ? 1 : 0);
    if (reduceMotion) return;
    const a = Animated.timing(textIn, { toValue: 1, duration: 500, delay: 1500, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [match, reduceMotion, textIn]);

  const fg = theme.text;
  const textStyle = { opacity: textIn, transform: [{ translateY: textIn.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] };

  return (
    <Modal visible={!!match} animationType="fade" onRequestClose={onLater} statusBarTranslucent>
      {match ? (
        <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
          <StatusBar style={theme.statusBar} />
          <Background colors={theme.background} />
          {reduceMotion ? null : <Confetti key={match.matchId} />}
          <SafeAreaView style={styles.safe}>
            <View style={styles.emblem}>
              <Logo key={match.matchId} size={168} tileColor={theme.logoTile} inkColor={theme.logoInk} celebrate animated={!reduceMotion} />
            </View>
            <Animated.View style={[styles.texts, textStyle]}>
              <Text accessibilityRole="header" style={[styles.title, { color: fg }]}>{t('match.title')}</Text>
              <Text style={[styles.text, { color: fg }]}>{t('match.text', { name: match.name })}</Text>
              <View style={styles.row}>
                {match.photo ? <Image source={{ uri: match.photo }} style={[styles.photo, { borderColor: theme.accent }]} accessibilityIgnoresInvertColors /> : null}
                {match.percent !== null ? (
                  <View style={[styles.pill, { backgroundColor: theme.chip.onBackground }]}>
                    <Text style={[styles.pillText, { color: theme.chip.onText }]}>{t('match.values', { percent: match.percent })}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.hint, { color: theme.textMuted }]}>{t('match.photos')}</Text>
            </Animated.View>
            <Animated.View style={[styles.buttons, { opacity: textIn }]}>
              <PrimaryButton label={t('match.write')} onPress={onWrite} />
              <Pressable accessibilityRole="button" onPress={onLater} hitSlop={8} style={({ pressed }) => [styles.later, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.laterText, { color: fg }]}>{t('match.later')}</Text>
              </Pressable>
            </Animated.View>
          </SafeAreaView>
        </View>
      ) : null}
    </Modal>
  );
}

type Piece = { x: number; drift: number; delay: number; size: number; color: string; star: boolean; spin: number; duration: number };

/** Konfettiregen mit Sternen in den Markenfarben; läuft einmal und verschwindet. */
function Confetti() {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const pieces = useMemo<Piece[]>(() => {
    const colors = [brand.yellow, brand.heartBlue, brand.pinkLight, brand.gold, brand.roseAccent, '#FFFFFF'];
    return Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      x: Math.random() * width,
      drift: (Math.random() - 0.5) * 80,
      delay: Math.random() * 0.35,
      size: 7 + Math.random() * 8,
      color: colors[i % colors.length],
      star: i % 4 === 0,
      spin: (Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 360),
      duration: 0.55 + Math.random() * 0.4,
    }));
  }, [width]);

  useEffect(() => {
    const a = Animated.sequence([
      Animated.delay(1100), // erst wenn sich die Herzen getroffen haben
      Animated.timing(progress, { toValue: 1, duration: CONFETTI_MS, easing: Easing.linear, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [progress]);

  return (
    <View pointerEvents="none" style={styles.confetti} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {pieces.map((p, i) => {
        const start = p.delay;
        const end = Math.min(1, p.delay + p.duration);
        const local = progress.interpolate({ inputRange: [0, start, end, 1], outputRange: [0, 0, 1, 1] });
        const style = {
          position: 'absolute' as const,
          left: p.x,
          top: -20,
          opacity: local.interpolate({ inputRange: [0, 0.02, 0.85, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: local.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
            { translateX: local.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.drift, p.drift * 0.4] }) },
            { rotate: local.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
          ],
        };
        return p.star ? (
          <Animated.Text key={i} style={[style, { color: p.color, fontSize: p.size * 1.6, lineHeight: p.size * 1.8 }]}>★</Animated.Text>
        ) : (
          <Animated.View key={i} style={[style, { width: p.size, height: p.size * 0.5, borderRadius: 2, backgroundColor: p.color }]} />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24, justifyContent: 'center', gap: 28 },
  emblem: { alignItems: 'center', marginTop: 12 },
  texts: { alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.heading, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  text: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  photo: { width: 64, height: 64, borderRadius: 999, borderWidth: 3 },
  pill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  buttons: { gap: 6, width: '100%', maxWidth: 420, alignSelf: 'center' },
  later: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 24 },
  laterText: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  confetti: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 5 },
});
