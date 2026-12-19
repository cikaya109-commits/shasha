/**
 * Gold-Geschenk einlösen. Aufruf aus der App (Gold-Seite), über den App-Link shayra://gift/redeem?code=…
 * oder über den geteilten Link …/gift/redeem#CODE (Webseite: zeigt den Code und den Weg in die App).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { WebHead } from '@/components/WebHead';
import { ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { giftCodeFrom, normalizeGiftCode, redeemGift, type RedeemError } from '@/lib/gift';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function RedeemGift() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const align = isRTL(lang as Language) ? 'right' : 'left';
  const { loading, registered } = useAuth();
  const params = useLocalSearchParams<{ code?: string }>();
  const [fromLink] = useState(() =>
    giftCodeFrom(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : null, typeof params.code === 'string' ? params.code : null),
  );
  const [code, setCode] = useState(fromLink ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RedeemError | null>(null);
  const [until, setUntil] = useState<string | null>(null);

  if (loading) return null;

  // Webseite: Code zeigen und in die App schicken (eingelöst wird in der App)
  if (Platform.OS === 'web') {
    return (
      <PlainPage title={t('gift.redeemTitle')}>
        <WebHead>
          <meta name="robots" content="noindex" />
        </WebHead>
        <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('gift.webIntro')}</Text>
        {fromLink ? <Text selectable style={[styles.code, { color: app.text }]}>{fromLink}</Text> : null}
        <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('gift.webSteps')}</Text>
        {fromLink ? <PrimaryButton label={t('gift.openApp')} onPress={() => Linking.openURL(`shayra://gift/redeem?code=${fromLink}`)} /> : null}
      </PlainPage>
    );
  }

  // App, noch nicht angemeldet: Code merken lassen, zuerst anmelden
  if (!registered) {
    return (
      <PlainPage title={t('gift.redeemTitle')} back>
        <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('gift.signInFirst')}</Text>
        {fromLink ? <Text selectable style={[styles.code, { color: app.text }]}>{fromLink}</Text> : null}
        <PrimaryButton label={t('gift.toStart')} onPress={() => router.replace('/')} />
      </PlainPage>
    );
  }

  const onRedeem = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await redeemGift(code);
    setBusy(false);
    if (res.ok) setUntil(res.until);
    else setError(res.error);
  };

  return (
    <PlainPage title={t('gift.redeemTitle')} back>
      {until ? (
        <View style={[styles.card, styles.readyBox]}>
          <Text accessibilityRole="alert" style={[styles.name, { color: '#1F4D2E', textAlign: align }]}>{t('gift.redeemed', { date: formatDay(new Date(until), lang) })}</Text>
          <PrimaryButton label={t('gift.toGold')} onPress={() => router.replace('/gold')} />
        </View>
      ) : (
        <>
          <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('gift.redeemIntro')}</Text>
          <Field label={t('gift.codeLabel')}>
            <Input
              value={code}
              onChangeText={(v) => setCode(normalizeGiftCode(v) ?? v.toUpperCase().slice(0, 40))}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="ABCD-EFGH-JKLM"
              accessibilityLabel={t('gift.codeLabel')}
            />
          </Field>
          <PrimaryButton label={t('gift.redeem')} onPress={onRedeem} loading={busy} disabled={!normalizeGiftCode(code) || busy} />
          {error ? <ErrorText>{t(`gift.errors.${error}`)}</ErrorText> : null}
          <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('gift.redeemHint')}</Text>
        </>
      )}
      <LinkButton label={t('gift.toGift')} onPress={() => router.push('/gift')} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  readyBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  code: { fontFamily: fonts.bodySemiBold, fontSize: 22, letterSpacing: 2, textAlign: 'center', writingDirection: 'ltr' },
});
