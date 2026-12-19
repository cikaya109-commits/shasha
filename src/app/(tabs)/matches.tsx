import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { FocusImage } from '@/components/FocusImage';
import { faceOf, type FaceSpan } from '@/lib/focusCrop';
import { AwardIcon, GoldIcon, LockIcon, PersonIcon, VerifiedIcon } from '@/components/icons';
import { LinkButton } from '@/components/ui';
import { aboutMe, aboutOther } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { activeCount, DEFAULT_FOCUS_MAX, isFreshMatch, loadFocusMax, loadMatches, loadResumeStatus, silenceDaysLeft, type Match } from '@/lib/matches';
import { loadAdmirerCount } from '@/lib/discover';
import { loadPlan } from '@/lib/gold';
import { loadUnseenNoteCount } from '@/lib/notes';
import { useNotifications } from '@/lib/notifications';
import { loadPhotoLinks } from '@/lib/photos';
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
  const [covers, setCovers] = useState<Record<string, { uri: string | null; face: FaceSpan }>>({});
  const [focusMax, setFocusMax] = useState(DEFAULT_FOCUS_MAX);
  useEffect(() => {
    loadFocusMax().then(setFocusMax);
  }, []);

  const [admirers, setAdmirers] = useState<number | null>(null);
  const [gold, setGold] = useState(false);
  const [newNotes, setNewNotes] = useState(0);
  const [resumeAsks, setResumeAsks] = useState<Set<string>>(new Set());
  const load = useCallback(async () => {
    setError(false);
    loadAdmirerCount().then(setAdmirers);
    loadUnseenNoteCount().then(setNewNotes);
    loadPlan().then((p) => setGold(!!p?.is_gold));
    const res = await loadMatches();
    if (!res.ok) {
      setList((l) => l ?? []);
      setError(true);
      return;
    }
    setList(res.matches);
    // Beendete Gespräche: Will die andere Person wieder aufnehmen? (wenige, höchstens 7 Tage sichtbar)
    const endedByOther = res.matches.filter((m) => m.status === 'ended' && m.end_reason === 'friendly' && !m.ended_by_me);
    Promise.all(endedByOther.map((m) => loadResumeStatus(m.match_id).then((st) => (st?.pending_for_me ? m.match_id : null)))).then((ids) =>
      setResumeAsks(new Set(ids.filter((x): x is string => !!x))),
    );
    const owners = res.matches.map((m) => m.id).slice(0, 30);
    if (owners.length === 0) return;
    const links = await loadPhotoLinks(owners);
    const out: Record<string, { uri: string | null; face: FaceSpan }> = {};
    for (const id of owners) {
      const cover = links.filter((l) => l.owner === id).sort((a, b) => a.position - b.position)[0];
      out[id] = { uri: cover?.full ?? cover?.blur ?? null, face: faceOf(cover) };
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
        <View style={styles.admirers}>
          <View style={styles.admirersTop}>
            <View style={styles.circles}>
              <View style={styles.circle}>
                <PersonIcon color={brand.gold} size={20} />
              </View>
              <View style={[styles.circle, styles.circle2]}>
                <LockIcon color={brand.gold} size={20} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.admirersTitle, { textAlign: align }]}>{admirers === 1 ? t('matches.admirersTitleOne') : t('matches.admirersTitle', { n: admirers > 99 ? '99+' : admirers })}</Text>
              <Text style={[styles.admirersHint, { textAlign: align }]}>{t('matches.admirersHint')}</Text>
              {newNotes > 0 ? (
                <Text accessibilityRole="alert" style={[styles.newNotes, { textAlign: align }]}>
                  {`✉️ ${newNotes === 1 ? t('matches.newNoteOne') : t('matches.newNotes', { n: newNotes > 99 ? '99+' : newNotes })}`}
                </Text>
              ) : null}
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/admirers')}
            style={({ pressed }) => [styles.admirersBtn, { opacity: pressed ? 0.8 : 1 }]}
          >
            <AwardIcon color={brand.navy} size={18} />
            <Text style={styles.admirersBtnText}>{t(gold ? 'matches.admirersOpen' : newNotes > 0 ? 'matches.notesOpen' : 'matches.admirersGold')}</Text>
          </Pressable>
        </View>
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
          <View accessible accessibilityHint={t('focus.cardHint', { max: focusMax })} style={styles.sectionRow}>
            <Text style={[styles.sectionLabel, { color: app.textMuted, textAlign: align }]}>{t('matches.conversations').toUpperCase()}</Text>
            <Text style={[styles.sectionCount, { color: app.text }]}>{t('matches.activeOf', { active: activeCount(list), max: focusMax })}</Text>
          </View>
          {list.map((m) => {
            const soon = silenceDaysLeft(m) !== null;
            const uri = covers[m.id]?.uri;
            const fresh = !m.last_message_at && isFreshMatch(m.matched_at);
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
                <View style={[styles.photo, { backgroundColor: fresh ? brand.navy : '#E8EEFB' }]}>
                  {uri ? (
                    <FocusImage uri={uri} face={covers[m.id]?.face ?? null} />
                  ) : (
                    <Text style={[styles.initial, { color: fresh ? '#FFFFFF' : brand.navy }]}>{m.first_name.slice(0, 1).toUpperCase()}</Text>
                  )}
                </View>
                <View style={styles.info}>
                  <View style={styles.nameRow}>
                    <Text numberOfLines={1} style={[styles.name, { color: app.text, textAlign: align }]}>
                      {m.first_name}, {m.age}
                    </Text>
                    {m.verified_level >= 1 ? <VerifiedIcon color={brand.navy} size={16} /> : null}
                    {m.is_gold ? <View accessible accessibilityLabel={t('discover.goldA11y')}><GoldIcon color={brand.gold} size={16} /></View> : null}
                  </View>
                  {m.status === 'waiting' ? (
                    <Text style={[styles.meta, { color: app.accent, textAlign: align }]}>{t('matches.waiting')}</Text>
                  ) : resumeAsks.has(m.match_id) ? (
                    <Text numberOfLines={2} style={[styles.meta, { color: app.accent, fontFamily: fonts.bodySemiBold, textAlign: align }]}>{t('resume.listHint')}</Text>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={[styles.meta, { color: m.unread_count ? app.text : app.textMuted, fontFamily: m.unread_count ? fonts.bodySemiBold : fonts.bodyMedium, textAlign: align }]}
                    >
                      {preview(m)}
                    </Text>
                  )}
                  {soon ? <Text numberOfLines={1} style={[styles.place, { color: app.accent, textAlign: align }]}>{t('focus.endsSoon')}</Text> : null}
                </View>
                <View style={styles.side}>
                  {fresh ? (
                    <Text style={[styles.newText, { color: app.text }]}>{t('matches.new')}</Text>
                  ) : m.last_message_at ? (
                    <Text style={[styles.when, { color: app.textMuted }]}>{when(m.last_message_at)}</Text>
                  ) : null}
                  {m.unread_count ? (
                    <View style={[styles.count, { backgroundColor: brand.green }]}>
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
  admirers: { backgroundColor: brand.navy, borderRadius: 20, padding: 18, gap: 16 },
  admirersTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  circles: { flexDirection: 'row', direction: 'ltr' },
  circle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: brand.gold, backgroundColor: 'rgba(201,162,74,0.15)', alignItems: 'center', justifyContent: 'center' },
  circle2: { marginLeft: -12 },
  admirersTitle: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 23, color: '#FFFFFF' },
  admirersHint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  newNotes: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20, color: brand.gold, marginTop: 6 },
  admirersBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: brand.gold, borderRadius: 999, paddingVertical: 14 },
  admirersBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: brand.navy },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionLabel: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6 },
  sectionCount: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  initial: { fontFamily: fonts.bodySemiBold, fontSize: 20 },
  newText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16 },
  photo: { width: 52, height: 52, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 22, flexShrink: 1 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 },
  place: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  side: { alignItems: 'flex-end', gap: 6, minWidth: 44 },
  when: { fontFamily: fonts.body, fontSize: 12 },
  count: { minWidth: 22, height: 22, borderRadius: 999, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' },
});
