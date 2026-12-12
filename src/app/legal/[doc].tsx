import { WebHead } from '@/components/WebHead';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { LEGAL_FINAL } from '@/legal/company';
import { legalDoc } from '@/legal';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Rechtliche Seiten (Datenschutz, AGB, Regeln, Impressum, Konto löschen) – in der App und im Web ohne Anmeldung. */
export default function LegalPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { doc: content, lang } = legalDoc(doc, i18n.language);
  const rtl = lang === 'ar' || lang === 'ur';
  const align = rtl ? 'right' : 'left';
  return (
    <PlainPage title={content.title} back>
      <WebHead>
        <title>{`${content.title} – shayra.`}</title>
      </WebHead>
      {!LEGAL_FINAL ? (
        <View style={[styles.note, { borderColor: app.border }]}>
          <Text style={[styles.noteText, { color: app.textMuted }]}>{t('legal.draft')}</Text>
        </View>
      ) : null}
      {lang !== i18n.language.slice(0, 2) ? (
        <Text style={[styles.noteText, { color: app.textMuted }]}>{t('legal.germanOnly')}</Text>
      ) : null}
      <View style={{ direction: rtl ? 'rtl' : 'ltr', gap: 18 }}>
        {content.sections.map((s) => (
          <View key={s.h} style={styles.section}>
            <Text accessibilityRole="header" style={[styles.h, { color: app.text, textAlign: align }]}>{s.h}</Text>
            {s.p.map((para, i) => (
              <Text key={i} style={[styles.p, { color: app.text, textAlign: align }]} selectable>
                {para}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  note: { borderWidth: 1, borderRadius: 14, padding: 12, backgroundColor: '#FFFFFF' },
  noteText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  section: { gap: 8 },
  h: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 23 },
  p: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23 },
});
