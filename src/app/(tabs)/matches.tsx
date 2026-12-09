import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { LinkButton } from '@/components/ui';
import { aboutMe, aboutOther } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { activeCount, DEFAULT_FOCUS_MAX, isFreshMatch, loadFocusMax, loadMatches, silenceDaysLeft, type Match } from '@/lib/matches';
import { loadAdmirerCount } from '@/lib/discover';
import { useNotifications } from '@/lib/notifications';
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
  const [focusMax, setFocusMax] = useState(DEFAULT_FOCUS_MAX);
  useEffect(() => {
    loadFocusMax().then(setFocusMax);
  }, []);

  const [admirers, setAdmirers] = useState<number | null>(null);
  const load = useCallback(async () => {
    setError(false);
    loadAdmirerCount().then(setAdmirers);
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

  const preview = (m: Match) => {
    if (!m.last_message_at) return t('matches.noMessage');
    if (m.status === 'ended') return t('focus.ended');
    const text = m.last_message_farewell
      ? t('focus.farewellText', m.last_from_me ? aboutMe(gender) : aboutOther(gender))
      : m.last_message_hidden ? t('matches.hidden') : m.last_message_type === 'voice' ? t('matches.voice') : (m.last_message_body ?? '');
    return m.last_from_me ? t('matches.you', { text }) : text;
  };

  const when = (iso: string) => {
    const d = new Date(iso);
    const sameDay = d.toDateString() === new Date().toDateString();
    return sameDay
      ? d.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  };

  // Neu laden beim Öffnen und wenn eine neue Nachricht/ein neuer Match ankommt (solange sichtbar)
  const { version } = useNotifications();
  const visible = useRef(false);
  useFocusEffect(
    useCallback(() => {
      visible.current = true;
      load();
      return () => {
        visible.current = false;
      };
    }, [load]),
  );
  useEffect(() => {
    if (visible.current && version > 0) load();
  }, [version, load]);

  return (
    <AppScreen title={t('tabs.matches')}>
      {admirers ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/admirers')}
          style={({ pressed }) => [styles.admirers, { backgroundColor: app.surface, borderColor: brand.gold, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.focusTitle, { color: brand.gold, textAlign: align }]}>{t('admirers.count', { count: admirers > 99 ? '99+' : admirers })}</Text>
          <Text style={[styles.focusHint, { color: app.textMuted, textAlign: align }]}>{t('admirers.bannerHint')}</Text>
        </Pressable>
      ) : null}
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
          <View accessible style={[styles.focus, { backgroundColor: app.surface, borderColor: app.border }]}>
            <Text style={[styles.focusTitle, { color: app.accent, textAlign: align }]}>{t('focus.card', { active: activeCount(list), max: focusMax })}</Text>
            <Text style={[styles.focusHint, { color: app.textMuted, textAlign: align }]}>{t('focus.cardHint', { max: focusMax })}</Text>
          </View>
          {list.map((m) => {
            const soon = silenceDaysLeft(m) !== null;
            const uri = covers[m.id];
            const place = [m.city, m.country ? `${flagOf(m.country)} ${countryName(m.country, i18n.language)}` : null].filter(Boolean).join(', ');
            return (
              <Pressable
                key={m.match_id}
                accessibilityRole="button"
                accessibilityLabel={`${t('matches.openChat', { name: m.first_name })}${m.unread_count ? ', ' + t('matches.unread', { count: m.unread_count }) : ''}`}
                onPress={() =>
                  m.status !== 'waiting'
                    ? router.push({ pathname: '/chat/[id]', params: { id: m.match_id } })
                    : router.push({ pathname: '/match/[id]', params: { id: m.match_id } })
                }
                style={({ pressed }) => [styles.row, { backgroundColor: app.surface, borderColor: app.border, opacity: pressed ? 0.8 : m.status === 'ended' ? 0.7 : 1 }]}
              >
                <View style={[styles.photo, { backgroundColor: app.border }]}>
                  {uri ? <Image source={{ uri }} style={styles.img} resizeMode="cover" /> : null}
                </View>
                <View style={styles.info}>
                  <View style={styles.nameRow}>
                    <Text numberOfLines={1} style={[styles.name, { color: app.text, textAlign: align }]}>
                      {m.first_name}, {m.age}
                    </Text>
                    {!m.last_message_at && isFreshMatch(m.matched_at) ? (
                      <View style={[styles.badge, { backgroundColor: brand.red }]}>
                        <Text style={styles.badgeText}>{t('matches.new')}</Text>
                      </View>
                    ) : null}
                  </View>
                  {m.status === 'waiting' ? (
                    <Text style={[styles.meta, { color: app.accent, textAlign: align }]}>{t('matches.waiting')}</Text>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={[styles.meta, { color: m.unread_count ? app.text : app.textMuted, fontFamily: m.unread_count ? fonts.bodySemiBold : fonts.bodyMedium, textAlign: align }]}
                    >
                      {preview(m)}
                    </Text>
                  )}
                  {soon ? <Text numberOfLines={1} style={[styles.place, { color: app.accent, textAlign: align }]}>{t('focus.endsSoon')}</Text> : null}
                  {place ? <Text numberOfLines={1} style={[styles.place, { color: app.textMuted, textAlign: align }]}>{place}</Text> : null}
                </View>
                <View style={styles.side}>
                  {m.last_message_at ? <Text style={[styles.when, { color: app.textMuted }]}>{when(m.last_message_at)}</Text> : null}
                  {m.unread_count ? (
                    <View style={[styles.count, { backgroundColor: brand.red }]}>
                      <Text style={styles.countText}>{m.unread_count > 99 ? '99+' : m.unread_count}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  admirers: { borderWidth: 2, borderRadius: 18, padding: 14, gap: 4 },
  list: { gap: 12 },
  focus: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 4 },
  focusTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  focusHint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 18, padding: 12 },
  photo: { width: 64, height: 64, borderRadius: 999, overflow: 'hidden' },
  img: { width: '100%', height: '100%' },
  info: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#FFFFFF' },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 },
  place: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  side: { alignItems: 'flex-end', gap: 6, minWidth: 44 },
  when: { fontFamily: fonts.body, fontSize: 12 },
  count: { minWidth: 22, height: 22, borderRadius: 999, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' },
});
