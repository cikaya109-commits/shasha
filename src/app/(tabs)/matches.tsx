import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { LinkButton } from '@/components/ui';
import { aboutOther } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { isFreshMatch, loadMatches, type Match } from '@/lib/matches';
import { loadPhotoLinks } from '@/lib/photos';
import { countryName, flagOf } from '@/lib/places';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** Matches: gegenseitiges Interesse, neueste oben. Titelbild scharf (nur bei Match). */
export default function Matches() {
  const { t, i18n } = useTranslation();
  const { theme, gender } = useTheme();
  const app = theme.app;
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const [list, setList] = useState<Match[] | null>(null);
  const [error, setError] = useState(false);
  const [covers, setCovers] = useState<Record<string, string | null>>({});

  const load = useCallback(async () => {
    setError(false);
    const res = await loadMatches();
    if (!res.ok) {
      setList((l) => l ?? []);
      setError(true);
      return;
    }
    setList(res.matches);
    const owners = res.matches.map((m) => m.id).slice(0, 30);
    if (owners.length === 0) return;
    const links = await loadPhotoLinks(owners);
    const out: Record<string, string | null> = {};
    for (const id of owners) {
      const cover = links.filter((l) => l.owner === id).sort((a, b) => a.position - b.position)[0];
      out[id] = cover?.full ?? cover?.blur ?? null;
    }
    setCovers(out);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <AppScreen title={t('tabs.matches')}>
      {list === null ? (
        <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
      ) : error && list.length === 0 ? (
        <View style={{ gap: 12 }}>
          <PlaceholderCard text={t('matches.error')} />
          <LinkButton label={t('discover.retry')} onPress={load} />
        </View>
      ) : list.length === 0 ? (
        <PlaceholderCard text={t('matches.empty', aboutOther(gender))} />
      ) : (
        <View style={styles.list}>
          {list.map((m) => {
            const uri = covers[m.id];
            const place = [m.city, m.country ? `${flagOf(m.country)} ${countryName(m.country, i18n.language)}` : null].filter(Boolean).join(', ');
            return (
              <Pressable
                key={m.match_id}
                accessibilityRole="button"
                accessibilityLabel={t('matches.open', { name: m.first_name })}
                onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.match_id } })}
                style={({ pressed }) => [styles.row, { backgroundColor: app.surface, borderColor: app.border, opacity: pressed ? 0.8 : 1 }]}
              >
                <View style={[styles.photo, { backgroundColor: app.border }]}>
                  {uri ? <Image source={{ uri }} style={styles.img} resizeMode="cover" /> : null}
                </View>
                <View style={styles.info}>
                  <View style={styles.nameRow}>
                    <Text numberOfLines={1} style={[styles.name, { color: app.text, textAlign: align }]}>
                      {m.first_name}, {m.age}
                    </Text>
                    {isFreshMatch(m.matched_at) ? (
                      <View style={[styles.badge, { backgroundColor: brand.red }]}>
                        <Text style={styles.badgeText}>{t('matches.new')}</Text>
                      </View>
                    ) : null}
                  </View>
                  {place ? <Text numberOfLines={1} style={[styles.meta, { color: app.textMuted, textAlign: align }]}>{place}</Text> : null}
                  {m.status === 'waiting' ? (
                    <Text style={[styles.meta, { color: app.accent, textAlign: align }]}>{t('matches.waiting')}</Text>
                  ) : m.percent !== null ? (
                    <Text style={[styles.meta, { color: app.accent, textAlign: align }]}>{t('match.values', { percent: m.percent })}</Text>
                  ) : null}
                </View>
                <Text style={[styles.chevron, { color: app.textMuted }]}>{align === 'right' ? '‹' : '›'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 18, padding: 12 },
  photo: { width: 64, height: 64, borderRadius: 999, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  info: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#FFFFFF' },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 },
  chevron: { fontSize: 26, lineHeight: 28 },
});
