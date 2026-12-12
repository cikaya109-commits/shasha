import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { FamilyIcon } from '@/components/icons';
import { PlainPage } from '@/components/PlainPage';
import { ErrorText, PrimaryButton, RadioRow } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { inviteGuardian, MAX_GUARDIANS, myGuardians, RELATIONS, removeGuardian, slotsUsed, waliLink, type Guardian, type Relation, type WaliError } from '@/lib/wali';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Wali (Familie): Vertrauensperson einladen, sehen, entfernen. Nur für Frauen. */
export default function Guardians() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, profile } = useAuth();
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const [list, setList] = useState<Guardian[] | null>(null);
  const [relation, setRelation] = useState<Relation | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WaliError | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await myGuardians();
    if (res.ok) setList(res.data ?? []);
    else setError(res.error);
  }, []);
  useEffect(() => {
    if (profile?.gender === 'female') load();
  }, [profile?.gender, load]);

  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  if (profile.gender !== 'female') return <Redirect href="/profile" />;

  const share = async (url: string) => {
    try {
      await Share.share({ message: t('wali.shareText', { link: url }) });
    } catch {
      /* im Browser ohne Teilen: der Link steht zum Kopieren auf der Seite */
    }
  };

  const invite = async () => {
    if (!relation || busy) return;
    setBusy(true);
    setError(null);
    const res = await inviteGuardian(relation);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    const url = waliLink(res.data.token);
    setLink(url);
    setRelation(null);
    load();
    share(url);
  };

  const remove = async (id: string) => {
    setConfirmRemove(null);
    const res = await removeGuardian(id);
    if (!res.ok) setError(res.error);
    load();
  };

  const full = list ? slotsUsed(list) >= MAX_GUARDIANS : false;
  const statusText = (g: Guardian) =>
    g.status === 'active'
      ? t('wali.statusActive', { date: g.accepted_at ? formatDay(new Date(g.accepted_at), i18n.language) : '', end: g.phone_end ?? '' })
      : g.status === 'pending'
        ? t('wali.statusPending', { date: formatDay(new Date(g.expires_at), i18n.language) })
        : t('wali.statusExpired');

  return (
    <PlainPage title={t('wali.title')} back>
      <View style={[styles.icon, { backgroundColor: app.accent }]}>
        <FamilyIcon color="#FFFFFF" size={30} />
      </View>
      <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('wali.intro')}</Text>
      <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
        {(['rule1', 'rule2', 'rule3', 'rule4'] as const).map((k) => (
          <View key={k} style={styles.point}>
            <Text style={[styles.dot, { color: app.accent }]}>•</Text>
            <Text style={[styles.pointText, { color: app.text, textAlign: align }]}>{t(`wali.${k}`)}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('wali.listTitle', { used: list ? slotsUsed(list) : 0, max: MAX_GUARDIANS })}</Text>
      {list === null ? <ActivityIndicator color={app.accent} /> : null}
      {list?.length === 0 ? <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('wali.none')}</Text> : null}
      {list?.map((g) => (
        <View key={g.id} style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
          <Text style={[styles.name, { color: app.text, textAlign: align }]}>{t(`wali.relations.${g.relation}`)}</Text>
          <Text style={[styles.small, { color: g.status === 'active' ? '#1F6B3A' : app.textMuted, textAlign: align }]}>{statusText(g)}</Text>
          {confirmRemove === g.id ? (
            <View style={styles.row}>
              <Text style={[styles.small, { color: app.text, flex: 1, textAlign: align }]}>{t(g.status === 'active' ? 'wali.removeConfirm' : 'wali.revokeConfirm')}</Text>
              <Pressable accessibilityRole="button" onPress={() => remove(g.id)} hitSlop={8} style={styles.linkBtn}>
                <Text style={[styles.linkText, { color: app.error }]}>{t('wali.removeYes')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setConfirmRemove(null)} hitSlop={8} style={styles.linkBtn}>
                <Text style={[styles.linkText, { color: app.text }]}>{t('wali.removeNo')}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setConfirmRemove(g.id)} hitSlop={8} style={styles.linkBtn}>
              <Text style={[styles.linkText, { color: app.error }]}>{t(g.status === 'active' ? 'wali.remove' : 'wali.revoke')}</Text>
            </Pressable>
          )}
        </View>
      ))}

      {link ? (
        <View style={[styles.box, styles.readyBox]}>
          <Text style={[styles.name, { color: '#1F4D2E', textAlign: align }]}>{t('wali.linkReady')}</Text>
          <Text selectable style={[styles.small, { color: '#1F4D2E', textAlign: align }]}>{link}</Text>
          <PrimaryButton label={t('wali.shareAgain')} onPress={() => share(link)} />
        </View>
      ) : null}

      {!full && list ? (
        <View style={{ gap: 10 }}>
          <Text style={[styles.head, { color: app.textMuted, textAlign: align }]}>{t('wali.inviteTitle')}</Text>
          {RELATIONS.map((r) => (
            <RadioRow key={r} selected={relation === r} onPress={() => setRelation(r)} label={t(`wali.relations.${r}`)} />
          ))}
          <PrimaryButton label={t('wali.invite')} onPress={invite} loading={busy} disabled={!relation} />
        </View>
      ) : null}
      {full ? <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('wali.full', { max: MAX_GUARDIANS })}</Text> : null}
      {error ? <ErrorText>{t(`wali.errors.${error === 'too_many_guardians' ? 'full' : 'generic'}`)}</ErrorText> : null}
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  icon: { width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 12 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  readyBox: { backgroundColor: '#E8F5EC', borderColor: '#B7DEC3' },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { fontFamily: fonts.bodySemiBold, fontSize: 18, lineHeight: 22 },
  pointText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, flex: 1 },
  head: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 8 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  linkBtn: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: 14, textDecorationLine: 'underline' },
});
