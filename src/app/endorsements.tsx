/**
 * Tazkiya in der App: Bürgende einladen (Link teilen), Status, erinnern, zurückziehen,
 * erhaltene Empfehlungen ein- und ausblenden (nie ändern).
 */
import { Redirect, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Background } from '@/components/Background';
import { ErrorText, Input, PrimaryButton, SwitchRow } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import {
  createInvite,
  INVITE_NAME_MAX,
  inviteView,
  loadTazkiya,
  renewInvite,
  revokeInvite,
  setEndorsementVisible,
  slotsUsed,
  type Invite,
  type InviteError,
  type MyEndorsement,
} from '@/lib/tazkiya';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function Endorsements() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const { loading, registered, complete, profile } = useAuth();

  const [data, setData] = useState<{ invites: Invite[]; endorsements: MyEndorsement[]; max: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<InviteError | null>(null);
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!profile) return;
    const res = await loadTazkiya(profile.id);
    setFailed(!res);
    if (res) setData(res);
  }, [profile]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const share = async (who: string, url: string) => {
    setLink({ name: who, url });
    try {
      await Share.share({ message: t('tazkiya.app.shareText', { link: url }) });
    } catch {
      /* Teilen nicht möglich (z. B. im Browser) – der Link steht zum Kopieren auf der Seite */
    }
  };

  const invite = async () => {
    const who = name.trim();
    if (!who || busy) return;
    setBusy('new');
    setError(null);
    const res = await createInvite(who);
    setBusy(null);
    if (!res.ok) return setError(res.error);
    setName('');
    await reload();
    await share(who, res.link);
  };

  const remind = async (i: Invite) => {
    setBusy(i.id);
    setError(null);
    const res = await renewInvite(i.id);
    setBusy(null);
    if (!res.ok) return setError(res.error);
    await reload();
    await share(i.name, res.link);
  };

  const revoke = async (i: Invite) => {
    if (confirmRevoke !== i.id) return setConfirmRevoke(i.id);
    setBusy(i.id);
    await revokeInvite(i.id);
    setConfirmRevoke(null);
    setBusy(null);
    if (link?.name === i.name) setLink(null);
    await reload();
  };

  const toggle = async (e: MyEndorsement, visible: boolean) => {
    setData((d) => d && { ...d, endorsements: d.endorsements.map((x) => (x.id === e.id ? { ...x, is_visible: visible } : x)) });
    if (!(await setEndorsementVisible(e.id, visible))) await reload();
  };

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const dateText = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(t('meta.locale'), { day: 'numeric', month: 'long' });
    } catch {
      return iso.slice(0, 10);
    }
  };
  const used = data ? slotsUsed(data.invites, data.endorsements) : 0;
  const free = data ? Math.max(0, data.max - used) : 0;
  const open = (data?.invites ?? []).filter((i) => inviteView(i) !== null);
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
            {t('tazkiya.app.title')}
          </Text>
          <View style={styles.back} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.intro, { color: app.text, textAlign: align }]}>{t('tazkiya.app.intro')}</Text>
        <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.rules')}</Text>
        {failed ? <ErrorText>{t('tazkiya.app.errors.network')}</ErrorText> : null}
        {data ? (
          <Text style={[styles.heading, { color: app.accent, textAlign: align }]}>{t('tazkiya.app.slots', { used, max: data.max })}</Text>
        ) : null}

        {/* Erhaltene Empfehlungen */}
        {data?.endorsements.length ? (
          <>
            <Text style={[styles.heading, { color: app.text, textAlign: align }]}>{t('tazkiya.app.received')}</Text>
            {data.endorsements.map((e) => (
              <View key={e.id} style={card}>
                <Text style={[styles.name, { color: app.text, textAlign: align }]}>{e.endorser_name}</Text>
                <Text style={[styles.meta, { color: app.textMuted, textAlign: align }]}>
                  {t(`tazkiya.relations.${e.relation}`)} · {t('tazkiya.app.years', { count: e.years_known })}
                </Text>
                <Text style={[styles.body, { color: app.text, textAlign: align }]}>{e.text}</Text>
                {e.flagged ? (
                  <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.flagged')}</Text>
                ) : (
                  <SwitchRow title={t('tazkiya.app.visible')} hint={t('tazkiya.app.visibleHint')} value={e.is_visible} onChange={(v) => toggle(e, v)} />
                )}
              </View>
            ))}
          </>
        ) : null}

        {/* Offene Einladungen */}
        {open.length ? (
          <>
            <Text style={[styles.heading, { color: app.text, textAlign: align }]}>{t('tazkiya.app.invited')}</Text>
            {open.map((i) => {
              const view = inviteView(i);
              return (
                <View key={i.id} style={card}>
                  <Text style={[styles.name, { color: app.text, textAlign: align }]}>{i.name}</Text>
                  <Text style={[styles.meta, { color: view === 'expired' ? app.error ?? app.textMuted : app.textMuted, textAlign: align }]}>
                    {view === 'expired' ? t('tazkiya.app.expired') : t('tazkiya.app.waiting', { date: dateText(i.expires_at) })}
                  </Text>
                  <View style={styles.row}>
                    <SmallButton label={t('tazkiya.app.remind')} onPress={() => remind(i)} disabled={busy !== null} filled />
                    <SmallButton
                      label={confirmRevoke === i.id ? t('tazkiya.app.revokeConfirm') : t('tazkiya.app.revoke')}
                      onPress={() => revoke(i)}
                      disabled={busy !== null}
                    />
                  </View>
                  <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.remindHint')}</Text>
                </View>
              );
            })}
          </>
        ) : null}

        {/* Zuletzt erstellter Link (zum Kopieren, falls Teilen nicht geht) */}
        {link ? (
          <View style={card}>
            <Text style={[styles.meta, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.linkFor', { name: link.name })}</Text>
            <Text selectable style={[styles.link, { color: app.accent }]}>{link.url}</Text>
            <SmallButton label={t('tazkiya.app.shareAgain')} onPress={() => share(link.name, link.url)} filled />
          </View>
        ) : null}

        {/* Neue Einladung */}
        {data && free > 0 ? (
          <View style={card}>
            <Text style={[styles.heading, { color: app.text, textAlign: align, marginTop: 0 }]}>{t('tazkiya.app.newTitle')}</Text>
            <Input
              value={name}
              onChangeText={(v) => {
                setName(v.slice(0, INVITE_NAME_MAX));
                setError(null);
              }}
              maxLength={INVITE_NAME_MAX}
              placeholder={t('tazkiya.app.namePlaceholder')}
              accessibilityLabel={t('tazkiya.app.nameLabel')}
              onSubmitEditing={invite}
            />
            <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.nameHint')}</Text>
            <PrimaryButton label={t('tazkiya.app.invite')} onPress={invite} loading={busy === 'new'} disabled={!name.trim()} />
          </View>
        ) : data ? (
          <Text style={[styles.hint, { color: app.textMuted, textAlign: align }]}>{t('tazkiya.app.full', { max: data.max })}</Text>
        ) : null}
        {error ? <ErrorText>{t(`tazkiya.app.errors.${error}`)}</ErrorText> : null}
      </ScrollView>
    </View>
  );
}

function SmallButton({ label, onPress, disabled, filled }: { label: string; onPress: () => void; disabled?: boolean; filled?: boolean }) {
  const { theme } = useTheme();
  const app = theme.app;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.small,
        { borderColor: app.accent, backgroundColor: filled ? app.accent : app.surface, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.smallText, { color: filled ? app.onAccent : app.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: 1 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, flex: 1, textAlign: 'center' },
  content: { padding: 20, gap: 14, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  intro: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  heading: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, marginTop: 6 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 8 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  meta: { fontFamily: fonts.body, fontSize: 14 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  link: { fontFamily: fonts.body, fontSize: 13, writingDirection: 'ltr' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  small: { height: 40, borderRadius: 999, borderWidth: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  smallText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
