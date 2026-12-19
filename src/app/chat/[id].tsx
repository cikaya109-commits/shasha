import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Background } from '@/components/Background';
import { BlockDialog } from '@/components/BlockDialog';
import { ResumeBox } from '@/components/ResumeBox';
import { EndConversationDialog } from '@/components/EndConversationDialog';
import { CommonGroundCard } from '@/components/CommonGround';
import { GoldIcon, PhoneIcon, ShieldIcon, VideoIcon } from '@/components/icons';
import { CALLS_SUPPORTED } from '@/components/calls/CallLayer';
import { type CallKind, type CallLogEntry, callLogText, getCallMinutes, GOLD_CALL_SECONDS, loadCallLog, startCall } from '@/lib/calls';
import { NikahLink } from '@/components/NikahLink';
import { LinkButton } from '@/components/ui';
import { VoiceBubble } from '@/components/VoiceBubble';
import { aboutMe, aboutOther } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
import { commonGround } from '@/lib/commonGround';
import { useFeatures } from '@/lib/features';
import { bothDone, loadNikah } from '@/lib/nikah';
import { loadScreenshotEvents, useCaptureBlock, useScreenshotNotice, type ScreenshotEvent } from '@/lib/screenshots';
import { pickStarters } from '@/lib/starters';
import { companionAction, type CompanionStep, dismissCompanionStep, loadCompanionStep } from '@/lib/companion';
import { CompanionCard } from '@/components/CompanionCard';
import {
  dayKey,
  getPartnerRead,
  lastReadOwnId,
  loadMessages,
  markChatRead,
  MESSAGE_MAX,
  mergeMessages,
  PAGE_SIZE,
  sendMessage,
  subscribeMessages,
  type ChatError,
  type Message,
} from '@/lib/chat';
import { TypingBubble } from '@/components/TypingBubble';
import { openTypingChannel, readTypingSignal, shouldSendTyping, TYPING_SHOW_MS, type TypingChannel } from '@/lib/typing';
import { getActiveChat, setActiveChat } from '@/lib/inbox';
import { flagNotice, markSafetyTipsSeen, safetyTipsSeen } from '@/lib/safety';
import { endedKind, findMatch, loadMatches, readableUntil, silenceDaysLeft, type Match } from '@/lib/matches';
import { loadPhotoLinks } from '@/lib/photos';
import { chatWaliActive } from '@/lib/wali';
import { formatDuration, sendVoice, toSeconds, VOICE_LINK_REFRESH_MS, VOICE_MAX_S, VOICE_RECORDING, voiceUrl } from '@/lib/voice';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** «Gelesen» wird alle 10 Sekunden nachgeschaut, solange der Chat offen ist. */
const READ_POLL_MS = 10_000;

type Row =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'msg'; key: string; msg: Message }
  | { kind: 'shot'; key: string; shot: ScreenshotEvent }
  | { kind: 'call'; key: string; call: CallLogEntry };

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = String(id ?? '');
  // Liest ein Wali (Familie der Frau) mit? Dann sehen beide einen Hinweis im Kopf.
  const [waliActive, setWaliActive] = useState(false);
  useEffect(() => {
    if (matchId) chatWaliActive(matchId).then(setWaliActive);
  }, [matchId]);
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const rtl = isRTL(lang as Language);
  const { theme, gender } = useTheme();
  const app = theme.app;
  const { loading, registered, complete, profile } = useAuth();
  const me = profile?.id ?? '';

  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [cover, setCover] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [partnerRead, setPartnerRead] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<ChatError | null>(null);
  const [menu, setMenu] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const focused = useRef(false);
  const [showTips, setShowTips] = useState(false);
  useEffect(() => {
    safetyTipsSeen().then((seen) => setShowTips(!seen));
  }, []);
  const closeTips = () => {
    setShowTips(false);
    markSafetyTipsSeen();
  };

  // Sprachnachrichten: ein gemeinsamer Abspieler für den ganzen Chat
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const [activeVoice, setActiveVoice] = useState<string | null>(null);
  const [loadingVoice, setLoadingVoice] = useState<string | null>(null);
  const urls = useRef(new Map<string, { url: string; at: number }>());
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const recState = useAudioRecorderState(recorder, 200);
  const recording = useRef(false);
  const [isRecording, setIsRecording] = useState(false);
  const [preview, setPreview] = useState<{ uri: string; seconds: number } | null>(null);
  const [voiceHint, setVoiceHint] = useState<'tooShort' | 'micDenied' | 'upload' | null>(null);

  const ready = registered && complete && !!me;

  const load = useCallback(async () => {
    setLoadError(false);
    const [mRes, msgRes] = await Promise.all([loadMatches(), loadMessages(matchId)]);
    if (!mRes.ok) {
      setLoadError(true);
      return;
    }
    const m = findMatch(mRes.matches, matchId);
    setMatch(m);
    if (!m) return;
    if (msgRes.ok) {
      setMessages((old) => mergeMessages(old ?? [], msgRes.messages));
      setHasMore(msgRes.messages.length === PAGE_SIZE);
    } else {
      setMessages((old) => old ?? []);
      setLoadError(true);
    }
    loadPhotoLinks([m.id]).then((links) => {
      const c = links.filter((l) => l.owner === m.id).sort((a, b) => a.position - b.position)[0];
      setCover(c?.full ?? c?.blur ?? null);
    });
    if (m.status !== 'waiting') {
      markChatRead(matchId);
      getPartnerRead(matchId).then(setPartnerRead);
    }
  }, [matchId]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  // Neue Nachrichten in Echtzeit
  useEffect(() => {
    if (!ready || match?.status !== 'active') return;
    return subscribeMessages(matchId, (msg) => {
      setMessages((old) => mergeMessages(old ?? [], [msg]));
      if (msg.sender_id !== me) setPartnerTyping(false);
      if (msg.sender_id !== me && focused.current) markChatRead(matchId);
      // Das Gegenüber hat freundlich beendet → Zustand neu laden
      if (msg.farewell && msg.sender_id !== me) load();
    });
  }, [ready, match?.status, matchId, me, load]);

  // Tipp-Anzeige: Gegenüber schreibt gerade (nur im aktiven Match, Server prüft)
  const [partnerTyping, setPartnerTyping] = useState(false);
  const typingRef = useRef<TypingChannel | null>(null);
  const lastTypingSent = useRef<number | null>(null);
  const partnerId = match?.id ?? null;
  useEffect(() => {
    if (!ready || match?.status !== 'active' || !me || !partnerId) return;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const ch = openTypingChannel(matchId, me, (payload) => {
      const on = readTypingSignal(payload, partnerId);
      if (on === null) return;
      if (hideTimer) clearTimeout(hideTimer);
      setPartnerTyping(on);
      if (on) hideTimer = setTimeout(() => setPartnerTyping(false), TYPING_SHOW_MS);
    });
    typingRef.current = ch;
    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      ch.send(false);
      ch.close();
      typingRef.current = null;
      lastTypingSent.current = null;
      setPartnerTyping(false);
    };
  }, [ready, match?.status, partnerId, matchId, me]);

  const signalTyping = (text: string) => {
    const now = Date.now();
    if (shouldSendTyping(text, lastTypingSent.current, now)) {
      typingRef.current?.send(true);
      lastTypingSent.current = now;
    } else if (!text.trim() && lastTypingSent.current !== null) {
      typingRef.current?.send(false);
      lastTypingSent.current = null;
    }
  };

  // Bildschirmfoto-Hinweise (eigene und von der anderen Person)
  const [shots, setShots] = useState<ScreenshotEvent[]>([]);
  const reloadShots = useCallback(() => {
    if (matchId) loadScreenshotEvents(matchId).then(setShots);
  }, [matchId]);
  useEffect(() => {
    if (ready && match && match.status !== 'waiting') reloadShots();
  }, [ready, match, reloadShots]);

  // Solange der Chat offen ist: gelesen markieren und «Gelesen» nachschauen
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setActiveChat(matchId);
      const leave = () => {
        focused.current = false;
        if (getActiveChat() === matchId) setActiveChat(null);
      };
      if (!ready || !match || match.status === 'waiting') return leave;
      markChatRead(matchId);
      if (match.status !== 'active') return leave;
      const timer = setInterval(() => {
        getPartnerRead(matchId).then(setPartnerRead);
        reloadShots();
      }, READ_POLL_MS);
      return () => {
        leave();
        clearInterval(timer);
      };
    }, [ready, match, matchId, reloadShots]),
  );

  const loadOlder = async () => {
    if (!messages?.length || !hasMore || loadingOlder) return;
    setLoadingOlder(true);
    const res = await loadMessages(matchId, messages[0].created_at);
    setLoadingOlder(false);
    if (!res.ok) return;
    setMessages((old) => mergeMessages(old ?? [], res.messages));
    setHasMore(res.messages.length === PAGE_SIZE);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    const res = await sendMessage(matchId, body);
    setSending(false);
    if (!res.ok) {
      setSendError(res.error);
      if (res.error === 'not_available') load();
      return;
    }
    setDraft('');
    typingRef.current?.send(false);
    lastTypingSent.current = null;
    setMessages((old) => mergeMessages(old ?? [], [res.message]));
  };

  // Abspielen: Link holen (kurz gültig), dann im gemeinsamen Abspieler starten
  const toggleVoice = async (key: string, getUri: () => Promise<string | null>) => {
    if (activeVoice === key) {
      if (playerStatus.playing) player.pause();
      else {
        if (playerStatus.didJustFinish || (playerStatus.duration > 0 && playerStatus.currentTime >= playerStatus.duration - 0.05)) await player.seekTo(0);
        player.play();
      }
      return;
    }
    setLoadingVoice(key);
    const uri = await getUri();
    setLoadingVoice(null);
    if (!uri) {
      setVoiceHint('upload');
      return;
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    player.replace({ uri });
    player.play();
    setActiveVoice(key);
  };

  const messageUri = (path: string) => async () => {
    const hit = urls.current.get(path);
    if (hit && Date.now() - hit.at < VOICE_LINK_REFRESH_MS) return hit.url;
    const url = await voiceUrl(path);
    if (url) urls.current.set(path, { url, at: Date.now() });
    return url;
  };

  const startRecording = async () => {
    if (recording.current || sending) return;
    setVoiceHint(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setVoiceHint('micDenied');
      return;
    }
    if (playerStatus.playing) player.pause();
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: VOICE_MAX_S });
    recording.current = true;
    setIsRecording(true);
  };

  const stopRecording = async () => {
    if (!recording.current) return;
    recording.current = false;
    const ms = recorder.getStatus().durationMillis;
    await recorder.stop();
    setIsRecording(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const seconds = toSeconds(ms);
    if (!seconds || !recorder.uri) {
      setVoiceHint('tooShort');
      return;
    }
    setPreview({ uri: recorder.uri, seconds });
  };

  // Nach 60 Sekunden automatisch beenden
  useEffect(() => {
    if (isRecording && recState.durationMillis >= VOICE_MAX_S * 1000) stopRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, recState.durationMillis]);

  const sendPreview = async () => {
    if (!preview || sending) return;
    if (activeVoice === 'preview') player.pause();
    setSending(true);
    setSendError(null);
    const res = await sendVoice(matchId, preview.uri, preview.seconds);
    setSending(false);
    if (!res.ok) {
      if (res.error === 'upload') setVoiceHint('upload');
      else setSendError(res.error);
      return;
    }
    setPreview(null);
    setActiveVoice(null);
    setMessages((old) => mergeMessages(old ?? [], [res.message]));
  };

  const discardPreview = () => {
    if (activeVoice === 'preview') player.pause();
    setActiveVoice(null);
    setPreview(null);
  };

  const progressOf = (key: string) =>
    activeVoice === key && playerStatus.duration > 0 ? playerStatus.currentTime / playerStatus.duration : 0;

  const readId = useMemo(() => (messages ? lastReadOwnId(messages, me, partnerRead) : null), [messages, me, partnerRead]);

  // Anruf-Einträge: sichtbar, solange ein Wali mitliest (beide sehen, was der Wali sieht)
  const [callLog, setCallLog] = useState<CallLogEntry[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (waliActive && matchId) loadCallLog(matchId).then(setCallLog);
      else setCallLog([]);
    }, [waliActive, matchId]),
  );

  // Zeilen für die umgedrehte Liste: neueste zuerst, Tages-Trennlinien
  const rows = useMemo<Row[]>(() => {
    if (!messages) return [];
    const out: Row[] = [];
    let lastDay = '';
    const today = dayKey(new Date().toISOString());
    const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
    // Hinweise nur ab der ältesten geladenen Nachricht einsortieren (ältere kommen mit «Ältere laden»)
    const from = messages.length > 0 && hasMore ? messages[0].created_at : '';
    type Item = { at: string; msg?: Message; shot?: ScreenshotEvent; call?: CallLogEntry };
    const items: Item[] = [
      ...messages.map((m) => ({ at: m.created_at, msg: m })),
      ...shots.filter((x) => x.created_at >= from).map((x) => ({ at: x.created_at, shot: x })),
      ...callLog.filter((x) => x.created_at >= from).map((x) => ({ at: x.created_at, call: x })),
    ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    for (const it of items) {
      const d = dayKey(it.at);
      if (d !== lastDay) {
        const label =
          d === today ? t('chat.today') : d === yesterday ? t('chat.yesterday') : new Date(it.at).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
        out.push({ kind: 'day', key: `day-${d}`, label });
        lastDay = d;
      }
      if (it.msg) out.push({ kind: 'msg', key: it.msg.id, msg: it.msg });
      else if (it.call) out.push({ kind: 'call', key: `call-${it.call.created_at}`, call: it.call });
      else if (it.shot) out.push({ kind: 'shot', key: `shot-${it.shot.created_at}-${it.shot.by_me}`, shot: it.shot });
    }
    return out.reverse();
  }, [messages, shots, callLog, hasMore, lang, t]);

  // Neue Hilfen (einzeln abschaltbar in app_config «features»)
  const features = useFeatures();
  useScreenshotNotice(match && match.status !== 'waiting' ? matchId : null, 'chat', features.screenshot_notice, reloadShots);
  useCaptureBlock('chat', features.block_capture);
  const common = useMemo(() => (profile && match ? commonGround(profile, match) : []), [profile, match]);
  const starters = useMemo(() => pickStarters(matchId, common), [matchId, common]);
  const [nikahDone, setNikahDone] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (features.nikah_guide && matchId) loadNikah(matchId).then((st) => setNikahDone(st ? bothDone(st) : null));
    }, [features.nikah_guide, matchId]),
  );
  // Begleitung: höchstens eine ruhige Karte (Server entscheidet, welche)
  const [companion, setCompanion] = useState<CompanionStep | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!matchId) return;
      let alive = true;
      loadCompanionStep(matchId).then((s) => alive && setCompanion(s));
      return () => {
        alive = false;
      };
    }, [matchId]),
  );

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));
  const openProfile = () => match && router.push({ pathname: '/match/[id]', params: { id: match.match_id, from: 'chat' } });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  const ctx = aboutOther(gender);

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === 'day') {
      return <Text style={[styles.day, { color: app.textMuted }]}>{item.label}</Text>;
    }
    if (item.kind === 'call') {
      const { key, min } = callLogText(item.call.kind, item.call.seconds);
      return (
        <Text accessibilityRole="text" style={[styles.shot, { color: app.textMuted }]}>
          {t(key, { min })} · {time(item.call.created_at)}
        </Text>
      );
    }
    if (item.kind === 'shot') {
      const place = item.shot.place === 'profile' ? 'Profile' : '';
      const key = item.shot.by_me ? `chat.shotMine${place}` : `chat.shotOther${place}`;
      const who = item.shot.by_me ? aboutMe(gender) : aboutOther(gender);
      return (
        <Text accessibilityRole="text" style={[styles.shot, { color: app.textMuted }]}>
          {t(key, { ...who, name: match?.first_name ?? '' })} · {time(item.shot.created_at)}
        </Text>
      );
    }
    const m = item.msg;
    const mine = m.sender_id === me;
    const hidden = m.hidden_kind !== null;
    const notice = flagNotice(m, me);
    const text = m.farewell
      ? t('focus.farewellText', mine ? aboutMe(gender) : aboutOther(gender))
      : hidden ? (mine ? t('chat.hiddenMine') : t('chat.hiddenTheirs')) : m.type === 'voice' ? t('chat.voiceSoon') : (m.body ?? '');
    return (
      <View style={[styles.msgWrap, { alignItems: mine ? 'flex-end' : 'flex-start' }]}>
        <View
          style={[
            styles.bubble,
            mine ? { backgroundColor: app.accent, borderBottomEndRadius: 6 } : { backgroundColor: app.surface, borderColor: app.border, borderWidth: 1, borderBottomStartRadius: 6 },
            hidden && { backgroundColor: 'transparent', borderColor: app.border, borderWidth: 1, borderStyle: 'dashed' },
          ]}
        >
          {m.type === 'voice' && m.audio_path && !hidden ? (
            <VoiceBubble
              seconds={m.duration_s ?? 0}
              playing={activeVoice === m.id && playerStatus.playing}
              loading={loadingVoice === m.id}
              progress={progressOf(m.id)}
              color={mine ? '#FFFFFF' : app.accent}
              trackColor={mine ? 'rgba(255,255,255,0.3)' : app.border}
              onToggle={() => toggleVoice(m.id, messageUri(m.audio_path!))}
            />
          ) : (
          <Text
            selectable={!hidden}
            style={[styles.msgText, { color: hidden ? app.textMuted : mine ? '#FFFFFF' : app.text, fontStyle: hidden ? 'italic' : 'normal', textAlign: rtl ? 'right' : 'left' }]}
          >
            {text}
          </Text>
          )}
          <Text style={[styles.time, { color: hidden ? app.textMuted : mine ? 'rgba(255,255,255,0.75)' : app.textMuted }]}>{time(m.created_at)}</Text>
        </View>
        {m.id === readId ? <Text style={[styles.read, { color: app.textMuted }]}>{t('chat.read')}</Text> : null}
        {notice ? (
          <View style={[styles.flagBox, { borderColor: notice === 'money' ? '#B54708' : app.border, backgroundColor: notice === 'money' ? '#FFFAEB' : app.surface }]}>
            <Text accessibilityRole="alert" style={[styles.flagText, { color: notice === 'money' ? '#93370D' : app.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t(`chat.flag.${notice}`)}
            </Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => match && router.push({ pathname: '/report/[id]', params: { id: match.id, name: match.first_name, from: 'chat' } })}
            >
              <Text style={[styles.flagLink, { color: notice === 'money' ? '#93370D' : app.accent, textAlign: rtl ? 'right' : 'left' }]}>
                {t('chat.flag.report', { name: match?.first_name ?? '' })}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  const canWrite = match?.status === 'active';
  const [calling, setCalling] = useState(false);
  const call = async (kind: CallKind) => {
    if (!match || calling) return;
    setCalling(true);
    const res = await startCall(matchId, kind);
    setCalling(false);
    if (res.ok) {
      router.push({ pathname: '/call/[id]', params: { id: res.callId, dir: 'out', kind, name: match.first_name ?? '' } });
      return;
    }
    const msg = t(`call.error.${res.error}`, { name: match.first_name ?? '' });
    const mins = res.error === 'no_minutes_me' ? await getCallMinutes() : null;
    if (mins && mins.limit < GOLD_CALL_SECONDS) {
      Alert.alert(msg, t('call.goldHint'), [
        { text: t('call.ok'), style: 'cancel' },
        { text: t('call.toGold'), onPress: () => router.push('/gold') },
      ]);
    } else Alert.alert(msg);
  };
  const daysLeft = match ? silenceDaysLeft(match) : null;
  const ended = match ? endedKind(match) : null;
  const until = match ? readableUntil(match) : null;
  const dateText = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  const left = MESSAGE_MAX - draft.length;

  // Begleitung: nicht gleichzeitig mit den Sicherheits-Tipps; Schritte ohne passende Funktion auslassen
  const companionShown =
    companion && canWrite && !showTips &&
    !(companion === 'call' && !CALLS_SUPPORTED) && !(companion === 'nikah' && !features.nikah_guide);
  const closeCompanion = (step: CompanionStep) => {
    setCompanion(null);
    dismissCompanionStep(matchId, step);
  };
  const openCompanion = (step: CompanionStep) => {
    const action = companionAction(step);
    closeCompanion(step);
    if (action.kind === 'draft') {
      const k = starters[starters.length - 1];
      if (k) setDraft(t(`chat.starters.${k}`, ctx).slice(0, MESSAGE_MAX));
    } else if (action.kind === 'call') call('audio');
    else if (action.kind === 'route') {
      if (action.pathname === '/guardians') router.push('/guardians');
      else router.push({ pathname: action.pathname, params: { id: matchId } });
    }
  };
  const companionCard =
    companionShown && companion ? (
      <CompanionCard
        step={companion}
        name={match?.first_name ?? ''}
        onOpen={companionAction(companion).kind === 'none' ? null : () => openCompanion(companion)}
        onLater={() => closeCompanion(companion)}
      />
    ) : null;

  return (
    <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
      <StatusBar style="dark" />
      <Background colors={app.background} diagonal />
      <SafeAreaView edges={['top']} style={{ backgroundColor: app.surface }}>
        <View style={[styles.header, { borderBottomColor: app.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('register.back')} hitSlop={10} onPress={back} style={styles.iconBtn}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Path d="M19 12H5M12 19l-7-7 7-7" />
            </Svg>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('chat.viewProfile')} onPress={openProfile} style={styles.person} disabled={!match}>
            <View style={[styles.avatar, { backgroundColor: app.border }]}>{cover ? <Image source={{ uri: cover }} style={styles.avatarImg} /> : null}</View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={[styles.name, { color: app.text, flexShrink: 1 }]}>{match?.first_name ?? ''}</Text>
                {match?.is_gold ? <View accessible accessibilityLabel={t('discover.goldA11y')}><GoldIcon color={brand.gold} size={15} /></View> : null}
              </View>
              {waliActive ? (
                <Text numberOfLines={1} accessibilityHint={t('wali.badgeHint')} style={[styles.waliBadge, { color: app.textMuted }]}>
                  {t('wali.badge')}
                </Text>
              ) : null}
            </View>
          </Pressable>
          {CALLS_SUPPORTED && canWrite ? (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={t('call.startAudio', { name: match?.first_name ?? '' })} hitSlop={6} onPress={() => call('audio')} style={styles.iconBtn} disabled={calling}>
                <PhoneIcon color={app.text} size={21} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('call.startVideo', { name: match?.first_name ?? '' })} hitSlop={6} onPress={() => call('video')} style={styles.iconBtn} disabled={calling}>
                <VideoIcon color={app.text} size={23} />
              </Pressable>
            </>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('chat.menu')} hitSlop={10} onPress={() => setMenu(true)} style={styles.iconBtn} disabled={!match}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill={app.text}>
              <Circle cx="5" cy="12" r="2" />
              <Circle cx="12" cy="12" r="2" />
              <Circle cx="19" cy="12" r="2" />
            </Svg>
          </Pressable>
        </View>
        {features.nikah_guide && match && match.status !== 'waiting' ? <NikahLink matchId={matchId} done={nikahDone} compact /> : null}
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {loadError && !messages?.length ? (
          <View style={styles.center}>
            <PlaceholderCard text={t('chat.loadError')} />
            <LinkButton label={t('discover.retry')} onPress={load} />
          </View>
        ) : match === null ? (
          <View style={styles.center}>
            <PlaceholderCard text={t('matches.notFound')} />
            <LinkButton label={t('register.back')} onPress={back} />
          </View>
        ) : match === undefined || messages === null ? (
          <ActivityIndicator color={app.accent} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => r.key}
            renderItem={renderRow}
            contentContainerStyle={styles.list}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <>
              {showTips && canWrite ? (
                <View style={[styles.tips, { backgroundColor: app.surface, borderColor: app.border }]}>
                  <View style={[styles.tipsHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <ShieldIcon color={app.accent} size={20} />
                    <Text accessibilityRole="header" style={[styles.tipsTitle, { color: app.text, textAlign: rtl ? 'right' : 'left' }]}>{t('chat.safety.title')}</Text>
                  </View>
                  {(['tip1', 'tip2', 'tip3', 'tip4'] as const).map((k) => (
                    <Text key={k} style={[styles.tipText, { color: app.text, textAlign: rtl ? 'right' : 'left' }]}>{`•  ${t(`chat.safety.${k}`, aboutMe(gender))}`}</Text>
                  ))}
                  <Pressable accessibilityRole="button" onPress={closeTips} hitSlop={8} style={{ alignSelf: rtl ? 'flex-start' : 'flex-end' }}>
                    <Text style={[styles.tipsOk, { color: app.accent }]}>{t('chat.safety.ok')}</Text>
                  </Pressable>
                </View>
              ) : null}
              {companionCard}
              {partnerTyping && canWrite ? (
                <TypingBubble
                  label={t('chat.typing', { ...aboutOther(gender), name: match?.first_name ?? '' })}
                  background={app.surface}
                  border={app.border}
                  dot={app.textMuted}
                />
              ) : null}
              </>
            }
            ListFooterComponent={loadingOlder ? <ActivityIndicator color={app.accent} style={{ marginVertical: 12 }} /> : undefined}
            ListEmptyComponent={
              <View style={[styles.empty, { transform: Platform.OS === 'android' ? [{ scale: -1 }] : [{ scaleY: -1 }] }]}>
                <View style={{ gap: 12 }}>
                  {features.common_ground ? <CommonGroundCard items={common} /> : null}
                  <PlaceholderCard heading={t('chat.emptyTitle')} text={t('chat.empty', ctx)} />
                </View>
              </View>
            }
          />
        )}

        {match && canWrite ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: app.surface }}>
            {daysLeft !== null && match.ends_at ? (
              <Text accessibilityRole="alert" style={[styles.rule, { color: app.accent }]}>{t('focus.endsOn', { date: dateText(match.ends_at) })}</Text>
            ) : null}
            {features.starters && !preview && !draft && messages && !messages.some((m) => m.sender_id === me) ? (
              <View style={styles.starters}>
                <Text style={[styles.startersTitle, { color: app.textMuted, textAlign: rtl ? 'right' : 'left' }]}>{t('chat.startersTitle')}</Text>
                {starters.map((k) => (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    accessibilityHint={t('chat.startersHint')}
                    onPress={() => setDraft(`${t('chat.starterGreeting', { name: match.first_name })}${t(`chat.starters.${k}`, ctx)}`.slice(0, MESSAGE_MAX))}
                    style={({ pressed }) => [styles.starter, { borderColor: app.accent, opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.starterText, { color: app.accent, textAlign: rtl ? 'right' : 'left' }]}>{t(`chat.starters.${k}`, ctx)}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {messages && messages.filter((m) => m.sender_id === me).length < 3 ? (
              <Text style={[styles.rule, { color: app.textMuted }]}>{t('chat.rule')}</Text>
            ) : null}
            {sendError ? <Text accessibilityRole="alert" style={[styles.sendError, { color: app.error }]}>{t(`chat.errors.${sendError}`)}</Text> : null}
            {voiceHint ? <Text accessibilityRole="alert" style={[styles.sendError, { color: app.error }]}>{t(`chat.voice.${voiceHint}`)}</Text> : null}
            {voiceHint === 'micDenied' && Platform.OS !== 'web' ? (
              <Pressable accessibilityRole="button" onPress={() => Linking.openSettings().catch(() => undefined)} hitSlop={8} style={styles.settingsLink}>
                <Text style={[styles.settingsLinkText, { color: app.accent }]}>{t('chat.voice.openSettings')}</Text>
              </Pressable>
            ) : null}
            {preview ? (
              <View style={[styles.inputBar, styles.previewBar]}>
                <Pressable accessibilityRole="button" onPress={discardPreview} disabled={sending} hitSlop={8} style={styles.iconBtn} accessibilityLabel={t('chat.voice.discard')}>
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={app.textMuted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                  </Svg>
                </Pressable>
                <View style={[styles.previewBox, { borderColor: app.border }]}>
                  <VoiceBubble
                    seconds={preview.seconds}
                    playing={activeVoice === 'preview' && playerStatus.playing}
                    progress={progressOf('preview')}
                    color={app.accent}
                    trackColor={app.border}
                    onToggle={() => toggleVoice('preview', async () => preview.uri)}
                  />
                </View>
                <SendButton label={t('chat.voice.send')} disabled={sending} busy={sending} color={app.accent} rtl={rtl} onPress={sendPreview} />
              </View>
            ) : (
              <View style={[styles.inputBar, { borderTopColor: app.border }]}>
                {isRecording ? (
                  <View style={[styles.recBox, { borderColor: brand.red }]} accessibilityLiveRegion="polite">
                    <View style={styles.recDot} />
                    <Text style={[styles.recText, { color: app.text }]}>
                      {formatDuration(recState.durationMillis / 1000)} / {formatDuration(VOICE_MAX_S)}
                    </Text>
                    <Text style={[styles.recHint, { color: app.textMuted }]}>{t('chat.voice.release')}</Text>
                  </View>
                ) : (
                  <TextInput
                    value={draft}
                    onChangeText={(v) => {
                      setDraft(v.slice(0, MESSAGE_MAX));
                      signalTyping(v);
                      if (sendError) setSendError(null);
                      if (voiceHint) setVoiceHint(null);
                    }}
                    placeholder={t('chat.placeholder')}
                    placeholderTextColor={app.placeholder}
                    accessibilityLabel={t('chat.placeholder')}
                    multiline
                    maxLength={MESSAGE_MAX}
                    style={[styles.input, { color: app.text, borderColor: app.border, backgroundColor: app.surface, textAlign: rtl ? 'right' : 'left' }]}
                  />
                )}
                {draft.trim() ? (
                  <SendButton label={t('chat.send')} disabled={sending} busy={sending} color={app.accent} rtl={rtl} onPress={send} />
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('chat.voice.hold')}
                    accessibilityHint={t('chat.voice.holdHint')}
                    onPressIn={startRecording}
                    onPressOut={stopRecording}
                    delayLongPress={60_000}
                    style={({ pressed }) => [styles.sendBtn, { backgroundColor: isRecording ? brand.red : app.accent, transform: [{ scale: isRecording || pressed ? 1.15 : 1 }] }]}
                  >
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Rect x="9" y="3" width="6" height="12" rx="3" />
                      <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                    </Svg>
                  </Pressable>
                )}
              </View>
            )}
            {left <= 50 ? <Text style={[styles.counter, { color: app.textMuted }]}>{t('chat.left', { count: left })}</Text> : null}
          </SafeAreaView>
        ) : match && match.status === 'waiting' ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: app.surface, padding: 16 }}>
            <Text style={[styles.rule, { color: app.textMuted }]}>{t('matches.waitingLong')}</Text>
          </SafeAreaView>
        ) : match && ended ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: app.surface, padding: 16 }}>
            <Text style={[styles.rule, { color: app.textMuted }]}>
              {t(`focus.${ended === 'byMe' ? 'endedByMe' : ended === 'byOther' ? 'endedByOther' : 'endedSilence'}`, {
                ...aboutOther(gender),
                name: match.first_name,
                date: until ? dateText(until.toISOString()) : '',
              })}
            </Text>
            {ended !== 'silence' ? <ResumeBox matchId={matchId} name={match.first_name} ctx={aboutOther(gender)} onResumed={load} /> : null}
          </SafeAreaView>
        ) : null}
      </KeyboardAvoidingView>

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.menuOverlay} onPress={() => setMenu(false)} accessibilityLabel={t('block.cancel')}>
          <View style={[styles.menu, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenu(false);
                openProfile();
              }}
              style={styles.menuItem}
            >
              <Text style={[styles.menuText, { color: app.text }]}>{t('chat.viewProfile')}</Text>
            </Pressable>
            {match && match.status !== 'ended' ? (
              <>
                <View style={[styles.sep, { backgroundColor: app.border }]} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMenu(false);
                    setEndOpen(true);
                  }}
                  style={styles.menuItem}
                >
                  <Text style={[styles.menuText, { color: app.text }]}>{t('focus.endButton')}</Text>
                </Pressable>
              </>
            ) : null}
            <View style={[styles.sep, { backgroundColor: app.border }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenu(false);
                if (match) router.push({ pathname: '/story/[id]', params: { id: match.match_id } });
              }}
              style={styles.menuItem}
            >
              <Text style={[styles.menuText, { color: app.text }]}>{t('story.menu')}</Text>
            </Pressable>
            <View style={[styles.sep, { backgroundColor: app.border }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenu(false);
                if (match) router.push({ pathname: '/report/[id]', params: { id: match.id, name: match.first_name, from: 'chat' } });
              }}
              style={styles.menuItem}
            >
              <Text style={[styles.menuText, { color: app.text }]}>{t('report.link', { name: match?.first_name ?? '' })}</Text>
            </Pressable>
            <View style={[styles.sep, { backgroundColor: app.border }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenu(false);
                setBlockOpen(true);
              }}
              style={styles.menuItem}
            >
              <Text style={[styles.menuText, { color: '#B42318' }]}>{t('block.button', { name: match?.first_name ?? '' })}</Text>
            </Pressable>
            <View style={[styles.sep, { backgroundColor: app.border }]} />
            <Pressable accessibilityRole="button" onPress={() => setMenu(false)} style={styles.menuItem}>
              <Text style={[styles.menuText, { color: app.textMuted }]}>{t('block.cancel')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {match ? (
        <EndConversationDialog
          visible={endOpen}
          matchId={matchId}
          name={match.first_name}
          onClose={() => setEndOpen(false)}
          onEnded={() => {
            setEndOpen(false);
            load();
          }}
        />
      ) : null}

      {match ? (
        <BlockDialog
          visible={blockOpen}
          name={match.first_name}
          personId={match.id}
          onClose={() => setBlockOpen(false)}
          onBlocked={() => {
            setBlockOpen(false);
            router.replace('/matches');
          }}
        />
      ) : null}
    </View>
  );
}

function SendButton({ label, disabled, busy, color, rtl, onPress }: { label: string; disabled: boolean; busy: boolean; color: string; rtl: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.sendBtn, { backgroundColor: color, opacity: disabled && !busy ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      {busy ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
          <Path d="M5 12h14M13 6l6 6-6 6" />
        </Svg>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 6, borderBottomWidth: 1, gap: 4 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  waliBadge: { fontFamily: fonts.body, fontSize: 12, lineHeight: 15 },
  avatar: { width: 38, height: 38, borderRadius: 999, overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  center: { padding: 20, gap: 12 },
  list: { padding: 14, gap: 6, flexGrow: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: 6 },
  day: { alignSelf: 'center', fontFamily: fonts.bodySemiBold, fontSize: 12, marginVertical: 10 },
  shot: { alignSelf: 'center', textAlign: 'center', fontFamily: fonts.body, fontSize: 12, fontStyle: 'italic', marginVertical: 8, paddingHorizontal: 24 },
  msgWrap: { width: '100%' },
  flagBox: { maxWidth: '82%', borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 4, gap: 4 },
  flagText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  flagLink: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  tips: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginTop: 10 },
  starters: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  startersTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18 },
  starter: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  starterText: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  tipsHead: { alignItems: 'center', gap: 8 },
  tipsTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, flex: 1 },
  tipText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  tipsOk: { fontFamily: fonts.bodySemiBold, fontSize: 14, paddingVertical: 4 },
  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 6, gap: 2 },
  msgText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  time: { fontFamily: fonts.body, fontSize: 11, alignSelf: 'flex-end' },
  read: { fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 3, marginHorizontal: 6 },
  rule: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, textAlign: 'center', paddingHorizontal: 16, paddingTop: 8 },
  sendError: { fontFamily: fonts.bodyMedium, fontSize: 13, textAlign: 'center', paddingHorizontal: 16, paddingTop: 6 },
  settingsLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  settingsLinkText: { fontFamily: fonts.bodySemiBold, fontSize: 14, textDecorationLine: 'underline' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 0 },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.body, fontSize: 16 },
  sendBtn: { width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  previewBar: { alignItems: 'center' },
  previewBox: { flex: 1, borderWidth: 1, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 6 },
  recBox: { flex: 1, minHeight: 44, borderWidth: 1.5, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  recDot: { width: 10, height: 10, borderRadius: 999, backgroundColor: brand.red },
  recText: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  recHint: { fontFamily: fonts.body, fontSize: 12, flex: 1, textAlign: 'right' },
  counter: { fontFamily: fonts.body, fontSize: 12, textAlign: 'right', paddingHorizontal: 20, paddingBottom: 6 },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 12 },
  menu: { borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  menuItem: { paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center' },
  menuText: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  sep: { height: 1 },
});
