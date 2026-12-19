/**
 * Gold verschenken: 1 oder 3 Monate kaufen (Einmalkauf, kein Abo), Code teilen, eigene Geschenke sehen.
 * Den Code erzeugt nur der Server, wenn Apple/Google den Kauf bestätigt haben.
 */
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { ErrorText, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { giftLink, giftState, monthsOfProduct, myGifts, type GiftMonths, type MyGift } from '@/lib/gift';
import { formatMoney, GUIDE_PRICES, loadPlan, syncPlan } from '@/lib/gold';
import { buy, loadOfferingPackages, STORE_AVAILABLE, type StorePackage } from '@/lib/purchases';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

type Offer = { months: GiftMonths; pkg: StorePackage | null; price: string };
type Notice = 'waiting' | 'pending' | 'error' | null;

export default function GiftPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const align = isRTL(lang as Language) ? 'right' : 'left';
  const { loading, registered, complete, profile } = useAuth();

  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [canBuy, setCanBuy] = useState(false);
  const [months, setMonths] = useState<GiftMonths>(1);
  const [gifts, setGifts] = useState<MyGift[] | null>(null);
  const [fresh, setFresh] = useState<MyGift | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    const [plan, pk, list] = await Promise.all([
      loadPlan(),
      STORE_AVAILABLE && Platform.OS !== 'web' ? loadOfferingPackages(profile.id, 'gift') : Promise.resolve(null),
      myGifts(),
    ]);
    setGifts(list);
    const fromStore: Offer[] = [];
    for (const p of pk ?? []) {
      const m = monthsOfProduct(p.product.identifier);
      if (m) fromStore.push({ months: m, pkg: p, price: p.product.priceString });
    }
    fromStore.sort((a, b) => a.months - b.months);
    if (fromStore.length) {
      setOffers(fromStore);
      setCanBuy(true);
    } else {
      // Noch keine Geschenke im Store: Richtpreise zeigen, Kauf gesperrt
      const g = GUIDE_PRICES[plan?.market ?? ''] ?? GUIDE_PRICES.OTHER;
      setOffers([
        { months: 1, pkg: null, price: formatMoney(g.prices[0], g.currency, lang) },
        { months: 3, pkg: null, price: formatMoney(g.prices[1], g.currency, lang) },
      ]);
      setCanBuy(false);
    }
  }, [profile, lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const share = async (g: MyGift) => {
    try {
      await Share.share({ message: t('gift.shareText', { duration: t(`gift.months${g.months}`), code: g.code, link: giftLink(g.code) }) });
    } catch {
      /* Code steht zum Abschreiben auf der Seite */
    }
  };

  /** Nach dem Kauf: Server nachschauen lassen, bis der neue Code da ist (höchstens ~15 s) */
  const waitForCode = async (before: Set<string>) => {
    for (let i = 0; i < 5; i++) {
      await syncPlan();
      const list = await myGifts();
      if (list) setGifts(list);
      const neu = list?.find((g) => !before.has(g.code));
      if (neu) return neu;
      await new Promise((r) => setTimeout(r, 3000));
    }
    return null;
  };

  const onBuy = async () => {
    const offer = offers?.find((o) => o.months === months);
    if (!offer?.pkg || !profile || busy) return;
    setBusy(true);
    setNotice(null);
    setFresh(null);
    const before = new Set((gifts ?? []).map((g) => g.code));
    const res = await buy(profile.id, offer.pkg);
    if (res === 'ok') {
      const neu = await waitForCode(before);
      if (neu) {
        setFresh(neu);
        share(neu);
      } else setNotice('waiting');
    } else if (res === 'pending') setNotice('pending');
    else if (res === 'error') setNotice('error');
    setBusy(false);
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const stateText = (g: MyGift) => {
    const s = giftState(g);
    if (s === 'open') return t('gift.stateOpen', { date: formatDay(new Date(g.valid_until), lang) });
    return t(`gift.state_${s}`);
  };

  return (
    <PlainPage title={t('gift.title')} back>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('gift.intro')}</Text>

      {Platform.OS === 'web' ? (
        <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('gift.webOnly')}</Text>
      ) : offers === null ? (
        <ActivityIndicator color={app.accent} />
      ) : (
        <>
          {offers.map((o) => {
            const on = o.months === months;
            return (
              <Pressable
                key={o.months}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setMonths(o.months)}
                style={[styles.card, styles.pkg, { backgroundColor: app.surface, borderColor: on ? brand.gold : app.border, borderWidth: on ? 2 : 1 }]}
              >
                <Text style={[styles.pkgTitle, { color: app.text, textAlign: align, flex: 1 }]}>{t(`gift.months${o.months}`)}</Text>
                <Text style={[styles.price, { color: app.text }]}>{o.price}</Text>
              </Pressable>
            );
          })}
          <PrimaryButton label={canBuy ? t('gift.buy') : t('gold.soonButton')} onPress={onBuy} loading={busy} disabled={!canBuy || busy} />
          <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('gift.rules')}</Text>
        </>
      )}

      {notice === 'error' ? <ErrorText>{t('gold.notice.error')}</ErrorText> : null}
      {notice === 'waiting' ? <Text accessibilityRole="alert" style={[styles.text, { color: app.text, textAlign: align }]}>{t('gift.waiting')}</Text> : null}
      {notice === 'pending' ? <Text accessibilityRole="alert" style={[styles.text, { color: app.text, textAlign: align }]}>{t('gold.notice.pending')}</Text> : null}

      {fresh ? (
        <View style={[styles.card, styles.readyBox]}>
          <Text style={[styles.name, { color: '#1F4D2E', textAlign: align }]}>{t('gift.ready')}</Text>
          <Text selectable style={[styles.code, { color: '#1F4D2E' }]}>{fresh.code}</Text>
          <PrimaryButton label={t('gift.share')} onPress={() => share(fresh)} />
        </View>
      ) : null}

      <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('gift.mine')}</Text>
      {gifts === null ? <ActivityIndicator color={app.accent} /> : null}
      {gifts?.length === 0 ? <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('gift.none')}</Text> : null}
      {gifts?.map((g) => {
        const open = giftState(g) === 'open';
        return (
          <View key={g.code} style={[styles.card, { backgroundColor: app.surface, borderColor: app.border }]}>
            <Text style={[styles.name, { color: app.text, textAlign: align }]}>{t(`gift.months${g.months}`)}</Text>
            {open ? <Text selectable style={[styles.code, { color: app.text }]}>{g.code}</Text> : null}
            <Text style={[styles.small, { color: open ? '#1F6B3A' : app.textMuted, textAlign: align }]}>{stateText(g)}</Text>
            {open ? <LinkButton label={t('gift.share')} onPress={() => share(g)} /> : null}
          </View>
        );
      })}

      <LinkButton label={t('gift.toRedeem')} onPress={() => router.push('/gift/redeem')} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  readyBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  pkg: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pkgTitle: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  price: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  code: { fontFamily: fonts.bodySemiBold, fontSize: 22, letterSpacing: 2, textAlign: 'center', writingDirection: 'ltr' },
});
