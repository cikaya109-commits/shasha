import { router, useFocusEffect, useNavigation } from 'expo-router';

import { useGhost } from '@/lib/ghost';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { NoteDialog } from '@/components/NoteDialog';
import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { ProfileCard } from '@/components/ProfileCard';
import { useEndorsements } from '@/lib/tazkiya';
import { useFeatures } from '@/lib/features';
import { maybeAskForReview } from '@/lib/review';
import { MatchCelebration, type CelebrationMatch } from '@/components/MatchCelebration';
import { LinkButton, PrimaryButton } from '@/components/ui';
import { saveProfile } from '@/lib/profile';
import { AwardIcon, ChevronIcon, HeartFilledIcon, HeartIcon, LockIcon, NoteIcon, SearchIcon, UndoIcon } from '@/components/icons';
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
  skipProfile,
  undoLastSkip,
  type Card,
  type Counts,
  type Filters,
  type Stack,
} from '@/lib/discover';
import { countryName } from '@/lib/places';
import { countsLine } from '@/lib/countsLine';
import { quoteFor } from '@/lib/quotes';
import { loadMyAnswers, QUESTIONS } from '@/lib/values';
import { brand } from '@/theme/tokens';
import { isRTL, type Language } from '@/i18n/languages';
import { loadPhotoLinks } from '@/lib/photos';
import { loadFocusStatus } from '@/lib/matches';
import { FocusFullDialog } from '@/components/FocusFullDialog';
import { FestiveCard } from '@/components/FestiveCard';
import { SuccessStories } from '@/components/SuccessStories';
import { loadFestive, type Festive } from '@/lib/festive';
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
  /** gesperrte Vorschläge heute (ohne Gold), nur die Anzahl */
  const [locked, setLocked] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState<'interest' | 'skip' | 'undo' | null>(null);
  /** Interesse mit Nachricht: Dialog für diese Person offen */
  const [noteFor, setNoteFor] = useState<{ id: string; name: string } | null>(null);
  /** Fokus-Regel: alle Gespräche belegt → Hinweis (Zahl = Höchstzahl) */
  const [focusFull, setFocusFull] = useState<number | null>(null);
  /** Ramadan / Eid: Karte oben (Zeitraum vom Server) */
  const [festive, setFestive] = useState<Festive | null>(null);
  useEffect(() => {
    loadFestive().then(setFestive);
  }, []);
  const showFocusFull = async () => setFocusFull((await loadFocusStatus())?.max ?? 3);
  const openNote = async (who: { id: string; name: string }) => {
    const f = await loadFocusStatus();
    if (f?.full) setFocusFull(f.max);
    else setNoteFor(who);
  };
  /** Zuletzt übersprungen (für «Rückgängig», Gold) */
  const [lastSkipped, setLastSkipped] = useState<string | null>(null);
  /** Zuletzt Interesse gezeigt (Gold: «Zurück» zeigt das Profil nochmals – nur ansehen) */
  const [lastInterest, setLastInterest] = useState<string | null>(null);
  /** Dieses Profil bleibt sichtbar (nach Interesse bzw. Gold-Zurück), bis «Nächster Vorschlag» */
  const [viewId, setViewId] = useState<string | null>(null);
  /** Das gezeigte Profil ist gerade ein Match geworden → «Match ✓» statt «Interesse gesendet ✓» */
  const [viewMatched, setViewMatched] = useState(false);
  const [links, setLinks] = useState<Record<string, { photos: PhotoLink[]; at: number }>>({});
  const [celebration, setCelebration] = useState<CelebrationMatch | null>(null);
  const features = useFeatures();
  const [filters, setFilters] = useState<Filters>({});
  const [stack, setStack] = useState<Stack>('filter');
  const { plan } = useGhost();
  const isGold = !!plan?.is_gold;
  const stackRef = useRef<Stack>('filter');
  stackRef.current = stack;
  const [counts, setCounts] = useState<Counts | null>(null);
  const [answered, setAnswered] = useState<number | null>(null);
  /** Nach dem ersten Überspringen/Interesse: nur noch das Profil (ohne Spruch, Filterleiste usw.) */
  const [focus, setFocus] = useState(false);
  // Tippen auf den Tab «Entdecken» führt zurück zur Übersicht
  const navigation = useNavigation();
  useEffect(() => navigation.addListener('tabPress' as never, () => setFocus(false)), [navigation]);

  const load = useCallback(async () => {
    setLoadError(false);
    loadCounts().then(setCounts);
    const res = await loadSuggestions(stackRef.current);
    if (res.ok) {
      setCards(res.cards);
      setLocked(res.locked);
    } else {
      setCards((c) => c ?? []);
      setLoadError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshRef.current();
      loadMyAnswers().then((a) => setAnswered(a.length));
    }, [load]),
  );

  // Filter bei jedem Öffnen neu lesen (sie werden auf der eigenen Filter-Seite geändert)
  const profileId = profile?.id;
  useFocusEffect(
    useCallback(() => {
      if (profileId) loadFilters(profileId).then(setFilters);
    }, [profileId]),
  );

  const idx = cards ? currentIndex(cards) : -1;
  const current = cards && idx >= 0 ? cards[idx] : null;
  const next = cards && idx >= 0 ? cards.slice(idx + 1).find((c) => c.my_action === null) : undefined;
  /** Nach Interesse bzw. Gold-Zurück: dieses Profil statt des nächsten zeigen */
  const viewCard = viewId && cards ? cards.find((c) => c.id === viewId) ?? null : null;
  const shown = viewCard ?? current;
  const shownIdx = shown && cards ? cards.findIndex((c) => c.id === shown.id) : -1;
  const endorsements = useEndorsements(shown?.id);

  // Foto-Links für die aktuelle und die nächste Karte holen (bzw. auffrischen)
  useEffect(() => {
    const need = [shown?.id, current?.id, next?.id].filter((id): id is string => !!id && (!links[id] || Date.now() - links[id].at > LINK_REFRESH_MS));
    if (need.length === 0) return;
    loadPhotoLinks(need).then((list) => {
      const now = Date.now();
      setLinks((old) => {
        const out = { ...old };
        for (const id of need) out[id] = { photos: list.filter((l) => l.owner === id).sort((a, b) => a.position - b.position), at: now };
        return out;
      });
    });
  }, [shown?.id, current?.id, next?.id, links]);

  const afterRating = (id: string, action: 'interest' | 'pass') => {
    setCards((c) => (c ? markRated(c, id, action) : c));
    setFocus(true);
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
      else if (res.error === 'focus_full') await showFocusFull();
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
    setLastSkipped(null);
    setLastInterest(current.id);
    // Beim Profil bleiben, bis man selbst weitergeht
    setViewId(current.id);
    setViewMatched(!!res.matched);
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
    setLastSkipped(current.id);
    setLastInterest(null);
    setViewId(null);
  };

  const goNext = () => {
    setViewId(null);
    setViewMatched(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // Gold: letzten übersprungenen Vorschlag zurückholen; ohne Gold zur Gold-Seite
  const onUndo = async () => {
    if (busy) return;
    if (!isGold) {
      router.push('/gold');
      return;
    }
    // Nach Interesse: das Profil nur nochmals zeigen (das Interesse bleibt bestehen)
    if (!lastSkipped && lastInterest) {
      setViewId(lastInterest);
      setViewMatched(false);
      setFocus(true);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    setBusy('undo');
    setActionError(false);
    const res = await undoLastSkip();
    setBusy(null);
    setLastSkipped(null);
    if (!res.ok) {
      if (res.error === 'gold_required') router.push('/gold');
      else if (res.error === 'unknown') setActionError(true);
      return;
    }
    await load();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const chooseStack = (s: Stack) => {
    if (s === stack) return;
    stackRef.current = s;
    setStack(s);
    setCards(null);
    setLocked(0);
    setActionError(false);
    setLastSkipped(null);
    setLastInterest(null);
    setViewId(null);
    setFocus(false);
    load();
  };



  const total = (cards?.length ?? 0) + locked;
  const openFilters = () => router.push('/filters');
  const paused = !!profile?.review_paused_at;
  const selfPaused = !paused && !!profile?.is_paused;
  const [unpausing, setUnpausing] = useState(false);
  const endPause = async () => {
    if (!profile || unpausing) return;
    setUnpausing(true);
    const ok = (await saveProfile(profile.id, profile.gender, { is_paused: false })) === 'ok';
    if (ok) {
      await refreshProfile();
      setCards(null);
      load();
    }
    setUnpausing(false);
  };
  const other = cardGender(gender);
  // Gold-Knopf, wenn keine Karte mehr da ist (für Frauen und Männer gleich; wer Gold hat, sieht nichts)
  const goldButton = !isGold ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/gold')}
      style={({ pressed }) => [styles.lockedBtn, styles.emptyGold, { opacity: pressed ? 0.8 : 1 }]}
    >
      <AwardIcon color={brand.navy} size={18} />
      <Text style={styles.lockedBtnText}>{t('profile.tileGold')}</Text>
    </Pressable>
  ) : null;
  const filtered = hasFilters(filters);
  const align = rtl ? 'right' : 'left';
  const quote = quoteFor(new Date());
  // Profil-Ansicht nur, solange noch eine Karte da ist; danach wieder die Übersicht
  const focused = focus && !!shown && !paused && !selfPaused;
  const backToOverview = () => {
    setFocus(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const summary = filterSummary(filters, {
    age: (min, max) => t('discover.summaryAge', { min, max }),
    worldwide: t('discover.worldwide'),
    country: (iso) => countryName(iso, i18n.language),
    countries: (count) => t('discover.countriesN', { n: count }),
    allMarital: t('discover.allMarital'),
    marital: (m) => t(`setup.marital.${m}`, { context: other }),
    maritalCount: (count) => t('discover.maritalN', { n: count }),
  });

  const canBack = !!lastSkipped || (!!lastInterest && !!cards?.some((c) => c.id === lastInterest));
  const undoLabel = lastSkipped ? t('discover.undo') : t('discover.back');
  const undoBtn = canBack ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={undoLabel}
      accessibilityHint={isGold ? undefined : t(lastSkipped ? 'discover.undoGold' : 'discover.backGold')}
      disabled={!!busy}
      onPress={onUndo}
      hitSlop={6}
      style={({ pressed }) => [styles.undoBtn, { borderColor: isGold ? brand.gold : app.border, backgroundColor: app.surface, opacity: pressed || busy ? 0.6 : 1 }]}
    >
      {busy === 'undo' ? <ActivityIndicator color={app.text} /> : <UndoIcon color={isGold ? brand.gold : app.textMuted} size={20} />}
    </Pressable>
  ) : null;

  const footer =
    !paused && !selfPaused && viewCard ? (
      <>
        <View style={styles.sentBox}>
          <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.sentText, { color: app.text }]}>{t(viewMatched ? 'discover.matchedNow' : 'discover.sent')}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={goNext}
          style={({ pressed }) => [styles.interestBtn, { opacity: pressed ? 0.75 : 1 }]}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.interestText, { flexShrink: 1, color: brand.navy }]}>
            {t(current ? 'discover.nextSuggestion' : 'discover.continue')}
          </Text>
        </Pressable>
      </>
    ) : !paused && !selfPaused && !current && canBack ? (
      <Pressable
        accessibilityRole="button"
        disabled={!!busy}
        onPress={onUndo}
        style={({ pressed }) => [styles.skipBtn, styles.undoWide, { borderColor: isGold ? brand.gold : app.border, backgroundColor: app.surface, opacity: pressed || busy ? 0.6 : 1 }]}
      >
        {busy === 'undo' ? <ActivityIndicator color={app.text} /> : (
          <>
            <UndoIcon color={isGold ? brand.gold : app.textMuted} size={18} />
            <Text style={[styles.skipBtnText, { color: app.text }]}>{undoLabel}</Text>
          </>
        )}
      </Pressable>
    ) : !paused && !selfPaused && current ? (
      <>
        {undoBtn}
        <Pressable
          accessibilityRole="button"
          disabled={!!busy}
          onPress={onSkip}
          style={({ pressed }) => [styles.skipBtn, { borderColor: app.border, backgroundColor: app.surface, opacity: pressed || busy ? 0.6 : 1 }]}
        >
          {busy === 'skip' ? <ActivityIndicator color={app.text} /> : <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.skipBtnText, { color: app.text }]}>{t('discover.skip')}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('note.button')}
          disabled={!!busy}
          onPress={() => openNote({ id: current.id, name: current.first_name })}
          hitSlop={6}
          style={({ pressed }) => [styles.undoBtn, { borderColor: brand.gold, backgroundColor: app.surface, opacity: pressed || busy ? 0.6 : 1 }]}
        >
          <NoteIcon color={brand.gold} size={20} />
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
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.interestText, { flexShrink: 1, color: gender === 'female' ? brand.roseDeep : brand.navy }]}>{t('discover.interest')}</Text>
            </>
          )}
        </Pressable>
      </>
    ) : null;

  return (
    <AppScreen
      title={t('tabs.discover')}
      hideTitle
      bigBrand
      scrollRef={scrollRef}
      footer={footer}
      compact={focused ? {} : undefined}
      onBrandPress={focused ? backToOverview : undefined}
    >
      {paused ? (
        <PlaceholderCard heading={t('review.title')} text={t('review.text')} />
      ) : selfPaused ? (
        <View style={styles.center}>
          <PlaceholderCard heading={t('pause.discoverTitle')} text={t('pause.discoverText')} />
          <PrimaryButton label={t('pause.end')} onPress={endPause} loading={unpausing} />
        </View>
      ) : (
        <>
          {focused ? null : (
          <>
          {festive ? <FestiveCard kind={festive} /> : null}
          {/* Wort zur Ehe: wechselt alle 3 Tage */}
          <View style={[styles.quote, { backgroundColor: QUOTE_TINT[gender].bg, borderColor: QUOTE_TINT[gender].border }]}>
            <Text style={[styles.quoteTitle, { color: app.accent, textAlign: align }]}>{t('quotes.title')}</Text>
            <Text style={[styles.quoteText, { color: app.text, textAlign: align }]}>
              {i18n.language === 'ar' ? t(`quotes.items.${quote.id}`) : `«${t(`quotes.items.${quote.id}`)}»`}
            </Text>
            <Text style={[styles.quoteSource, { color: app.textMuted, textAlign: align }]}>
              {quote.kind === 'quran'
                ? t('quotes.quran', { ref: quote.ref })
                : t('quotes.hadith', { ref: t(`quotes.collections.${quote.ref}`) })}
            </Text>
          </View>

          {/* Filterleiste: Zusammenfassung + Ändern */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('discover.filters')}: ${summary}`}
            onPress={() => openFilters()}
            style={({ pressed }) => [styles.summary, { backgroundColor: app.surface, borderColor: filtered ? app.accent : app.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <SearchIcon color={app.text} size={20} />
            <Text numberOfLines={1} style={[styles.summaryText, { color: app.text, textAlign: align }]}>
              {summary}
            </Text>
            <Text style={[styles.summaryChange, { color: app.accent }]}>{t('discover.change')}</Text>
          </Pressable>

          {/* A: wie viele sind aktiv, wie viele passen */}
          {counts ? (
            <Text style={[styles.counts, { color: app.textMuted, textAlign: align }]}>
              {countsLine(t, other, counts.active, counts.in_filter)}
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
          </>
          )}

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
              <LinkButton label={t('discover.change')} onPress={() => openFilters()} />
            </View>
          ) : total === 0 ? (
            <View style={styles.center}>
              <PlaceholderCard heading={t('discover.emptyTitle')} text={t(stack === 'outside' ? 'discover.outsideEmpty' : 'discover.emptyText')} />
              {/* Filter sind oben schon zweimal erreichbar – hier stattdessen Gold (wer Gold hat, sieht nichts) */}
              {goldButton}
            </View>
          ) : !shown && locked > 0 ? (
            <View accessibilityRole="summary" style={styles.lockedCard}>
              <View style={styles.lockedFaces}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={[styles.lockedFace, i === 1 && styles.lockedFaceMid]}>
                    <LockIcon color={brand.gold} size={i === 1 ? 26 : 20} />
                  </View>
                ))}
              </View>
              <Text style={styles.lockedTitle}>
                {locked === 1 ? t('discover.lockedTitleOne', { context: other }) : t('discover.lockedTitle', { context: other, n: locked })}
              </Text>
              <Text style={styles.lockedText}>
                {t('discover.lockedText', { n: stack === 'filter' ? 25 : 10 })}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/gold')}
                style={({ pressed }) => [styles.lockedBtn, { opacity: pressed ? 0.8 : 1 }]}
              >
                <AwardIcon color={brand.navy} size={18} />
                <Text style={styles.lockedBtnText}>{t('discover.lockedButton')}</Text>
              </Pressable>
              <Text style={styles.lockedFoot}>{t('discover.doneText')}</Text>
            </View>
          ) : !shown ? (
            <View style={styles.center}>
              <PlaceholderCard
                heading={t('discover.doneTitle')}
                text={stack === 'outside' ? t('discover.outsideDone', { free: 5, gold: 10 }) : t('discover.doneText')}
              />
              {stack === 'filter' && filtered ? <LinkButton label={t('discover.stackOutside')} onPress={() => chooseStack('outside')} /> : null}
              {goldButton}
            </View>
          ) : (
            <View style={styles.stack}>
              <View style={styles.counterRow}>
                <Text style={[styles.counterLead, { color: app.textMuted, textAlign: align }]}>
                  {/* Kein «für dich ausgewählt» – wir wählen nicht aus, die Vorschläge folgen dem eigenen Filter */}
                  {stack === 'outside' ? t('discover.curatedOutside') : ''}
                </Text>
                <Text accessibilityRole="header" style={[styles.counter, { color: app.text }]}>
                  {t('discover.counter', { n: shownIdx + 1, total })}
                </Text>
              </View>
              <ProfileCard
                card={shown}
                gender={other}
                photos={links[shown.id]?.photos ?? []}
                photosLoading={!links[shown.id]}
                endorsements={endorsements}
              />
              {actionError ? <Text style={[styles.error]}>{t('discover.error')}</Text> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/report/[id]', params: { id: shown.id, name: shown.first_name, from: 'discover' } })}
                hitSlop={8}
                style={({ pressed }) => [styles.report, { opacity: pressed ? 0.5 : 1 }]}
              >
                <Text style={[styles.reportText, { color: app.textMuted }]}>{t('report.link', { name: shown.first_name })}</Text>
              </Pressable>
            </View>
          )}
          {focused ? null : <SuccessStories />}
        </>
      )}

      <FocusFullDialog visible={focusFull !== null} max={focusFull ?? 3} onClose={() => setFocusFull(null)} />
      <NoteDialog
        visible={!!noteFor}
        to={noteFor?.id ?? ''}
        name={noteFor?.name ?? ''}
        onClose={() => setNoteFor(null)}
        onSent={(matched) => {
          const id = noteFor?.id;
          setNoteFor(null);
          if (!id) return;
          if (matched) load();
          else afterRating(id, 'interest');
          setLastSkipped(null);
          setLastInterest(id);
          // Beim Profil bleiben, bis man selbst weitergeht
          setViewId(id);
          setViewMatched(!!matched);
        }}
      />

      <MatchCelebration
        match={celebration}
        onLater={() => {
          setCelebration(null);
          maybeAskForReview(features.review_prompt);
        }}
        onWrite={() => {
          const id = celebration?.matchId;
          setCelebration(null);
          if (id) router.push({ pathname: '/chat/[id]', params: { id } });
        }}
      />
    </AppScreen>
  );
}

/** Zitat-Feld: zart in der Farbe der Seite (Frauen rosa, Männer blau) */
const QUOTE_TINT = {
  female: { bg: '#FBE8EE', border: '#F2C4D1' },
  male: { bg: '#E8EEFB', border: '#C9D6EE' },
} as const;

const styles = StyleSheet.create({
  quote: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, gap: 8 },
  quoteTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  quoteText: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 26 },
  quoteSource: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  report: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  reportText: { fontFamily: fonts.bodyMedium, fontSize: 13, textDecorationLine: 'underline' },
  stack: { gap: 12 },
  center: { gap: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 17, minHeight: 58 },
  summaryText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15 },
  summaryChange: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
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
  undoBtn: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  undoWide: { flexDirection: 'row', gap: 8 },
  skipBtn: { flex: 1, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 999, paddingVertical: 14, minHeight: 50 },
  skipBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  interestBtn: { flex: 1.5, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingVertical: 14, minHeight: 50, backgroundColor: brand.yellow },
  interestText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  sentBox: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50, paddingHorizontal: 6 },
  sentText: { fontFamily: fonts.bodySemiBold, fontSize: 15, textAlign: 'center' },
  lockedCard: { backgroundColor: brand.navy, borderRadius: 24, paddingVertical: 28, paddingHorizontal: 22, gap: 12, alignItems: 'center' },
  lockedFaces: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  lockedFace: {
    width: 58, height: 58, borderRadius: 29, marginHorizontal: -6, borderWidth: 1.5, borderColor: brand.gold,
    backgroundColor: '#2A3B55', alignItems: 'center', justifyContent: 'center',
  },
  lockedFaceMid: { width: 74, height: 74, borderRadius: 37, zIndex: 1, backgroundColor: '#34486A' },
  lockedTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, color: '#FFFFFF', textAlign: 'center' },
  lockedText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  emptyGold: { alignSelf: 'stretch', marginTop: 4 },
  lockedBtn: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: brand.gold, borderRadius: 999, paddingVertical: 15, marginTop: 6,
  },
  lockedBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: brand.navy },
  lockedFoot: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center' },
  error: { fontFamily: fonts.body, fontSize: 14, color: '#B42318', textAlign: 'center' },
});
