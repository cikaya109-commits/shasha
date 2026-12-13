import { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/AppText';
import { Input, LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { canSearchCity, searchPlaces, type PlaceOption } from '@/lib/cities';
import { countryName } from '@/lib/places';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Wohnort suchen – nur Orte im gewählten Wohnland. */
export function CityPicker({
  visible,
  country,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  country: string;
  selected?: number | null;
  onSelect: (place: PlaceOption) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const [query, setQuery] = useState('');
  const [list, setList] = useState<PlaceOption[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const seq = useRef(0);

  useEffect(() => {
    if (!visible) return;
    if (!canSearchCity(country, query)) {
      setList([]);
      setState('idle');
      return;
    }
    const my = ++seq.current;
    setState('loading');
    const timer = setTimeout(async () => {
      const res = await searchPlaces(country, query);
      if (my !== seq.current) return; // ältere Antwort verwerfen
      if (res === null) return setState('error');
      setList(res);
      setState('done');
    }, 250);
    return () => clearTimeout(timer);
  }, [country, query, visible]);

  const close = () => {
    setQuery('');
    onClose();
  };

  const hint =
    state === 'idle' ? t('setup.cityMinChars') : state === 'error' ? t('setup.cityError') : state === 'done' && list.length === 0 ? t('setup.cityNone') : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={[styles.root, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: app.text }]}>{t('setup.city')}</Text>
          <LinkButton label={t('register.close')} onPress={close} />
        </View>
        <Text style={[styles.sub, { color: app.textMuted, textAlign: align }]}>{t('setup.cityIn', { country: countryName(country, i18n.language) })}</Text>
        <View style={styles.search}>
          <Input value={query} onChangeText={(v) => setQuery(v.slice(0, 60))} placeholder={t('setup.citySearch')} accessibilityLabel={t('setup.citySearch')} autoCorrect={false} autoFocus />
        </View>
        {hint ? <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{hint}</Text> : null}
        <FlatList
          data={list}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: item.id === selected }}
              onPress={() => {
                onSelect(item);
                close();
              }}
              style={[styles.row, { borderColor: app.border }, item.id === selected && { backgroundColor: app.selected }]}
            >
              <Text style={[styles.name, { color: app.text, textAlign: align }]}>{item.name}</Text>
              {item.region && item.region !== item.name ? (
                <Text style={[styles.region, { color: app.textMuted, textAlign: align }]}>{item.region}</Text>
              ) : null}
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
  sub: { paddingHorizontal: 20, paddingTop: 4, fontFamily: fonts.body, fontSize: 14 },
  search: { paddingHorizontal: 20, paddingVertical: 12 },
  hint: { paddingHorizontal: 20, paddingBottom: 8, fontFamily: fonts.body, fontSize: 14 },
  row: { paddingVertical: 12, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  name: { fontFamily: fonts.bodyMedium, fontSize: 16 },
  region: { fontFamily: fonts.body, fontSize: 13 },
});
