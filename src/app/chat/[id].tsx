import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { PlaceholderCard } from '@/components/AppScreen';
import { Background } from '@/components/Background';
import { BlockDialog } from '@/components/BlockDialog';
import { LinkButton } from '@/components/ui';
import { aboutOther } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { useAuth } from '@/lib/auth';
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
import { findMatch, loadMatches, type Match } from '@/lib/matches';
import { loadPhotoLinks } from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** «Gelesen» wird alle 10 Sekunden nachgeschaut, solange der Chat offen ist. */
const READ_POLL_MS = 10_000;

type Row = { kind: 'day'; key: string; label: string } | { kind: 'msg'; key: string; msg: Message };

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = String(id ?? '');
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
  const focused = useRef(false);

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
    if (m.status === 'active') {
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
      if (msg.sender_id !== me && focused.current) markChatRead(matchId);
    });
  }, [ready, match?.status, matchId, me]);

  // Solange der Chat offen ist: gelesen markieren und «Gelesen» nachschauen
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (!ready || match?.status !== 'active') return () => (focused.current = false);
      markChatRead(matchId);
      const timer = setInterval(() => getPartnerRead(matchId).then(setPartnerRead), READ_POLL_MS);
      return () => {
        focused.current = false;
        clearInterval(timer);
      };
    }, [ready, match?.status, matchId]),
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
    setMessages((old) => mergeMessages(old ?? [], [res.message]));
  };

  const readId = useMemo(() => (messages ? lastReadOwnId(messages, me, partnerRead) : null), [messages, me, partnerRead]);

  // Zeilen für die umgedrehte Liste: neueste zuerst, Tages-Trennlinien
  const rows = useMemo<Row[]>(() => {
    if (!messages) return [];
    const out: Row[] = [];
    let lastDay = '';
    const today = dayKey(new Date().toISOString());
    const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
    for (const m of messages) {
      const d = dayKey(m.created_at);
      if (d !== lastDay) {
        const label =
          d === today ? t('chat.today') : d === yesterday ? t('chat.yesterday') : new Date(m.created_at).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
        out.push({ kind: 'day', key: `day-${d}`, label });
        lastDay = d;
      }
      out.push({ kind: 'msg', key: m.id, msg: m });
    }
    return out.reverse();
  }, [messages, lang, t]);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/matches'));
  const openProfile = () => match && router.push({ pathname: '/match/[id]', params: { id: match.match_id } });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  const ctx = aboutOther(gender);

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === 'day') {
      return <Text style={[styles.day, { color: app.textMuted }]}>{item.label}</Text>;
    }
    const m = item.msg;
    const mine = m.sender_id === me;
    const hidden = m.hidden_kind !== null;
    const text = hidden ? (mine ? t('chat.hiddenMine') : t('chat.hiddenTheirs')) : m.type === 'voice' ? t('chat.voiceSoon') : (m.body ?? '');
    return (
      <View style={[styles.msgWrap, { alignItems: mine ? 'flex-end' : 'flex-start' }]}>
        <View
          style={[
            styles.bubble,
            mine ? { backgroundColor: app.accent, borderBottomEndRadius: 6 } : { backgroundColor: app.surface, borderColor: app.border, borderWidth: 1, borderBottomStartRadius: 6 },
            hidden && { backgroundColor: 'transparent', borderColor: app.border, borderWidth: 1, borderStyle: 'dashed' },
          ]}
        >
          <Text
            selectable={!hidden}
            style={[styles.msgText, { color: hidden ? app.textMuted : mine ? '#FFFFFF' : app.text, fontStyle: hidden ? 'italic' : 'normal', textAlign: rtl ? 'right' : 'left' }]}
          >
            {text}
          </Text>
          <Text style={[styles.time, { color: hidden ? app.textMuted : mine ? 'rgba(255,255,255,0.75)' : app.textMuted }]}>{time(m.created_at)}</Text>
        </View>
        {m.id === readId ? <Text style={[styles.read, { color: app.textMuted }]}>{t('chat.read')}</Text> : null}
      </View>
    );
  };

  const canWrite = match?.status === 'active';
  const left = MESSAGE_MAX - draft.length;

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
            <Text numberOfLines={1} style={[styles.name, { color: app.text }]}>{match?.first_name ?? ''}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('chat.menu')} hitSlop={10} onPress={() => setMenu(true)} style={styles.iconBtn} disabled={!match}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill={app.text}>
              <Circle cx="5" cy="12" r="2" />
              <Circle cx="12" cy="12" r="2" />
              <Circle cx="19" cy="12" r="2" />
            </Svg>
          </Pressable>
        </View>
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
            ListFooterComponent={loadingOlder ? <ActivityIndicator color={app.accent} style={{ marginVertical: 12 }} /> : undefined}
            ListEmptyComponent={
              <View style={[styles.empty, { transform: [{ scaleY: -1 }] }]}>
                <PlaceholderCard heading={t('chat.emptyTitle')} text={t('chat.empty', ctx)} />
              </View>
            }
          />
        )}

        {match && canWrite ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: app.surface }}>
            {messages && messages.filter((m) => m.sender_id === me).length < 3 ? (
              <Text style={[styles.rule, { color: app.textMuted }]}>{t('chat.rule')}</Text>
            ) : null}
            {sendError ? <Text accessibilityRole="alert" style={[styles.sendError, { color: app.error }]}>{t(`chat.errors.${sendError}`)}</Text> : null}
            <View style={[styles.inputBar, { borderTopColor: app.border }]}>
              <TextInput
                value={draft}
                onChangeText={(v) => {
                  setDraft(v.slice(0, MESSAGE_MAX));
                  if (sendError) setSendError(null);
                }}
                placeholder={t('chat.placeholder')}
                placeholderTextColor={app.placeholder}
                accessibilityLabel={t('chat.placeholder')}
                multiline
                maxLength={MESSAGE_MAX}
                style={[styles.input, { color: app.text, borderColor: app.border, backgroundColor: app.surface, textAlign: rtl ? 'right' : 'left' }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.send')}
                accessibilityState={{ disabled: !draft.trim() || sending, busy: sending }}
                disabled={!draft.trim() || sending}
                onPress={send}
                style={({ pressed }) => [styles.sendBtn, { backgroundColor: app.accent, opacity: !draft.trim() || sending ? 0.4 : pressed ? 0.8 : 1 }]}
              >
                {sending ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}>
                    <Path d="M5 12h14M13 6l6 6-6 6" />
                  </Svg>
                )}
              </Pressable>
            </View>
            {left <= 50 ? <Text style={[styles.counter, { color: app.textMuted }]}>{t('chat.left', { count: left })}</Text> : null}
          </SafeAreaView>
        ) : match && match.status === 'waiting' ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: app.surface, padding: 16 }}>
            <Text style={[styles.rule, { color: app.textMuted }]}>{t('matches.waitingLong')}</Text>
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 6, borderBottomWidth: 1, gap: 4 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 999, overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  name: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  center: { padding: 20, gap: 12 },
  list: { padding: 14, gap: 6, flexGrow: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: 6 },
  day: { alignSelf: 'center', fontFamily: fonts.bodySemiBold, fontSize: 12, marginVertical: 10 },
  msgWrap: { width: '100%' },
  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 6, gap: 2 },
  msgText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  time: { fontFamily: fonts.body, fontSize: 11, alignSelf: 'flex-end' },
  read: { fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 3, marginHorizontal: 6 },
  rule: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, textAlign: 'center', paddingHorizontal: 16, paddingTop: 8 },
  sendError: { fontFamily: fonts.bodyMedium, fontSize: 13, textAlign: 'center', paddingHorizontal: 16, paddingTop: 6 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 0 },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: fonts.body, fontSize: 16 },
  sendBtn: { width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  counter: { fontFamily: fonts.body, fontSize: 12, textAlign: 'right', paddingHorizontal: 20, paddingBottom: 6 },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 12 },
  menu: { borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  menuItem: { paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center' },
  menuText: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  sep: { height: 1 },
});
