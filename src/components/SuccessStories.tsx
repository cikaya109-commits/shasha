import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { useAlign } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { loadStories, type PublicStory } from '@/lib/stories';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

const MAX = 10;
const GAP = 12;

/**
 * «Erfolgsgeschichten» ganz unten in Entdecken als Karussell (seitlich wischen).
 * Nur freigegebene; leer = unsichtbar. Keine Anzahl sichtbar – die nächste Karte schaut nur am Rand hervor.
 */
export function SuccessStories() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const align = useAlign();
  const rtl = isRTL(i18n.language as Language);
  const [list, setList] = useState<PublicStory[]>([]);
  const [width, setWidth] = useState(0);

  // Bei jedem Öffnen von «Entdecken» neu laden: Zurückgezogenes verschwindet sofort
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadStories().then((l) => alive && setList(l.slice(0, MAX)));
      return () => {
        alive = false;
      };
    }, []),
  );

  if (list.length === 0) return null;
  const single = list.length === 1;
  const cardWidth = width ? (single ? width : Math.round(width * 0.86)) : 0;

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text accessibilityRole="header" style={[styles.heading, { color: app.text, textAlign: align }]}>{t('story.sectionTitle')}</Text>
      {cardWidth ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={!single}
          snapToInterval={cardWidth + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          style={[styles.scroller, rtl && styles.flip]}
          contentContainerStyle={{ gap: GAP }}
        >
          {list.map((s) => (
            <View key={s.id} style={[styles.card, { width: cardWidth, backgroundColor: app.surface, borderColor: brand.gold }, rtl && styles.flip]}>
              <Text style={[styles.text, { color: app.text, textAlign: align }]}>«{s.story}»</Text>
              <Text style={[styles.names, { color: app.textMuted, textAlign: align }]}>{['💍 ' + s.names, s.city, s.nikah].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 24 },
  heading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  scroller: { overflow: 'visible' },
  // Rechts-nach-links (Arabisch, Urdu): Karussell spiegeln, Karten wieder zurückspiegeln
  flip: { transform: [{ scaleX: -1 }] },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8, justifyContent: 'space-between' },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, fontStyle: 'italic' },
  names: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
