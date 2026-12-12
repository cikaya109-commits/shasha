import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Input, LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { countryOptions, matchesSearch } from '@/lib/places';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Länderliste mit Flaggen und Suche, als Vollbild-Fenster. */
export function CountryPicker({
  visible,
  title,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  selected?: string | null;
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const lang = i18n.language;
  const rtl = isRTL(lang as Language);
  const all = useMemo(() => countryOptions(lang), [lang]);
  const list = query.trim() ? all.filter((c) => matchesSearch(c.name, query)) : all;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: theme.app.text }]}>{title}</Text>
          <LinkButton label={t('register.close')} onPress={onClose} />
        </View>
        <View style={styles.search}>
          <Input value={query} onChangeText={setQuery} placeholder={t('setup.search')} accessibilityLabel={t('setup.search')} autoCorrect={false} />
        </View>
        <FlatList
          data={list}
          keyExtractor={(c) => c.iso}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: item.iso === selected }}
              onPress={() => {
                onSelect(item.iso);
                setQuery('');
                onClose();
              }}
              style={[styles.row, { borderColor: theme.app.border }, item.iso === selected && { backgroundColor: theme.app.selected }]}
            >
              <Text style={styles.flag}>{item.flag}</Text>
              <Text style={[styles.name, { color: theme.app.text, textAlign: rtl ? 'right' : 'left' }]}>{item.name}</Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12 },
  title: { fontFamily: fonts.heading, fontSize: 22 },
  search: { paddingHorizontal: 20, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  flag: { fontSize: 22 },
  name: { flex: 1, fontFamily: fonts.body, fontSize: 16 },
});
