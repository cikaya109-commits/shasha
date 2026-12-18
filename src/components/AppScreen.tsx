import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { GhostIcon, TuneIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { toggleGhost, useGhost } from '@/lib/ghost';
import { BRAND_WORDMARK } from '@/lib/brand';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** Rahmen für die Innenseiten: weisse Kopfzeile mit Logo, heller Verlauf, Titel. */
export function AppScreen({
  title,
  children,
  action,
  scrollRef,
  hideTitle,
  footer,
  bigBrand,
  compact,
  onBrandPress,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  /** Seitentitel nicht anzeigen (z. B. Entdecken: die Filterleiste steht oben) */
  hideTitle?: boolean;
  /** Fest unten stehender Bereich über der Tab-Leiste (z. B. Knöpfe) */
  footer?: ReactNode;
  /** Startseite (Entdecken): grösseres Logo und Slogan unter der Kopfzeile */
  bigBrand?: boolean;
  /** Schmale Kopfzeile (kleines Logo, ohne Slogan, Ghost und Filter); rechts optional eigener Inhalt */
  compact?: { right?: ReactNode };
  /** Statt zu Entdecken zu wechseln (z. B. Entdecken: zurück zur Übersicht) */
  onBrandPress?: () => void;
}) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const rtl = isRTL(i18n.language as Language);
  const app = theme.app;
  const big = bigBrand && !compact;
  const logoSize = compact ? 36 : bigBrand ? 56 : 44;

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }, big && { borderBottomWidth: 0 }, compact && styles.headerCompact]}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('header.home')}
            onPress={() => (onBrandPress ? onBrandPress() : router.navigate('/discover'))}
            style={({ pressed }) => [styles.brand, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Logo size={logoSize} tileColor={app.logoTile} inkColor="#FFFFFF" animated={false} />
            <Text style={[styles.wordmark, big && styles.wordmarkBig, { color: app.accent }]}>{BRAND_WORDMARK}</Text>
          </Pressable>
          {compact ? (
            <View style={styles.headerActions}>{compact.right}</View>
          ) : (
          <View style={styles.headerActions}>
            <GhostButton />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('header.filters')}
              onPress={() => router.push('/filters')}
              style={({ pressed }) => [styles.filterButton, { borderColor: app.accent, backgroundColor: app.surface, opacity: pressed ? 0.7 : 1 }]}
            >
              <TuneIcon color={app.accent} size={22} />
              <Text style={[styles.filterText, { color: app.accent }]}>{t('header.filterShort')}</Text>
            </Pressable>
          </View>
          )}
        </View>
        {big ? (
          <Text style={[styles.slogan, { color: app.text, borderBottomColor: app.border }]}>
            {t('welcome.sloganStart')} <Text style={{ color: app.accent }}>{t('welcome.sloganEnd')}</Text>
          </Text>
        ) : null}
        <GhostNote />
      </SafeAreaView>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
        {hideTitle ? null : (
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: app.text, textAlign: rtl ? 'right' : 'left', flex: 1 }]}>{title}</Text>
            {action}
          </View>
        )}
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { backgroundColor: app.surface, borderTopColor: app.border }]}>{footer}</View> : null}
    </View>
  );
}

/** Kurzer Hinweis unter der Kopfzeile nach dem Umschalten (für alle Seiten gemeinsam). */
let showNote: ((n: string | null) => void) | null = null;

function GhostButton() {
  const { theme, gender } = useTheme();
  const { t } = useTranslation();
  const { on, saving } = useGhost();
  const app = theme.app;
  const fill = gender === 'female' ? brand.ghostPink : brand.navy;
  const eyes = gender === 'female' ? brand.roseDeep : brand.heartBlue;
  const press = async () => {
    const res = await toggleGhost(!on);
    if (res === 'needsGold') {
      showNote?.(t('ghost.needsGoldNote'));
      router.push('/gold');
    } else if (res === 'error') showNote?.(t('ghost.error'));
    else if (res === 'ok') showNote?.(t(!on ? 'header.ghostOn' : 'header.ghostOff'));
  };
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t('ghost.title')}
      accessibilityState={{ checked: on, busy: saving }}
      onPress={press}
      disabled={saving}
      style={({ pressed }) => [
        styles.iconButton,
        { borderColor: on ? fill : app.border, backgroundColor: on ? fill : app.surface, opacity: pressed || saving ? 0.7 : 1 },
      ]}
    >
      {on ? <GhostIcon color="#FFFFFF" eyes={eyes} size={22} /> : <GhostIcon color={app.text} size={20} />}
    </Pressable>
  );
}

function GhostNote() {
  const { theme } = useTheme();
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    showNote = setNote;
    return () => {
      if (showNote === setNote) showNote = null;
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(id);
  }, [note]);
  if (!note) return null;
  return (
    <Text accessibilityRole="alert" style={[styles.note, { color: theme.app.text, backgroundColor: theme.app.surface, borderBottomColor: theme.app.border }]}>
      {note}
    </Text>
  );
}

/** Hinweis-Karte für Funktionen, die erst in einer späteren Etappe kommen. */
export function PlaceholderCard({ heading, text, stage }: { heading?: string; text: string; stage?: number }) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const app = theme.app;
  return (
    <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
      {heading ? <Text style={[styles.cardHeading, { color: app.accent, textAlign: align }]}>{heading}</Text> : null}
      <Text style={[styles.cardText, { color: app.text, textAlign: align }]}>{text}</Text>
      {stage ? <Text style={[styles.cardMeta, { color: app.textMuted, textAlign: align }]}>{t('common.comingInStage', { stage })}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1 },
  headerCompact: { paddingVertical: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  filterButton: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5 },
  filterText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  slogan: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center', paddingHorizontal: 20, paddingBottom: 12, marginTop: -2, borderBottomWidth: 1 },
  note: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, paddingHorizontal: 20, paddingVertical: 8, borderBottomWidth: 1 },
  wordmark: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
  wordmarkBig: { fontSize: 34, lineHeight: 40, letterSpacing: -0.9 },
  content: { padding: 20, gap: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  cardHeading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  cardText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  cardMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16 },
});
