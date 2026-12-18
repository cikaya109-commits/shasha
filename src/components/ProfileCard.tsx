import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { isRTL, type Language } from '@/i18n/languages';
import type { Card } from '@/lib/discover';
import { countryName, flagOf, LANGUAGE_OPTIONS } from '@/lib/places';
import type { ShownEndorsement } from '@/lib/tazkiya';
import { compactPhotoHeight } from '@/lib/layout';
import { FocusImage } from '@/components/FocusImage';
import { faceOf } from '@/lib/focusCrop';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts, type Gender } from '@/theme/tokens';

import type { PhotoLink } from '../../supabase/functions/photo-links/logic';

type Props = {
  card: Card;
  /** Geschlecht der gezeigten Person (für Zivilstand usw.) */
  gender: Gender;
  photos: PhotoLink[];
  photosLoading?: boolean;
  /** Ohne onInterest kein Herz (z. B. Profil eines Matches) */
  onInterest?: () => void;
  busy?: boolean;
  /** Tazkiya-Empfehlungen (null = noch nicht geladen) */
  endorsements?: ShownEndorsement[] | null;
  /** Profilseite: Foto nur etwa ein Drittel der Bildschirmhöhe (statt Hochformat über die ganze Breite) */
  compactPhoto?: boolean;
};


/** Profil als Karte: Foto(s), Herz an der Fotokante, Werte-Match, Eckdaten, Texte. */
export function ProfileCard({ card, gender, photos, photosLoading, onInterest, busy, endorsements, compactPhoto }: Props) {
  const { height: windowHeight } = useWindowDimensions();
  const { t: tt, i18n } = useTranslation();
  const t = tt as unknown as (key: string, opts?: object) => string;
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const align = isRTL(lang as Language) ? 'right' : 'left';
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [card.id]);

  const photo = photos[index] ?? photos[0];
  const uri = photo?.full ?? photo?.blur ?? null;
  const blurred = !!photo && !photo.full;
  const ctx = { context: gender };

  const facts: [string, string][] = [];
  if (card.country) facts.push([t('discover.livesIn'), `${flagOf(card.country)} ${card.city ? card.city + ', ' : ''}${countryName(card.country, lang)}`]);
  if (card.nationality) facts.push([t('discover.nationality'), `${flagOf(card.nationality)} ${countryName(card.nationality, lang)}`]);
  if (card.marital_status) facts.push([t('setup.maritalStatus'), t(`setup.marital.${card.marital_status}`, ctx)]);
  if (card.children !== null) facts.push([t('setup.children'), card.children === 0 ? t('discover.childrenNone') : t('discover.childrenCount', { count: card.children })]);
  if (card.marriage_timing) facts.push([t('discover.wantsToMarry'), t(`setup.timing.${card.marriage_timing}`)]);
  if (card.relocate) facts.push([t('discover.relocate'), t(`setup.relocateOpt.${card.relocate}`)]);
  if (card.height_cm) facts.push([t('setup.height').replace(/\s*\(.*\)/, ''), t('discover.height', { cm: card.height_cm })]);
  if (card.job) facts.push([t('discover.job'), card.job]);
  if (card.education) facts.push([t('discover.education'), card.education]);
  if (card.languages?.length) {
    facts.push([t('discover.languages'), card.languages.map((c) => LANGUAGE_OPTIONS.find((o) => o.code === c)?.name ?? c).join(', ')]);
  }
  if (card.cover) facts.push([t('discover.cover'), t(`setup.coverOpt.${card.cover}`)]);
  if (card.income_range) facts.push([t('discover.income'), t(`setup.incomeOpt.${card.income_range}`)]);

  return (
    <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
      <View style={styles.photoWrap}>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={t('discover.photoOf', { n: index + 1, total: Math.max(photos.length, 1) })}
          onPress={() => photos.length > 1 && setIndex((i) => (i + 1) % photos.length)}
          style={[styles.photo, compactPhoto ? { aspectRatio: undefined, height: compactPhotoHeight(windowHeight) } : null, { backgroundColor: app.border }]}
        >
          {uri ? <FocusImage uri={uri} face={faceOf(photo)} /> : null}
          {photosLoading && !uri ? <ActivityIndicator color={app.accent} /> : null}
          <View style={styles.badges}>
            {card.is_demo ? <Badge label={t('discover.demo')} /> : null}
            {card.verified_level >= 1 ? <Badge label={`✓ ${t('verify.badge')}`} /> : null}
            {card.is_gold ? <Badge label={`★ ${t('discover.gold')}`} gold /> : null}
            {card.is_new ? <Badge label={t('discover.new')} /> : null}
            {endorsements?.length ? <Badge label={t('discover.endorsedBy', { count: endorsements.length })} /> : null}
          </View>
          {photos.length > 1 ? (
            <View style={styles.dots}>
              {photos.map((p, i) => (
                <View key={p.id} style={[styles.dot, { opacity: i === index ? 1 : 0.5 }]} />
              ))}
            </View>
          ) : null}
        </Pressable>
        {onInterest ? <PulsingHeart onPress={onInterest} busy={busy} label={t('discover.interest')} /> : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.name, { color: app.text, textAlign: align }]}>
          {card.first_name}, {card.age}
        </Text>
        {blurred ? <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('discover.blurHint')}</Text> : null}

        {card.percent !== null ? (
          <View style={[styles.match, { backgroundColor: app.background[0] }]}>
            <Text style={[styles.matchText, { color: app.accent, textAlign: align }]}>{t('discover.percent', { percent: card.percent })}</Text>
            {card.topics.length ? (
              <Text style={[styles.matchTopics, { color: app.text, textAlign: align }]}>
                {t('discover.common', { topics: card.topics.map((x) => t(`discover.topics.${x}`)).join(', ') })}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('discover.facts')}</Text>
        <View style={styles.facts}>
          {facts.map(([label, value]) => (
            <View key={label} style={[styles.fact, { borderColor: app.border }]}>
              <Text style={[styles.factLabel, { color: app.textMuted }]}>{label}</Text>
              <Text style={[styles.factValue, { color: app.text }]}>{value}</Text>
            </View>
          ))}
        </View>

        {card.about ? (
          <>
            <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('discover.about')}</Text>
            <Text style={[styles.text, { color: app.text, textAlign: align }]}>{card.about}</Text>
          </>
        ) : null}
        {card.ideal_partner ? (
          <>
            <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('discover.idealPartner', ctx)}</Text>
            <Text style={[styles.text, { color: app.text, textAlign: align }]}>{card.ideal_partner}</Text>
          </>
        ) : null}

        {endorsements?.length ? (
          <>
            <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('discover.endorsements')}</Text>
            {endorsements.map((e) => (
              <View key={e.id} style={[styles.endorsement, { backgroundColor: app.background[0] }]}>
                <Text style={[styles.endorser, { color: app.text, textAlign: align }]}>{e.endorser_name}</Text>
                <Text style={[styles.endorserMeta, { color: app.textMuted, textAlign: align }]}>
                  {t(`tazkiya.relations.${e.relation}`)} · {t('tazkiya.app.years', { count: e.years_known })}
                </Text>
                {e.text ? <Text style={[styles.text, { color: app.text, textAlign: align }]}>«{e.text}»</Text> : null}
              </View>
            ))}
            {endorsements.some((e) => e.text === null) ? (
              <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('discover.endorsementTextLater')}</Text>
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

function Badge({ label, gold }: { label: string; gold?: boolean }) {
  return (
    <View style={[styles.badge, gold ? { backgroundColor: brand.gold } : null]}>
      <Text style={[styles.badgeText, gold ? { color: '#FFFFFF' } : null]}>{label}</Text>
    </View>
  );
}

/** Rotes, leise pochendes Herz an der unteren Fotokante. */
function PulsingHeart({ onPress, busy, label }: { onPress: () => void; busy?: boolean; label: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const beat = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.06, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(1100),
      ]),
    );
    beat.start();
    return () => beat.stop();
  }, [scale]);
  return (
    <Animated.View style={[styles.heartWrap, { transform: [{ scale }] }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [styles.heart, { opacity: pressed || busy ? 0.75 : 1 }]}
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Svg width={30} height={30} viewBox="0 0 24 24">
            <Path d="M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.4-7.5 10.4z" fill="#FFFFFF" />
          </Svg>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, overflow: 'visible' },
  photoWrap: { position: 'relative', zIndex: 2, elevation: 4 },
  photo: { aspectRatio: 3 / 4, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badges: { position: 'absolute', top: 12, start: 12, end: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: brand.navy },
  dots: { position: 'absolute', top: 10, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: '#FFFFFF' },
  heartWrap: { position: 'absolute', bottom: -32, end: 20, zIndex: 3 },
  heart: {
    width: 64, height: 64, borderRadius: 999, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: '#FFFFFF',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  body: { padding: 18, paddingTop: 22, gap: 10 },
  name: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, paddingEnd: 70 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  match: { borderRadius: 14, padding: 12, gap: 4 },
  matchText: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  matchTopics: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  heading: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, marginTop: 6 },
  facts: { gap: 0 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1 },
  factLabel: { fontFamily: fonts.body, fontSize: 14, flexShrink: 0 },
  factValue: { fontFamily: fonts.bodySemiBold, fontSize: 14, flexShrink: 1, textAlign: 'right' },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  endorsement: { borderRadius: 14, padding: 12, gap: 4 },
  endorser: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  endorserMeta: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
});
