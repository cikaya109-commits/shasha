import {
  type Call,
  CallingState,
  callManager,
  ParticipantView,
  StreamCall,
  StreamVideo,
  useCallStateHooks,
} from '@stream-io/video-react-native-sdk';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/AppText';
import { FlipIcon, MicIcon, MicOffIcon, PhoneIcon, SpeakerIcon, VideoIcon, VideoOffIcon } from '@/components/icons';
import {
  CALL_WARN_SECONDS,
  type CallError,
  callRemaining,
  type CallKind,
  callSound,
  clock,
  endCall,
  fetchCallToken,
  RING_SECONDS,
  waitingKey,
} from '@/lib/calls';
import { ensureCallPermissions } from '@/lib/callPermissions';
import { supabase } from '@/lib/supabase';
import { brand, fonts } from '@/theme/tokens';

import { useCallSound } from './callSounds.native';
import { CallingxModule } from '@stream-io/react-native-callingx';
import { getVideoClient } from './CallLayer.native';
import { lockscreenCallEnded, lockscreenCallStarted } from './lockscreenGuard.native';
import { answeredMaxSeconds, answerOnce } from './videoClient.native';
import type { CallScreenProps } from './CallScreen';

export type { CallScreenProps };

type Phase = 'ringing' | 'connecting' | 'live' | 'ended';
type EndReason = 'ended' | 'declined' | 'noAnswer' | 'limit' | 'failed' | 'permission' | CallError;
const END_KEYS = ['ended', 'declined', 'noAnswer', 'limit', 'failed', 'permission'];

const FINISHED = ['ended', 'missed', 'declined'];

function leaveScreen() {
  if (router.canGoBack()) router.back();
  else router.replace('/matches');
}

/**
 * Anruf auf dem iPhone. Ob der Anruf läuft, endet oder abgelehnt wurde, sagt unsere
 * eigene Datenbank (Tabelle calls, live); Stream überträgt nur Ton und Bild.
 */
export function CallScreen({ callId, incoming, kind, name, attached = false, systemRings = false }: CallScreenProps) {
  const { t } = useTranslation();
  const client = getVideoClient();
  const [phase, setPhase] = useState<Phase>(incoming && !attached ? 'ringing' : 'connecting');
  const [call, setCall] = useState<Call | null>(null);
  const [maxSeconds, setMaxSeconds] = useState<number | null>(null);
  const [reason, setReason] = useState<EndReason | null>(null);
  const done = useRef(false);
  const mounted = useRef(true);
  const callRef = useRef<Call | null>(null);
  const cleanups = useRef<(() => void)[]>([]);
  const liveRef = useRef(false);
  const video = kind === 'video';

  // Klingelton (Angerufene) bzw. Freiton (Anrufer, erst wenn die Anruf-Tonleitung steht)
  const sound = callSound(phase, incoming);
  useCallSound((sound === 'ringback' && !call) || (sound === 'ring' && systemRings) ? null : sound, phase === 'ended');

  const finish = useCallback(
    async (why: EndReason, opts: { reject?: boolean } = {}) => {
      if (done.current) return;
      done.current = true;
      setReason(why);
      setPhase('ended');
      const c = callRef.current;
      // Ich rufe an und lege vor dem Verbinden auf: auch die iPhone-Anrufanzeige der anderen Seite hört sofort auf
      if (c && !incoming && !liveRef.current && why !== 'declined') {
        await c.reject(why === 'noAnswer' ? 'timeout' : 'cancel').catch(() => undefined);
      }
      try {
        if (c) await c.leave(opts.reject ? { reject: true, reason: 'decline' } : { reject: false });
      } catch {
        // schon verlassen
      }
      callManager.stop();
      await endCall(callId);
      setTimeout(() => {
        if (mounted.current) leaveScreen();
        // Android: Anruf vorbei → nicht mehr über dem Sperrbildschirm (gesperrt → zurück zur PIN)
        lockscreenCallEnded(`screen:${callId}`, systemRings);
      }, why === 'ended' ? 900 : 1800);
    },
    [callId, incoming, systemRings],
  );

  // Unsere Datenbank sagt, wenn die andere Seite auflegt, ablehnt oder nicht abnimmt.
  useEffect(() => {
    if (!supabase || !callId) return;
    const sb = supabase;
    const ch = sb
      .channel(`call-row:${callId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${callId}` }, (p) => {
        const row = p.new as { status?: string; max_seconds?: number };
        if (typeof row.max_seconds === 'number') setMaxSeconds(row.max_seconds);
        if (row.status && FINISHED.includes(row.status)) {
          finish(row.status === 'declined' ? 'declined' : row.status === 'missed' ? 'noAnswer' : 'ended');
        }
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [callId, finish]);

  // Ich rufe an: Schlüssel holen (legt den Anruf bei Stream an und lässt es klingeln), dann beitreten.
  useEffect(() => {
    if (incoming || !callId) return;
    let cancelled = false;
    (async () => {
      // Android: Mikrofon (und Kamera) erst erlauben lassen, bevor es bei der anderen Person klingelt
      if (!(await ensureCallPermissions(video))) return finish('permission');
      if (cancelled) return;
      const tk = await fetchCallToken('call', callId);
      if (cancelled) return;
      if (!tk || !client) return finish('failed');
      if (typeof tk.maxSeconds === 'number') setMaxSeconds(tk.maxSeconds);
      const c = client.call('default', callId);
      callRef.current = c;
      // Abgelehnt auf der iPhone-Anrufanzeige (App dort evtl. geschlossen): Stream meldet es uns
      const offReject = c.on('call.rejected', (e) => {
        if (e.user?.id && e.user.id === tk.userId) return;
        void supabase?.rpc('call_declined', { p_call: callId });
        finish('declined');
      });
      cleanups.current.push(offReject);
      try {
        callManager.start({ audioRole: 'communicator', deviceEndpointType: video ? 'speaker' : 'earpiece' });
        if (video) await c.camera.enable();
        else await c.camera.disable();
        await c.join();
        if (cancelled || done.current) return;
        setCall(c);
      } catch {
        finish('failed');
      }
    })();
    return () => {
      cancelled = true;
    };
    // nur einmal beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callId, incoming]);

  // Schon auf der iPhone-Anrufanzeige angenommen: Stream ist (gleich) beigetreten, wir übernehmen nur
  useEffect(() => {
    if (!attached || !client || !callId) return;
    const c = client.call('default', callId, { reuseInstance: true });
    callRef.current = c;
    const max = answeredMaxSeconds(callId);
    if (max !== null) setMaxSeconds(max);
    // Android: auf der Anrufanzeige angenommen, aber noch nie Mikrofon/Kamera erlaubt → jetzt fragen
    void ensureCallPermissions(video).then(async (ok) => {
      if (!ok) return finish('permission');
      await c.microphone.enable().catch(() => undefined);
      if (video) await c.camera.enable().catch(() => undefined);
    });
    const sub = c.state.callingState$.subscribe((st) => {
      if (st === CallingState.JOINED) setCall(c);
      else if (st === CallingState.LEFT) finish('ended');
    });
    return () => sub.unsubscribe();
    // nur einmal beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callId, attached]);

  // Android: Es klingelt bei uns UND in der Handy-Anzeige. Wird dort angenommen oder abgelehnt,
  // übernimmt dieser Bildschirm (Gespräch) bzw. schliesst sich.
  useEffect(() => {
    if (!incoming || attached || !client || !callId) return;
    const c = client.call('default', callId, { reuseInstance: true });
    const sub = c.state.callingState$.subscribe((st) => {
      if (done.current || callRef.current) return;
      if (st === CallingState.JOINED) {
        callRef.current = c;
        const max = answeredMaxSeconds(callId);
        if (max !== null) setMaxSeconds(max);
        setPhase('connecting');
        void ensureCallPermissions(video).then(async (ok) => {
          if (!ok) return finish('permission');
          await c.microphone.enable().catch(() => undefined);
          if (video) await c.camera.enable().catch(() => undefined);
        });
        setCall(c);
      } else if (st === CallingState.LEFT) {
        finish('declined');
      }
    });
    return () => sub.unsubscribe();
    // nur einmal beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callId, incoming, attached]);

  // Android-Zurück-Taste: soll einen Anruf nicht aus Versehen beenden (dafür gibt es «Auflegen»)
  useEffect(() => {
    if (phase === 'ended') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [phase]);

  // Niemand nimmt ab / niemand ruft mehr an: nach der Klingelzeit aufhören
  useEffect(() => {
    if (phase === 'live' || phase === 'ended') return;
    const timer = setTimeout(() => finish('noAnswer'), (RING_SECONDS + 5) * 1000);
    return () => clearTimeout(timer);
  }, [phase, finish]);

  // Android: während dieses Anrufs darf die App über dem Sperrbildschirm erscheinen
  useEffect(() => {
    lockscreenCallStarted(`screen:${callId}`);
  }, [callId]);

  // Fenster geschlossen (z. B. Wischen zurück): sauber auflegen
  useEffect(
    () => () => {
      mounted.current = false;
      for (const off of cleanups.current) off();
      cleanups.current = [];
      void finish('ended');
    },
    [finish],
  );

  const accept = async () => {
    if (!client) return finish('failed');
    setPhase('connecting');
    if (!(await ensureCallPermissions(video))) {
      if (!callRef.current) callRef.current = client.call('default', callId, { reuseInstance: true });
      return finish('permission', { reject: true });
    }
    const res = await answerOnce(callId);
    if (!res.ok) return finish(res.error === 'unknown' ? 'failed' : res.error);
    setMaxSeconds(res.maxSeconds);
    const c = client.call('default', callId, { reuseInstance: true });
    callRef.current = c;
    try {
      callManager.start({ audioRole: 'communicator', deviceEndpointType: video ? 'speaker' : 'earpiece' });
      if (video) await c.camera.enable();
      else await c.camera.disable();
      await c.join();
      if (done.current) return;
      setCall(c);
    } catch {
      finish('failed');
    }
  };

  const decline = () => {
    if (client && !callRef.current) callRef.current = client.call('default', callId, { reuseInstance: true });
    // Android: auch die Handy-Anzeige (Benachrichtigung) sofort beenden
    if (systemRings) {
      const cid = callRef.current?.cid;
      try {
        if (cid && CallingxModule.isCallTracked(cid)) void CallingxModule.endCallWithReason(cid, 'rejected').catch(() => undefined);
      } catch {
        // ohne Anzeige
      }
    }
    finish('declined', { reject: true });
  };

  const status =
    phase === 'ended'
      ? END_KEYS.includes(reason ?? 'ended')
        ? t(`call.end.${reason ?? 'ended'}`)
        : t(`call.error.${reason}`, { name })
      : phase === 'ringing'
        ? t(video ? 'call.incomingVideo' : 'call.incomingAudio')
        : t(waitingKey(incoming), { name });

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {call && client && phase !== 'ended' ? (
        // Stream-Bausteine (Bild) brauchen StreamVideo als Hülle; Fehler beenden nur den Anruf, nie die App
        <CallErrorBoundary onError={() => finish('failed')}>
          <StreamVideo client={client}>
            <StreamCall call={call}>
              <Live
                name={name}
                incoming={incoming}
                video={video}
                maxSeconds={maxSeconds}
                onLive={() => {
                  liveRef.current = true;
                  setPhase('live');
                }}
                onEnd={(why) => finish(why)}
                call={call}
              />
            </StreamCall>
          </StreamVideo>
        </CallErrorBoundary>
      ) : (
        <SafeAreaView style={styles.center}>
          <Avatar name={name} />
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>
          {phase === 'connecting' ? <ActivityIndicator color={brand.white} style={{ marginTop: 16 }} /> : null}
          <View style={styles.row}>
            {phase === 'ringing' ? (
              <>
                <RoundButton label={t('call.decline')} color={brand.red} onPress={decline}>
                  <View style={styles.hangIcon}><PhoneIcon color={brand.white} size={28} /></View>
                </RoundButton>
                <RoundButton label={t('call.accept')} color={brand.green} onPress={accept}>
                  {video ? <VideoIcon color={brand.white} size={28} /> : <PhoneIcon color={brand.white} size={28} />}
                </RoundButton>
              </>
            ) : phase === 'connecting' ? (
              <RoundButton label={t('call.hangup')} color={brand.red} onPress={() => finish('ended')}>
                <View style={styles.hangIcon}><PhoneIcon color={brand.white} size={28} /></View>
              </RoundButton>
            ) : null}
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

/** Läuft innerhalb von StreamCall: Bild, Ton, Restzeit, Knöpfe */
function Live({
  call,
  name,
  incoming,
  video,
  maxSeconds,
  onLive,
  onEnd,
}: {
  call: Call;
  name: string;
  incoming: boolean;
  video: boolean;
  maxSeconds: number | null;
  onLive: () => void;
  onEnd: (why: EndReason) => void;
}) {
  const { t } = useTranslation();
  const { useLocalParticipant, useRemoteParticipants, useMicrophoneState, useCameraState } = useCallStateHooks();
  const local = useLocalParticipant();
  const remote = useRemoteParticipants()[0];
  const { isMute } = useMicrophoneState();
  const { isMute: camOff } = useCameraState();
  // Lautsprecher: bei Video an, bei Sprachanruf am Ohr (wie beim Telefon)
  const [speakerOn, setSpeakerOn] = useState(video);
  const toggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    try {
      callManager.speaker.setForceSpeakerphoneOn(next);
    } catch {
      setSpeakerOn(!next);
    }
  };
  useEffect(() => {
    if (!video) return;
    try {
      callManager.speaker.setForceSpeakerphoneOn(true);
    } catch {
      // Ton bleibt, wo er ist
    }
  }, [video]);
  const [connectedAt, setConnectedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (remote && connectedAt === null) {
      setConnectedAt(Date.now());
      onLive();
    }
    // andere Seite hat aufgelegt
    if (!remote && connectedAt !== null) onEnd('ended');
  }, [remote, connectedAt, onLive, onEnd]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = maxSeconds === null ? null : callRemaining(maxSeconds, connectedAt, now);
  useEffect(() => {
    if (left === 0 && connectedAt !== null) onEnd('limit');
  }, [left, connectedAt, onEnd]);

  const warn = left !== null && connectedAt !== null && left <= CALL_WARN_SECONDS;

  return (
    <View style={StyleSheet.absoluteFill}>
      {video && remote ? (
        <ParticipantView
          participant={remote}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          ParticipantLabel={null}
          ParticipantReaction={null}
          ParticipantNetworkQualityIndicator={null}
        />
      ) : null}
      <SafeAreaView style={styles.live}>
        <View style={styles.top}>
          {!(video && remote) ? <Avatar name={name} /> : null}
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {connectedAt === null ? t(waitingKey(incoming), { name }) : left !== null ? clock(left) : ''}
          </Text>
          {warn ? (
            <View style={styles.warn} accessibilityRole="alert">
              <Text style={styles.warnText}>{t('call.warn')}</Text>
            </View>
          ) : null}
        </View>
        {video && local ? (
          <View style={styles.pip}>
            <ParticipantView
              participant={local}
              style={StyleSheet.absoluteFill}
              objectFit="cover"
              videoZOrder={1}
              ParticipantLabel={null}
              ParticipantReaction={null}
              ParticipantNetworkQualityIndicator={null}
            />
          </View>
        ) : null}
        <View style={styles.row}>
          <RoundButton label={t(isMute ? 'call.unmute' : 'call.mute')} color={isMute ? brand.white : 'rgba(255,255,255,0.18)'} onPress={() => call.microphone.toggle()}>
            {isMute ? <MicOffIcon color={brand.navy} size={26} /> : <MicIcon color={brand.white} size={26} />}
          </RoundButton>
          <RoundButton label={t(speakerOn ? 'call.speakerOff' : 'call.speakerOn')} color={speakerOn ? brand.white : 'rgba(255,255,255,0.18)'} onPress={toggleSpeaker}>
            <SpeakerIcon color={speakerOn ? brand.navy : brand.white} size={26} />
          </RoundButton>
          {video ? (
            <>
              <RoundButton label={t(camOff ? 'call.cameraOn' : 'call.cameraOff')} color={camOff ? brand.white : 'rgba(255,255,255,0.18)'} onPress={() => call.camera.toggle()}>
                {camOff ? <VideoOffIcon color={brand.navy} size={26} /> : <VideoIcon color={brand.white} size={26} />}
              </RoundButton>
              <RoundButton label={t('call.flip')} color="rgba(255,255,255,0.18)" onPress={() => call.camera.flip()} disabled={camOff}>
                <FlipIcon color={brand.white} size={26} />
              </RoundButton>
            </>
          ) : null}
          <RoundButton label={t('call.hangup')} color={brand.red} onPress={() => onEnd('ended')}>
            <View style={styles.hangIcon}><PhoneIcon color={brand.white} size={28} /></View>
          </RoundButton>
        </View>
      </SafeAreaView>
    </View>
  );
}

class CallErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Avatar({ name }: { name: string }) {
  return (
    <View style={styles.avatar} importantForAccessibility="no">
      <Text style={styles.avatarText}>{(name.trim()[0] ?? '·').toUpperCase()}</Text>
    </View>
  );
}

function RoundButton({
  label,
  color,
  onPress,
  disabled,
  children,
}: {
  label: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.btnWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [styles.btn, { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
      >
        {children}
      </Pressable>
      <Text style={styles.btnLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.navy },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  live: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 16 },
  top: { alignItems: 'center', paddingTop: 40 },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: { color: brand.white, fontFamily: fonts.heading, fontSize: 48 },
  name: { color: brand.white, fontFamily: fonts.heading, fontSize: 30, textAlign: 'center' },
  status: { color: 'rgba(255,255,255,0.85)', fontFamily: fonts.bodyMedium, fontSize: 17, marginTop: 6, textAlign: 'center' },
  warn: { marginTop: 14, backgroundColor: brand.yellow, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  warnText: { color: brand.navy, fontFamily: fonts.bodySemiBold, fontSize: 15, textAlign: 'center' },
  pip: {
    position: 'absolute',
    top: 60,
    right: 16,
    width: 104,
    height: 150,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: '#000',
  },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 40, marginBottom: 24 },
  btnWrap: { alignItems: 'center', width: 66 },
  btn: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  btnLabel: { color: brand.white, fontFamily: fonts.body, fontSize: 12, marginTop: 6, textAlign: 'center' },
  hangIcon: { transform: [{ rotate: '135deg' }] },
});
