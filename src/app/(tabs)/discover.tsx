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
import { useAuth } from '@/lib/auth';
import {
  cardGender,
  currentIndex,
  expressInterest,
  hasFilters,
  loadFilters,
  loadSuggestions,
  markRated,
  saveFilters,
  skipProfile,
  type Card,
  type Filters,
} from '@/lib/discover';
import { loadPlan } from '@/lib/gold';
import { loadPhotoLinks } from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

import type { PhotoLink } from '../../../supabase/functions/photo-links/logic';

/** Links gelten 5 Minuten; nach 4 Minuten neu holen. */
const LINK_REFRESH_MS = 4 * 60 * 1000;

export default function Discover() {
  const { t } = useTranslation();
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

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await loadSuggestions();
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

  const filterButton = (
    <Pressable
      accessibilityRole="button"
      onPress={() => setFilterOpen(true)}
      style={({ pressed }) => [
        styles.filterBtn,
        { borderColor: hasFilters(filters) ? app.accent : app.border, backgroundColor: hasFilters(filters) ? app.accent : app.surface, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.filterText, { color: hasFilters(filters) ? '#FFFFFF' : app.accent }]}>
        {hasFilters(filters) ? t('discover.filtersActive') : t('discover.filters')}
      </Text>
    </Pressable>
  );

  const total = cards?.length ?? 0;

  return (
    <AppScreen title={t('tabs.discover')} action={profile?.review_paused_at ? undefined : filterButton} scrollRef={scrollRef}>
      {profile?.review_paused_at ? (
        <PlaceholderCard heading={t('review.title')} text={t('review.text')} />
      ) : cards === null ? (
        <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
      ) : loadError && total === 0 ? (
        <View style={styles.center}>
          <PlaceholderCard text={t('discover.error')} />
          <LinkButton label={t('discover.retry')} onPress={load} />
        </View>
      ) : total === 0 ? (
        <View style={styles.center}>
          <PlaceholderCard heading={t('discover.emptyTitle')} text={t('discover.emptyText')} />
          <LinkButton label={t('discover.filters')} onPress={() => setFilterOpen(true)} />
        </View>
      ) : !current ? (
        <PlaceholderCard heading={t('discover.doneTitle')} text={t('discover.doneText')} />
      ) : (
        <View style={styles.stack}>
          <Text accessibilityRole="header" style={[styles.counter, { color: app.textMuted }]}>
            {t('discover.counter', { n: idx + 1, total })}
          </Text>
          <ProfileCard
            card={current}
            gender={cardGender(gender)}
            photos={links[current.id]?.photos ?? []}
            photosLoading={!links[current.id]}
            onInterest={onInterest}
            busy={busy === 'interest'}
            endorsements={endorsements}
          />
          {actionError ? <Text style={[styles.error]}>{t('discover.error')}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={onSkip}
            style={({ pressed }) => [styles.skip, { opacity: pressed || busy ? 0.5 : 1 }]}
          >
            <Text style={[styles.skipText, { color: app.textMuted }]}>✕  {t('discover.skip')}</Text>
          </Pressable>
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
  counter: { fontFamily: fonts.bodySemiBold, fontSize: 14, textAlign: 'center' },
  filterBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  filterText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  skip: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 24 },
  skipText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  error: { fontFamily: fonts.body, fontSize: 14, color: '#B42318', textAlign: 'center' },
});
