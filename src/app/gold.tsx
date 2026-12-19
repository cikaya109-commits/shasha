/**
 * Gold (Etappe 6.3): Vergleich Gratis/Gold, 3 Laufzeiten mit Preisen des eigenen App Stores,
 * Testphase, Käufe wiederherstellen, Abo verwalten, Links zu AGB und Datenschutz (Apple 3.1.2).
 * Gold freischalten tut nur der Server – die App fragt danach nur den neuen Stand ab.
 */
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { compareRows, formatMoney, guidePlans, loadDailyLimits, loadPlan, monthsOf, savingsPercent, sortPackages, syncPlan, trialDays, type Duration, type Plan } from '@/lib/gold';
import { buy, loadPackages, manageSubscription, restore, STORE_AVAILABLE, type StorePackage } from '@/lib/purchases';
import { loadFestive, type Festive } from '@/lib/festive';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

type Notice = 'thanks' | 'waiting' | 'pending' | 'error' | 'restored' | 'restoreNone' | null;

/** Name des Stores, über den bezahlt und gekündigt wird */
const STORE_NAME = Platform.OS === 'android' ? 'Google Play Store' : 'App Store';

export default function Gold() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const rtl = isRTL(lang as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete, profile } = useAuth();

  const [plan, setPlan] = useState<Plan | null>(null);
  const [limits, setLimits] = useState({ free: 5, gold: 25 });
  const [packages, setPackages] = useState<StorePackage[] | null | undefined>(undefined);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [guideSel, setGuideSel] = useState<Duration>('MONTHLY');
  /** Ramadan / Eid: «Gold zu Eid verschenken» */
  const [festive, setFestive] = useState<Festive | null>(null);
  useEffect(() => {
    loadFestive().then(setFestive);
  }, []);

  const load = useCallback(async () => {
    if (!profile) return;
    const [p, l, pk] = await Promise.all([loadPlan(), loadDailyLimits(), STORE_AVAILABLE ? loadPackages(profile.id) : Promise.resolve(null)]);
    setPlan(p);
    setLimits(l);
    const sorted = pk ? sortPackages(pk) : null;
    setPackages(sorted);
    setSelected((s) => s ?? sorted?.[0]?.identifier ?? null);
  }, [profile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  /** Nach dem Kauf: Server nachschauen lassen, bis Gold da ist (höchstens ~15 s) */
  const waitForGold = async () => {
    for (let i = 0; i < 5; i++) {
      const p = await syncPlan();
      if (p) setPlan(p);
      if (p?.is_gold) return true;
      await new Promise((r) => setTimeout(r, 3000));
    }
    return false;
  };

  const onBuy = async () => {
    const pkg = packages?.find((p) => p.identifier === selected);
    if (!pkg || !profile || busy) return;
    setBusy('buy');
    setNotice(null);
    const res = await buy(profile.id, pkg);
    if (res === 'ok') setNotice((await waitForGold()) ? 'thanks' : 'waiting');
    else if (res === 'pending') setNotice('pending');
    else if (res === 'error') setNotice('error');
    setBusy(null);
  };

  const onRestore = async () => {
    if (!profile || busy) return;
    setBusy('restore');
    setNotice(null);
    const ok = await restore(profile.id);
    if (!ok) setNotice('error');
    else {
      const p = await syncPlan();
      if (p) setPlan(p);
      setNotice(p?.is_gold ? 'restored' : 'restoreNone');
    }
    setBusy(null);
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const monthly = packages?.find((p) => p.packageType === 'MONTHLY')?.product.price;
  const chosen = packages?.find((p) => p.identifier === selected);
  const chosenTrial = chosen ? trialDays(chosen.product.introPrice) : null;
  const statusKey = plan?.gold_status === 'trial' ? 'activeTrial' : plan?.gold_status === 'cancelled' ? 'activeCancelled' : plan?.gold_status === 'grace' ? 'activeGrace' : plan?.gold_status === 'gift' ? 'activeGift' : 'active';
  const card = [styles.card, { backgroundColor: app.surface, borderColor: app.border }];

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('register.back')}
            hitSlop={10}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            style={styles.back}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: app.text }]}>
            {t('gold.title')}
          </Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content}>
        {plan?.is_gold ? (
          <View style={[styles.card, styles.goldCard, { backgroundColor: app.surface }]}>
            <Text style={[styles.goldBadge, { textAlign: align }]}>{t('gold.badge')}</Text>
            <Text style={[styles.body, { color: app.text, textAlign: align }]}>{t(`gold.${statusKey}`, { date: date(plan.gold_until) })}</Text>
            {Platform.OS !== 'web' && plan.store && plan.store !== 'test' ? <LinkButton label={t('gold.manage')} onPress={manageSubscription} /> : null}
          </View>
        ) : (
          <Text style={[styles.intro, { color: app.text, textAlign: align }]}>{t('gold.intro')}</Text>
        )}

        {/* Vergleich Gratis / Gold */}
        <View style={card}>
          <View style={styles.row}>
            <Text style={[styles.cellLabel, { color: app.textMuted, textAlign: align }]} />
            <Text style={[styles.cellHead, { color: app.textMuted }]}>{t('gold.free')}</Text>
            <Text style={[styles.cellHead, { color: brand.gold }]}>{t('gold.gold')}</Text>
          </View>
          {compareRows(limits, !!plan?.ghost_free).map((r) => (
            <View key={r.key} style={[styles.row, styles.rowLine, { borderTopColor: app.border }]}>
              <Text style={[styles.cellLabel, { color: app.text, textAlign: align }]}>{t(`gold.rows.${r.key}`)}</Text>
              <Cell value={r.free} color={app.textMuted} label={t(r.free === true ? 'gold.yes' : 'gold.no')} />
              <Cell value={r.gold} color={brand.gold} label={t(r.gold === true ? 'gold.yes' : 'gold.no')} />
            </View>
          ))}
        </View>
        {plan?.ghost_free ? <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('gold.ghostFree')}</Text> : null}

        {/* Kaufen */}
        {plan?.is_gold ? null : Platform.OS !== 'web' && packages === undefined ? (
          <ActivityIndicator color={app.accent} />
        ) : Platform.OS === 'web' || !packages?.length ? (
          // Noch keine Preise vom App Store (Vertrag bei Apple noch nicht aktiv) oder Web: die 3 Abos mit Richtpreisen zeigen, Kauf gesperrt
          <>
            {guidePlans(plan?.market).map((g, _i, all) => {
              const on = g.duration === guideSel;
              const save = savingsPercent(all[0].price, g.price, g.months);
              return (
                <Pressable
                  key={g.duration}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setGuideSel(g.duration)}
                  style={[styles.card, styles.pkg, { backgroundColor: app.surface, borderColor: on ? brand.gold : app.border, borderWidth: on ? 2 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.pkgTitle, { color: app.text, textAlign: align }]}>{t(`gold.durations.${g.duration}`)}</Text>
                    {g.months > 1 ? (
                      <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>
                        {t('gold.perMonth', { price: formatMoney(Math.round((g.price / g.months) * 100) / 100, g.currency, lang) })}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[styles.price, { color: app.text }]}>{formatMoney(g.price, g.currency, lang)}</Text>
                    {save ? (
                      <View style={styles.save}>
                        <Text style={styles.saveText}>{t('gold.save', { percent: save })}</Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
            <PrimaryButton label={Platform.OS === 'web' ? t('gold.buy') : t('gold.soonButton')} onPress={() => undefined} disabled />
            <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{Platform.OS === 'web' ? t('gold.webOnly') : t('gold.guideHint', { store: STORE_NAME })}</Text>
          </>
        ) : (
          <>
            {packages.map((p) => {
              const on = p.identifier === selected;
              const save = savingsPercent(monthly, p.product.price, monthsOf(p.packageType));
              const trial = trialDays(p.product.introPrice);
              return (
                <Pressable
                  key={p.identifier}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setSelected(p.identifier)}
                  style={[styles.card, styles.pkg, { backgroundColor: app.surface, borderColor: on ? brand.gold : app.border, borderWidth: on ? 2 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.pkgTitle, { color: app.text, textAlign: align }]}>{t(`gold.durations.${p.packageType}`)}</Text>
                    {monthsOf(p.packageType) > 1 && p.product.pricePerMonthString ? (
                      <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('gold.perMonth', { price: p.product.pricePerMonthString })}</Text>
                    ) : null}
                    {trial ? <Text style={[styles.hint, { color: app.accent, textAlign: align }]}>{t('gold.trial', { days: trial })}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[styles.price, { color: app.text }]}>{p.product.priceString}</Text>
                    {save ? (
                      <View style={styles.save}>
                        <Text style={styles.saveText}>{t('gold.save', { percent: save })}</Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
            <PrimaryButton
              label={chosenTrial ? t('gold.startTrial', { days: chosenTrial }) : t('gold.buy')}
              onPress={onBuy}
              loading={busy === 'buy'}
              disabled={!chosen || !!busy}
            />
            {chosenTrial && chosen ? (
              <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('gold.trialThen', { price: chosen.product.priceString })}</Text>
            ) : null}
          </>
        )}

        {notice ? (
          notice === 'error' ? (
            <ErrorText>{t('gold.notice.error')}</ErrorText>
          ) : (
            <Text accessibilityRole="alert" style={[styles.body, { color: app.text, textAlign: align }]}>{t(`gold.notice.${notice}`)}</Text>
          )
        ) : null}

        {Platform.OS !== 'web' && STORE_AVAILABLE ? <LinkButton label={t('gold.restore')} onPress={onRestore} disabled={!!busy} /> : null}

        {/* Gold verschenken (für andere) */}
        <View style={card}>
          <Text style={[styles.goldBadge, { textAlign: align }]}>{t(festive ? 'festive.giftTitle' : 'gift.cardTitle')}</Text>
          <Text style={[styles.body, { color: app.text, textAlign: align }]}>{t(festive ? 'festive.giftText' : 'gift.cardText')}</Text>
          <PrimaryButton label={t('gift.title')} onPress={() => router.push('/gift')} />
        </View>

        {/* Selbst einen Code bekommen: eigener, kleiner Bereich */}
        <View style={styles.links}>
          <Text style={[styles.hint, { color: app.textMuted }]}>{t('gift.gotCode')}</Text>
          <LinkButton label={t('gift.redeemTitle')} onPress={() => router.push('/gift/redeem')} />
        </View>

        <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('gold.autoRenew', { store: STORE_NAME })}</Text>
        <View style={styles.links}>
          <LinkButton label={t('legal.termsTitle')} onPress={() => router.push('/legal/terms')} />
          <LinkButton label={t('legal.privacyTitle')} onPress={() => router.push('/legal/privacy')} />
        </View>
      </ScrollView>
    </View>
  );
}

function Cell({ value, color, label }: { value: string | boolean; color: string; label: string }) {
  if (typeof value === 'string') return <Text style={[styles.cell, { color }]}>{value}</Text>;
  return (
    <View style={styles.cellBox} accessible accessibilityLabel={label}>
      {value ? (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M5 12l5 5L20 7" />
        </Svg>
      ) : (
        <Text style={[styles.cell, { color }]}>–</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 14, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  intro: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  goldCard: { borderColor: brand.gold, borderWidth: 2 },
  goldBadge: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: brand.gold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLine: { borderTopWidth: 1, paddingTop: 8 },
  cellLabel: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  cellHead: { width: 56, textAlign: 'center', fontFamily: fonts.bodySemiBold, fontSize: 13 },
  cell: { width: 56, textAlign: 'center', fontFamily: fonts.bodySemiBold, fontSize: 15 },
  cellBox: { width: 56, alignItems: 'center' },
  pkg: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pkgTitle: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  price: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  save: { backgroundColor: brand.gold, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  saveText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#FFFFFF' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 16, flexWrap: 'wrap' },
});
