import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { useAlign } from '@/components/ui';
import { loadStories, type PublicStory } from '@/lib/stories';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** «Erfolgsgeschichten» ganz unten in Entdecken (nur freigegebene; leer = unsichtbar). */
export function SuccessStories() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const align = useAlign();
  const [list, setList] = useState<PublicStory[]>([]);
  // Bei jedem Öffnen von «Entdecken» neu laden: Zurückgezogenes verschwindet sofort
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadStories().then((l) => alive && setList(l.slice(0, 3)));
      return () => {
        alive = false;
      };
    }, []),
  );
  if (list.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={[styles.heading, { color: app.text, textAlign: align }]}>{t('story.sectionTitle')}</Text>
      {list.map((s) => (
        <View key={s.id} style={[styles.card, { backgroundColor: app.surface, borderColor: brand.gold }]}>
          <Text style={[styles.text, { color: app.text, textAlign: align }]}>«{s.story}»</Text>
          <Text style={[styles.names, { color: app.textMuted, textAlign: align }]}>{['💍 ' + s.names, s.city, s.nikah].filter(Boolean).join(' · ')}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 24 },
  heading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, fontStyle: 'italic' },
  names: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
