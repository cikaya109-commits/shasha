/**
 * Wali-Ansicht (Web und App). Aufruf über den Einladungs-Link …/wali#SCHLÜSSEL oder direkt /wali.
 * Der Wali meldet sich mit eigener Nummer an (ohne Heiratsprofil) und kann die Chats NUR LESEN,
 * nur Nachrichten ab dem Moment, in dem er dazugekommen ist.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { CountryPicker } from '@/components/CountryPicker';
import { FamilyIcon } from '@/components/icons';
import { PlainPage } from '@/components/PlainPage';
import { VoiceBubble } from '@/components/VoiceBubble';
import { WebHead } from '@/components/WebHead';
import { Body, ErrorText, Field, Input, LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { COUNTRIES, DEFAULT_COUNTRY, toE164, type Country } from '@/lib/phone';
import { sendCode, verifyCode, type RegistrationError } from '@/lib/registration';
import { voiceUrl } from '@/lib/voice';
import {
  acceptInvite,
  inviteInfo,
  leaveAsWali,
  waliMessages,
  waliOverview,
  waliTokenFrom,
  type InviteInfo,
  type WaliChat,
  type WaliError,
  type WaliMessage,
  type WaliWoman,
} from '@/lib/wali';
import { callLogText } from '@/lib/calls';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Step = 'loading' | 'intro' | 'hasProfile' | 'phone' | 'code' | 'home' | 'chat';

export default function WaliPage() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const align = isRTL(i18n.language as Language) ? 'right' : 'left';
  const { loading, session, profile, signOut } = useAuth();
  const params = useLocalSearchParams<{ t?: string }>();
  const [token] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return waliTokenFrom(null, params.t);
    const fromUrl = waliTokenFrom(window.location.hash, params.t);
    try {
      if (fromUrl) window.sessionStorage.setItem('wali-token', fromUrl);
      return fromUrl ?? waliTokenFrom(null, window.sessionStorage.getItem('wali-token'));
    } catch {
      return fromUrl;
    }
  });

  const [step, setStep] = useState<Step>('loading');
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [number, setNumber] = useState('');
  const [picker, setPicker] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState<RegistrationError | null>(null);
  const [error, setError] = useState<WaliError | null>(null);
  const [women, setWomen] = useState<WaliWoman[] | null>(null);
  const [open, setOpen] = useState<{ woman: WaliWoman; chat: WaliChat } | null>(null);
  const [messages, setMessages] = useState<WaliMessage[] | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);

  const forgetToken = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem('wali-token');
      } catch {
        /* egal */
      }
    }
  };

  const loadHome = useCallback(async () => {
    const res = await waliOverview();
    if (res.ok) setWomen(res.data ?? []);
    else setError(res.error);
    setStep('home');
  }, []);

  // Angemeldet mit Link: prüfen, wer einlädt (geht nur mit Anmeldung)
  const checkInvite = useCallback(async () => {
    if (!token) return loadHome();
    const i = await inviteInfo(token);
    setInfo(i);
    if (i.state === 'open') return setStep('intro');
    forgetToken();
    await loadHome();
  }, [token, loadHome]);

  // Wali bestätigt die Einladung
  const accept = async () => {
    if (!token) return;
    setBusy(true);
    const res = await acceptInvite(token);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      if (res.error === 'has_profile') return setStep('hasProfile');
    }
    forgetToken();
    setInfo(null);
    await loadHome();
  };

  // Start: Link prüfen
  useEffect(() => {
    if (loading) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    if (session && profile) return setStep('hasProfile');
    if (session) checkInvite();
    else setStep('phone');
    // nur beim ersten Laden
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  useEffect(() => {
    if (step === 'home' && women === null) loadHome();
  }, [step, women, loadHome]);

  const e164 = toE164(country.dial, number);
  const send = async () => {
    if (!e164) return setLoginError('invalidPhone');
    setBusy(true);
    setLoginError(null);
    const res = await sendCode(e164);
    setBusy(false);
    if (!res.ok) return setLoginError(res.error);
    setCode('');
    setStep('code');
  };
  const verify = async () => {
    if (!e164 || code.trim().length < 6) return;
    setBusy(true);
    setLoginError(null);
    const res = await verifyCode(e164, code.trim());
    if (!res.ok) {
      setBusy(false);
      return setLoginError(res.error);
    }
    setBusy(false);
    await checkInvite();
  };

  const openChat = async (woman: WaliWoman, chat: WaliChat) => {
    setOpen({ woman, chat });
    setMessages(null);
    setStep('chat');
    const res = await waliMessages(woman.id, chat.match_id);
    if (res.ok) setMessages(res.data ?? []);
    else {
      setError(res.error);
      setMessages([]);
    }
  };

  const leave = async (id: string) => {
    setLeaving(null);
    await leaveAsWali(id);
    setWomen(null);
    loadHome();
  };

  const logout = async () => {
    await signOut();
    setWomen(null);
    setStep('phone');
  };

  // Sprachnachrichten abspielen
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [activeVoice, setActiveVoice] = useState<string | null>(null);
  const [loadingVoice, setLoadingVoice] = useState<string | null>(null);
  const toggleVoice = async (m: WaliMessage) => {
    if (!m.audio_path) return;
    if (activeVoice === m.id) {
      if (status.playing) player.pause();
      else {
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) await player.seekTo(0);
        player.play();
      }
      return;
    }
    setLoadingVoice(m.id);
    const uri = await voiceUrl(m.audio_path);
    setLoadingVoice(null);
    if (!uri) return;
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    player.replace({ uri });
    player.play();
    setActiveVoice(m.id);
  };

  const relation = (r: string | null | undefined) => (r ? t(`wali.relations.${r}`) : '');
  const head = (
    <WebHead>
      <title>Wali – shayra.</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="referrer" content="no-referrer" />
    </WebHead>
  );

  if (step === 'loading' || loading) {
    return (
      <PlainPage title={t('wali.waliTitle')}>
        {head}
        <ActivityIndicator color={app.accent} />
      </PlainPage>
    );
  }

  if (step === 'chat' && open) {
    return (
      <PlainPage title={open.chat.first_name ?? ''}>
        {head}
        <LinkButton label={t('wali.backToList')} onPress={() => setStep('home')} />
        <View style={[styles.badge, { borderColor: app.border, backgroundColor: app.surface }]}>
          <Text style={[styles.small, { color: app.textMuted, textAlign: 'center' }]}>
            {t('wali.readOnlyHint', { name: open.woman.first_name ?? '', date: formatDay(new Date(open.woman.since), i18n.language) })}
          </Text>
        </View>
        {messages === null ? <ActivityIndicator color={app.accent} /> : null}
        {messages?.length === 0 ? <Text style={[styles.small, { color: app.textMuted, textAlign: 'center' }]}>{t('wali.noMessages')}</Text> : null}
        {messages?.map((m) => {
          if (m.type === 'call') {
            const c = callLogText(m.call_kind === 'video' ? 'video' : 'audio', m.call_seconds ?? null);
            return (
              <Text key={m.id} style={[styles.small, { color: app.textMuted, textAlign: 'center', fontStyle: 'italic', marginVertical: 6 }]}>
                {(m.from_her ? open.woman.first_name : open.chat.first_name) ?? ''} · {t(c.key, { min: c.min })} ·{' '}
                {new Date(m.created_at).toLocaleString(t('meta.locale'), { dateStyle: 'short', timeStyle: 'short' })}
              </Text>
            );
          }
          return (
          <View key={m.id} style={{ alignItems: m.from_her ? 'flex-end' : 'flex-start' }}>
            <Text style={[styles.sender, { color: app.textMuted }]}>
              {m.from_her ? open.woman.first_name : open.chat.first_name} · {new Date(m.created_at).toLocaleString(t('meta.locale'), { dateStyle: 'short', timeStyle: 'short' })}
            </Text>
            <View style={[styles.bubble, m.from_her ? { backgroundColor: app.accent } : { backgroundColor: app.surface, borderColor: app.border, borderWidth: 1 }]}>
              {m.type === 'voice' && m.audio_path ? (
                <VoiceBubble
                  seconds={m.duration_s ?? 0}
                  playing={activeVoice === m.id && status.playing}
                  loading={loadingVoice === m.id}
                  progress={activeVoice === m.id && status.duration > 0 ? status.currentTime / status.duration : 0}
                  color={m.from_her ? '#FFFFFF' : app.accent}
                  trackColor={m.from_her ? 'rgba(255,255,255,0.3)' : app.border}
                  onToggle={() => toggleVoice(m)}
                />
              ) : (
                <Text style={[styles.msg, { color: m.from_her ? '#FFFFFF' : app.text, fontStyle: m.hidden_kind ? 'italic' : 'normal' }]}>
                  {m.hidden_kind ? t('wali.hiddenMessage') : m.body}
                </Text>
              )}
            </View>
          </View>
          );
        })}
        <PrimaryButton label={t('wali.refresh')} onPress={() => openChat(open.woman, open.chat)} />
      </PlainPage>
    );
  }

  if (step === 'home') {
    return (
      <PlainPage title={t('wali.waliTitle')}>
        {head}
        {women === null ? <ActivityIndicator color={app.accent} /> : null}
        {info && info.state !== 'open' ? <ErrorText>{t(`wali.closed.${info.state}`)}</ErrorText> : null}
        {error && error !== 'not_available' ? <ErrorText>{t(`wali.errors.${error === 'invite_used' || error === 'invite_expired' || error === 'invalid_invite' || error === 'already_guardian' ? error : 'generic'}`)}</ErrorText> : null}
        {women?.length === 0 ? <Body muted>{t('wali.nobody')}</Body> : null}
        {women?.map((w) => (
          <View key={w.id} style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
            <Text style={[styles.name, { color: app.text, textAlign: align }]}>{t('wali.youAccompany', { name: w.first_name ?? '', relation: relation(w.relation) })}</Text>
            <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('wali.since', { date: formatDay(new Date(w.since), i18n.language) })}</Text>
            {w.chats.length === 0 ? <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('wali.noChats')}</Text> : null}
            {w.chats.map((c) => (
              <Pressable
                key={c.match_id}
                accessibilityRole="button"
                onPress={() => openChat(w, c)}
                style={({ pressed }) => [styles.chatRow, { borderTopColor: app.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.chatName, { color: app.text, textAlign: align }]}>
                    {c.first_name}{c.age ? `, ${c.age}` : ''}{c.city ? ` · ${c.city}` : ''}
                  </Text>
                  <Text style={[styles.small, { color: app.textMuted, textAlign: align }]}>{t('wali.messagesCount', { count: c.count })}</Text>
                </View>
                <Text style={[styles.chatName, { color: app.textMuted }]}>›</Text>
              </Pressable>
            ))}
            {leaving === w.id ? (
              <View style={styles.row}>
                <Text style={[styles.small, { color: app.text, flex: 1 }]}>{t('wali.leaveConfirm', { name: w.first_name ?? '' })}</Text>
                <LinkButton label={t('wali.removeYes')} onPress={() => leave(w.id)} />
                <LinkButton label={t('wali.removeNo')} onPress={() => setLeaving(null)} />
              </View>
            ) : (
              <LinkButton label={t('wali.leave')} onPress={() => setLeaving(w.id)} />
            )}
          </View>
        ))}
        <LinkButton label={t('wali.logout')} onPress={logout} />
      </PlainPage>
    );
  }

  if (step === 'hasProfile') {
    return (
      <PlainPage title={t('wali.waliTitle')}>
        {head}
        <Body>{t('wali.hasProfile')}</Body>
        <PrimaryButton label={t('wali.logout')} onPress={logout} />
        <LinkButton label={t('wali.toApp')} onPress={() => router.replace('/')} />
      </PlainPage>
    );
  }

  return (
    <PlainPage title={t('wali.waliTitle')}>
      {head}
      <View style={[styles.icon, { backgroundColor: app.accent }]}>
        <FamilyIcon color="#FFFFFF" size={30} />
      </View>
      {step === 'intro' && info ? (
        <>
          <Text style={[styles.title, { color: app.text }]}>{t('wali.invitedBy', { name: info.firstName ?? '', relation: relation(info.relation) })}</Text>
          <View style={[styles.box, { backgroundColor: app.surface, borderColor: app.border }]}>
            {(['waliRule1', 'waliRule2', 'waliRule3', 'waliRule4'] as const).map((k) => (
              <Text key={k} style={[styles.small, { color: app.text, textAlign: align }]}>• {t(`wali.${k}`, { name: info.firstName ?? '' })}</Text>
            ))}
          </View>
          <PrimaryButton label={t('wali.accept')} onPress={accept} loading={busy} />
          <LinkButton label={t('wali.logout')} onPress={logout} />
        </>
      ) : null}

      {step === 'phone' ? (
        <>
          {token ? <Text style={[styles.title, { color: app.text }]}>{t('wali.invitedGeneric')}</Text> : null}
          <Body>{token ? t('wali.phoneHintInvite') : t('wali.phoneHint')}</Body>
          <Field label={t('register.phoneLabel')}>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => setPicker(true)} style={[styles.countryBtn, { borderColor: app.border, backgroundColor: app.surface }]}>
                <Text style={[styles.countryText, { color: app.text }]}>
                  {country.flag} +{country.dial}
                </Text>
              </Pressable>
              <Input
                style={{ flex: 1, writingDirection: 'ltr' }}
                value={number}
                onChangeText={(v) => {
                  setNumber(v);
                  setLoginError(null);
                }}
                keyboardType="phone-pad"
                autoComplete="tel"
                placeholder="79 123 45 67"
                accessibilityLabel={t('register.phoneLabel')}
                onSubmitEditing={send}
              />
            </View>
          </Field>
          <ErrorText>{loginError ? t(`register.errors.${loginError}`) : null}</ErrorText>
          <PrimaryButton label={t('register.sendCode')} onPress={send} loading={busy} disabled={!number.trim()} />
          <CountryPicker
            visible={picker}
            title={t('register.country')}
            selected={country.iso}
            onSelect={(iso) => {
              setCountry(COUNTRIES.find((c) => c.iso === iso) ?? DEFAULT_COUNTRY);
              setPicker(false);
            }}
            onClose={() => setPicker(false)}
          />
        </>
      ) : null}

      {step === 'code' ? (
        <>
          <Body>{t('wali.codeHint', { phone: e164 ?? '' })}</Body>
          <Field label={t('register.codeLabel')}>
            <Input value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} onSubmitEditing={verify} />
          </Field>
          <ErrorText>{loginError ? t(`register.errors.${loginError}`) : null}</ErrorText>
          <PrimaryButton label={t('wali.confirmCode')} onPress={verify} loading={busy} disabled={code.trim().length < 6} />
          <LinkButton label={t('register.back')} onPress={() => setStep('phone')} />
        </>
      ) : null}
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  icon: { width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 12 },
  title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, textAlign: 'center' },
  box: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  badge: { borderRadius: 12, borderWidth: 1, padding: 10 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  sender: { fontFamily: fonts.body, fontSize: 12, marginBottom: 2 },
  bubble: { maxWidth: '85%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  msg: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  chatRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: 1, paddingVertical: 6 },
  chatName: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  countryBtn: { height: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, justifyContent: 'center' },
  countryText: { fontFamily: fonts.bodyMedium, fontSize: 17 },
});
