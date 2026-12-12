import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Input, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { countryOptions, matchesSearch } from '@/lib/places';
import { MAX_COUNTRIES, toggleCountry } from '@/lib/regions';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * Mehrere Länder auf einmal wählen: Liste bleibt offen, Häkchen zeigen die Auswahl.
 * «Alle Länder» = keine Einschränkung. «Fertig (n)» übernimmt die Auswahl.
 */
export function MultiCountryPicker({
  visible,
  title,
  allLabel,
  initial,
  onDone,
  onClose,
}: {
  visible: boolean;
  title: string;
  /** Beschriftung für «keine Einschränkung» (Alle Länder / Alle Nationalitäten) */
  allLabel: string;
  initial: string[];
  onDone: (list: string[]) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const rtl = isRTL(lang as Language);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<string[]>(initial);
  const [limit, setLimit] = useState(false);
  const all = useMemo(() => countryOptions(lang), [lang]);
  const list = query.trim() ? all.filter((c) => matchesSearch(c.name, query)) : all;

  useEffect(() => {
    if (visible) {
      setSel(initial);
      setQuery('');
      setLimit(false);
    }
  }, [visible, initial]);

  const toggle = (iso: string) => {
    const next = toggleCountry(sel, iso);
    if (next === null) setLimit(true);
    else {
      setLimit(false);
      setSel(next);
    }
  };

  const none = sel.length === 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: app.text }]}>{title}</Text>
          <LinkButton label={t('register.close')} onPress={onClose} />
        </View>
        <View style={styles.search}>
          <Input value={query} onChangeText={setQuery} placeholder={t('setup.search')} accessibilityLabel={t('setup.search')} autoCorrect={false} />
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: none }}
          onPress={() => {
            setSel([]);
            setLimit(false);
          }}
          style={[styles.row, styles.allRow, { borderColor: app.border }, none && { backgroundColor: app.selected }]}
        >
          <Text style={styles.flag}>🌍</Text>
          <Text style={[styles.name, styles.allText, { color: app.text, textAlign: rtl ? 'right' : 'left' }]}>{allLabel}</Text>
          <Check on={none} color={app.accent} border={app.border} />
        </Pressable>
        <FlatList
          data={list}
          keyExtractor={(c) => c.iso}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const on = sel.includes(item.iso);
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(item.iso)}
                style={[styles.row, { borderColor: app.border }, on && { backgroundColor: app.selected }]}
              >
                <Text style={styles.flag}>{item.flag}</Text>
                <Text style={[styles.name, { color: app.text, textAlign: rtl ? 'right' : 'left' }]}>{item.name}</Text>
                <Check on={on} color={app.accent} border={app.border} />
              </Pressable>
            );
          }}
        />
        <View style={[styles.foot, { borderTopColor: app.border }]}>
          {limit ? <Text style={[styles.limit, { color: app.text }]}>{t('filters.limit', { max: MAX_COUNTRIES })}</Text> : null}
          <PrimaryButton label={none ? t('filters.doneAll', { all: allLabel }) : t('filters.done', { n: sel.length })} onPress={() => onDone(sel)} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Check({ on, color, border }: { on: boolean; color: string; border: string }) {
  return (
    <View style={[styles.check, { borderColor: on ? color : border, backgroundColor: on ? color : 'transparent' }]}>
      {on ? <Text style={styles.checkMark}>✓</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12 },
  title: { fontFamily: fonts.heading, fontSize: 22, flex: 1 },
  search: { paddingHorizontal: 20, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  allRow: { borderTopWidth: StyleSheet.hairlineWidth },
  allText: { fontFamily: fonts.bodySemiBold },
  flag: { fontSize: 22 },
  name: { flex: 1, fontFamily: fonts.body, fontSize: 16 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#FFFFFF', fontSize: 15, fontFamily: fonts.bodySemiBold, lineHeight: 18 },
  foot: { padding: 16, gap: 10, borderTopWidth: 1 },
  limit: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
});
