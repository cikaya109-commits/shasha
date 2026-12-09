import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { FilterSheet } from '@/components/FilterSheet';
import { ProfileCard } from '@/components/ProfileCard';
import { useEndorsements } from '@/lib/tazkiya';
import { MatchCelebration, type CelebrationMatch } from '@/components/MatchCelebration';
import { LinkButton } from '@/components/ui';
import { ChevronIcon, HeartFilledIcon, HeartIcon, SearchIcon } from '@/components/icons';
import { useAuth } from '@/lib/auth';
import {
  cardGender,
  currentIndex,
  expressInterest,
  filterSummary,
  hasFilters,
  loadCounts,
  loadFilters,
  loadSuggestions,
  markRated,
  saveFilters,
  skipProfile,
  type Card,
  type Counts,
  type Filters,
  type Stack,
} from '@/lib/discover';
import { countryName } from '@/lib/places';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { brand } from '@/theme/tokens';
import { isRTL, type Language } from '@/i18n/languages';
import { loadPlan } from '@/lib/gold';
import { loadPhotoLinks } from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../../supabase/functions/photo-links/logic';

/** Links gelten 5 Minuten; nach 4 Minuten neu holen. */
const LINK_REFRESH_MS = 4 * 60 * 1000;

export default function Discover() {
  const { t, i18n } = useTranslation();
  const rtl = isRTL(i18n.language as Language);
  const { theme, gender } = useTheme();
  const app = theme.app;
  const { profile, refreshProfile } = useAuth();
  // Eigenes Profil beim Öffnen neu laden (z. B. Prüfungs-Pause); über ref, damit kein Endlos-Neuladen entsteht
  const refreshRef = useRef(refreshProfile);
  refreshRef.current = refreshProfile;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [cards, setCards] = useState<Card[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState<'interest' | 'skip' | null>(null);
  const [links, setLinks] = useState<Record<string, { photos: PhotoLink[]; at: number }>>({});
  const [celebration, setCelebration] = useState<CelebrationMatch | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [filterOpen, setFilterOpen] = useState(false);
  // Filter-Knopf in der Kopfzeile öffnet die Suchkriterien (jedes Antippen mit neuem Wert)
  const { filters: filterParam } = useLocalSearchParams<{ filters?: string }>();
  useEffect(() => {
    if (filterParam) setFilterOpen(true);
  }, [filterParam]);
  const [filterSaving, setFilterSaving] = useState(false);
  const [filterError, setFilterError] = useState(false);
  const [gold, setGold] = useState(false);
  const [stack, setStack] = useState<Stack>('filter');
  const stackRef = useRef<Stack>('filter');
  stackRef.current = stack;
  const [counts, setCounts] = useState<Counts | null>(null);
  const [answered, setAnswered] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    loadCounts().then(setCounts);
    const res = await loadSuggestions(stackRef.current);
    if (res.ok) setCards(res.cards);
    else {
      setCards((c) => c ?? []);
      setLoadError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshRef.current();
      loadPlan().then((p) => setGold(!!p?.is_gold));
      loadMyAnswers().then((a) => setAnswered(a.length));
    }, [load]),
  );

  useEffect(() => {
    if (profile?.id) loadFilters(profile.id).then(setFilters);
  }, [profile?.id]);

  const idx = cards ? currentIndex(cards) : -1;
  const current = cards && idx >= 0 ? cards[idx] : null;
  const next = cards && idx >= 0 ? cards.slice(idx + 1).find((c) => c.my_action === null) : undefined;
  const endorsements = useEndorsements(current?.id);

  // Foto-Links für die aktuelle und die nächste Karte holen (bzw. auffrischen)
  useEffect(() => {
    const need = [current?.id, next?.id].filter((id): id is string => !!id && (!links[id] || Date.now() - links[id].at > LINK_REFRESH_MS));
    if (need.length === 0) return;
    loadPhotoLinks(need).then((list) => {
      const now = Date.now();
      setLinks((old) => {
        const out = { ...old };
        for (const id of need) out[id] = { photos: list.filter((l) => l.owner === id).sort((a, b) => a.position - b.position), at: now };
        return out;
      });
    });
  }, [current?.id, next?.id, links]);

  const afterRating = (id: string, action: 'interest' | 'pass') => {
    setCards((c) => (c ? markRated(c, id, action) : c));
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const onInterest = async () => {
    if (!current || busy) return;
    setBusy('interest');
    setActionError(false);
    const res = await expressInterest(current.id);
    setBusy(null);
    if (!res.ok) {
      if (res.error === 'not_available') await load();
      else setActionError(true);
      return;
    }
    if (res.matched && res.matchId) {
      const who = current;
      setCelebration({ matchId: res.matchId, name: who.first_name, percent: who.percent, photo: null });
      // Nach dem Match gibt der Server das Titelbild scharf heraus
      loadPhotoLinks([who.id]).then((list) => {
        const cover = list.filter((l) => l.owner === who.id).sort((a, b) => a.position - b.position)[0];
        const uri = cover?.full ?? cover?.blur ?? null;
        setCelebration((c) => (c && c.matchId === res.matchId ? { ...c, photo: uri } : c));
      });
    }
    afterRating(current.id, 'interest');
  };

  const onSkip = async () => {
    if (!current || busy) return;
    setBusy('skip');
    setActionError(false);
    const res = await skipProfile(current.id);
    setBusy(null);
    if (!res.ok) {
      if (res.error === 'not_available') await load();
      else setActionError(true);
      return;
    }
    afterRating(current.id, 'pass');
  };

  const chooseStack = (s: Stack) => {
    if (s === stack) return;
    stackRef.current = s;
    setStack(s);
    setCards(null);
    setActionError(false);
    load();
  };

  const onApplyFilters = async (f: Filters) => {
    setFilterSaving(true);
    setFilterError(false);
    const res = await saveFilters(f);
    setFilterSaving(false);
    if (!res.ok) {
      setFilterError(true);
      return;
    }
    setFilters(res.filters);
    setFilterOpen(false);
    setCards(null);
    await load();
  };

  const total = cards?.length ?? 0;
  const paused = !!profile?.review_paused_at;
  const other = cardGender(gender);
  const filtered = hasFilters(filters);
  const align = rtl ? 'right' : 'left';

  const summary = filterSummary(filters, {
    age: (min, max) => t('discover.summaryAge', { min, max }),
    worldwide: t('discover.worldwide'),
    country: (iso) => countryName(iso, i18n.language),
    countries: (count) => t('discover.countriesN', { n: count }),
    allMarital: t('discover.allMarital'),
    marital: (m) => t(`setup.marital.${m}`, { context: other }),
    maritalCount: (count) => t('discover.maritalN', { n: count }),
  });

  const footer =
    !paused && current ? (
      <>
        <Pressable
          accessibilityRole="button"
          disabled={!!busy}
          onPress={onSkip}
          style={({ pressed }) => [styles.skipBtn, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed || busy ? 0.6 : 1 }]}
        >
          {busy === 'skip' ? <ActivityIndicator color={app.text} /> : <Text style={[styles.skipBtnText, { color: app.text }]}>{t('discover.skip')}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!!busy}
          onPress={onInterest}
          style={({ pressed }) => [styles.interestBtn, { opacity: pressed || busy ? 0.75 : 1 }]}
        >
          {busy === 'interest' ? (
            <ActivityIndicator color={brand.navy} />
          ) : (
            <>
              <HeartFilledIcon color={gender === 'female' ? brand.roseDeep : brand.navy} size={18} />
              <Text style={[styles.interestText, { color: gender === 'female' ? brand.roseDeep : brand.navy }]}>{t('discover.interest')}</Text>
            </>
          )}
        </Pressable>
      </>
    ) : null;

  return (
    <AppScreen title={t('tabs.discover')} hideTitle scrollRef={scrollRef} footer={footer}>
      {paused ? (
        <PlaceholderCard heading={t('review.title')} text={t('review.text')} />
      ) : (
        <>
          {/* Filterleiste: Zusammenfassung + Ändern */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('discover.filters')}: ${summary}`}
            onPress={() => setFilterOpen(true)}
            style={({ pressed }) => [styles.summary, { backgroundColor: app.surface, borderColor: filtered ? app.accent : app.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <SearchIcon color={app.text} size={18} />
            <Text numberOfLines={1} style={[styles.summaryText, { color: app.text, textAlign: align }]}>
              {summary}
            </Text>
            <Text style={[styles.summaryChange, { color: app.text }]}>{t('discover.change')}</Text>
          </Pressable>

          {/* A: wie viele sind aktiv, wie viele passen */}
          {counts ? (
            <Text style={[styles.counts, { color: app.textMuted, textAlign: align }]}>
              {t('discover.countsLine', { context: other, active: counts.active, inFilter: counts.in_filter })}
            </Text>
          ) : null}

          {/* B: zwei Stapel */}
          <View accessibilityRole="tablist" style={[styles.tabs, { borderColor: app.border, backgroundColor: app.surface }]}>
            {(['filter', 'outside'] as const).map((s) => {
              const on = stack === s;
              return (
                <Pressable
                  key={s}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => chooseStack(s)}
                  style={[styles.tab, on && { backgroundColor: app.accent }]}
                >
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tabText, { color: on ? '#FFFFFF' : app.text }]}>
                    {t(s === 'filter' ? 'discover.stackFilter' : 'discover.stackOutsideShort')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Werte-Match-Hinweis, solange weniger als 3 Fragen beantwortet sind */}
          {answered !== null && answered < 3 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/values', params: { from: 'discover' } })}
              style={({ pressed }) => [styles.banner, { opacity: pressed ? 0.85 : 1 }]}
            >
              <View style={styles.bannerIcon}>
                <HeartIcon color={brand.navy} size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bannerTitle, { textAlign: align }]}>{t('discover.valuesBannerTitle')}</Text>
                <Text style={[styles.bannerText, { textAlign: align }]}>{t('discover.valuesBannerText', { n: QUESTIONS.length })}</Text>
              </View>
              <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
                <ChevronIcon color="#FFFFFF" size={20} />
              </View>
            </Pressable>
          ) : null}

          {cards === null ? (
            <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
          ) : loadError && total === 0 ? (
            <View style={styles.center}>
              <PlaceholderCard text={t('discover.error')} />
              <LinkButton label={t('discover.retry')} onPress={load} />
            </View>
          ) : stack === 'outside' && !filtered ? (
            <View style={styles.center}>
              <PlaceholderCard heading={t('discover.stackOutside')} text={t('discover.outsideNoFilter')} />
              <LinkButton label={t('discover.change')} onPress={() => setFilterOpen(true)} />
            </View>
          ) : total === 0 ? (
            <View style={styles.center}>
              <PlaceholderCard heading={t('discover.emptyTitle')} text={t(stack === 'outside' ? 'discover.outsideEmpty' : 'discover.emptyText')} />
              <LinkButton label={t('discover.filters')} onPress={() => setFilterOpen(true)} />
            </View>
          ) : !current ? (
            <View style={styles.center}>
              <PlaceholderCard
                heading={t('discover.doneTitle')}
                text={stack === 'outside' ? t('discover.outsideDone', { free: 3, gold: 10 }) : t('discover.doneText')}
              />
              {stack === 'filter' && filtered ? <LinkButton label={t('discover.stackOutside')} onPress={() => chooseStack('outside')} /> : null}
            </View>
          ) : (
            <View style={styles.stack}>
              <View style={styles.counterRow}>
                <Text style={[styles.counterLead, { color: app.textMuted, textAlign: align }]}>
                  {t(stack === 'filter' ? 'discover.curated' : 'discover.curatedOutside')}
                </Text>
                <Text accessibilityRole="header" style={[styles.counter, { color: app.text }]}>
                  {t('discover.counter', { n: idx + 1, total })}
                </Text>
              </View>
              <ProfileCard
                card={current}
                gender={other}
                photos={links[current.id]?.photos ?? []}
                photosLoading={!links[current.id]}
                endorsements={endorsements}
              />
              {actionError ? <Text style={[styles.error]}>{t('discover.error')}</Text> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/report/[id]', params: { id: current.id, name: current.first_name, from: 'discover' } })}
                hitSlop={8}
                style={({ pressed }) => [styles.report, { opacity: pressed ? 0.5 : 1 }]}
              >
                <Text style={[styles.reportText, { color: app.textMuted }]}>{t('report.link', { name: current.first_name })}</Text>
              </Pressable>
            </View>
          )}
        </>
      )}

      <FilterSheet
        visible={filterOpen}
        initial={filters}
        gender={cardGender(gender)}
        saving={filterSaving}
        error={filterError}
        onApply={onApplyFilters}
        onClose={() => setFilterOpen(false)}
        gold={gold}
        onGold={() => {
          setFilterOpen(false);
          router.push('/gold');
        }}
      />

      <MatchCelebration
        match={celebration}
        onLater={() => setCelebration(null)}
        onWrite={() => {
          const id = celebration?.matchId;
          setCelebration(null);
          if (id) router.push({ pathname: '/chat/[id]', params: { id } });
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  report: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  reportText: { fontFamily: fonts.bodyMedium, fontSize: 13, textDecorationLine: 'underline' },
  stack: { gap: 12 },
  center: { gap: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  summaryText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15 },
  summaryChange: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  counts: { fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: -8 },
  tabs: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 4, gap: 4 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 8 },
  tabText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: brand.navy, borderRadius: 18, padding: 16 },
  bannerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: '#FFFFFF' },
  bannerText: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  counterLead: { flex: 1, fontFamily: fonts.body, fontSize: 14 },
  counter: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  skipBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 999, paddingVertical: 14, minHeight: 50 },
  skipBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  interestBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingVertical: 14, minHeight: 50, backgroundColor: brand.yellow },
  interestText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  error: { fontFamily: fonts.body, fontSize: 14, color: '#B42318', textAlign: 'center' },
});
