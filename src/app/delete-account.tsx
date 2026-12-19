import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { confirmWordMatches, finalDeletionDate, formatDay, requestDeletion, showStoreHint } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { loadPlan, type Plan } from '@/lib/gold';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Konto löschen: klare Erklärung, Bestätigungswort eintippen, dann abmelden. */
export default function DeleteAccount() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile, signOut } = useAuth();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const [plan, setPlan] = useState<Plan | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [doneAt, setDoneAt] = useState<Date | null>(null);
  const word = t('deleteAccount.word');

  useEffect(() => {
    loadPlan().then(setPlan);
  }, []);

  if (loading) return null;
  if (!profile && !doneAt) return <Redirect href="/" />;

  const finish = async () => {
    await signOut();
    router.replace('/');
  };

  if (doneAt) {
    return (
      <PlainPage title={t('deleteAccount.title')}>
        <Text accessibilityRole="header" style={[styles.doneTitle, { color: app.text }]}>{t('deleteAccount.doneTitle')}</Text>
        <Text style={[styles.text, { color: app.text, textAlign: 'center' }]}>
          {t('deleteAccount.doneText', { date: formatDay(doneAt, i18n.language) })}
        </Text>
        <PrimaryButton label={t('deleteAccount.doneButton')} onPress={finish} />
      </PlainPage>
    );
  }

  const confirm = async () => {
    setBusy(true);
    setError(false);
    const ok = await requestDeletion();
    setBusy(false);
    if (!ok) {
      setError(true);
      return;
    }
    setDoneAt(finalDeletionDate(new Date()));
  };

  const points = ['point1', 'point2', 'point3', 'point4'] as const;
  const ready = confirmWordMatches(typed, word);

  return (
    <PlainPage title={t('deleteAccount.title')} back>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('deleteAccount.intro')}</Text>
      <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
        {points.map((p) => (
          <View key={p} style={styles.point}>
            <Text style={[styles.dot, { color: app.error }]}>•</Text>
            <Text style={[styles.pointText, { color: app.text, textAlign: align }]}>{t(`deleteAccount.${p}`)}</Text>
          </View>
        ))}
      </View>
      {showStoreHint(plan) ? (
        <View style={[styles.box, styles.hintBox]}>
          <Text style={[styles.pointText, { color: '#5B4300', textAlign: align }]}>{t(Platform.OS === 'android' ? 'deleteAccount.storeHintAndroid' : 'deleteAccount.storeHint')}</Text>
        </View>
      ) : null}
      <Field label={t('deleteAccount.typeLabel', { word })}>
        <Input value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} placeholder={word} accessibilityLabel={t('deleteAccount.typeLabel', { word })} />
      </Field>
      {error ? <ErrorText>{t('deleteAccount.error')}</ErrorText> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready || busy, busy }}
        disabled={!ready || busy}
        onPress={confirm}
        style={({ pressed }) => [styles.danger, { backgroundColor: app.error, opacity: !ready || busy ? 0.4 : pressed ? 0.8 : 1 }]}
      >
        <Text style={styles.dangerText}>{busy ? '…' : t('deleteAccount.confirm')}</Text>
      </Pressable>
      <LinkButton label={t('story.foundLink')} onPress={() => router.push('/story')} />
      <LinkButton label={t('deleteAccount.cancel')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  hintBox: { backgroundColor: '#FFF6DB', borderColor: '#F0D98C' },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { fontFamily: fonts.bodySemiBold, fontSize: 18, lineHeight: 22 },
  pointText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, flex: 1 },
  danger: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  dangerText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: '#FFFFFF' },
  doneTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, textAlign: 'center', marginTop: 32 },
});
