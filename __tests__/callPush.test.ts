jest.mock('@stream-io/video-react-native-sdk', () => ({
  StreamVideoClient: { getOrCreateInstance: jest.fn() },
  StreamVideoRN: { onPushLogout: jest.fn(), setPushConfig: jest.fn(), setRingingCallLifecycleHooks: jest.fn() },
}));
jest.mock('@/lib/supabase', () => ({ supabase: null }));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));
const mockAnswerCall = jest.fn();
const mockEndCall = jest.fn(async () => undefined);
jest.mock('@/lib/calls', () => ({
  answerCall: (...a: unknown[]) => mockAnswerCall(...a),
  endCall: (...a: unknown[]) => mockEndCall(...(a as [])),
  fetchCallToken: jest.fn(async () => null),
}));

import { StreamVideoRN } from '@stream-io/video-react-native-sdk';

import { callTitle, FCM_PROVIDER, setupCallPush, VOIP_PROVIDER } from '@/components/calls/pushSetup.native';
import { answeredMaxSeconds, answerOnce, beforeIncomingJoin } from '@/components/calls/videoClient.native';

describe('Klingeln bei geschlossener App', () => {
  beforeEach(() => {
    mockAnswerCall.mockReset();
    mockEndCall.mockClear();
  });

  it('Annehmen geht genau einmal an unsere Datenbank (App-Knopf + iPhone-Anzeige)', async () => {
    mockAnswerCall.mockResolvedValue({ ok: true, maxSeconds: 1800 });
    await answerOnce('c1');
    await beforeIncomingJoin('c1');
    expect(mockAnswerCall).toHaveBeenCalledTimes(1);
    expect(answeredMaxSeconds('c1')).toBe(1800);
  });

  it('keine Minuten mehr o. Ä.: Beitritt wird abgebrochen und der Anruf beendet', async () => {
    mockAnswerCall.mockResolvedValue({ ok: false, error: 'no_minutes_me' });
    await expect(beforeIncomingJoin('c2')).rejects.toThrow('no_minutes_me');
    expect(mockEndCall).toHaveBeenCalledWith('c2');
    expect(answeredMaxSeconds('c2')).toBeNull();
  });

  it('Einstellungen: Vorname zeigen, nicht in der iPhone-Anrufliste, ein Push-Anbieter', () => {
    setupCallPush();
    setupCallPush();
    expect(StreamVideoRN.setPushConfig).toHaveBeenCalledTimes(1);
    const cfg = (StreamVideoRN.setPushConfig as jest.Mock).mock.calls[0][0];
    expect(cfg.ios.callsHistory).toBe(false);
    expect(cfg.ios.pushProviderName).toBe(VOIP_PROVIDER);
    expect(cfg.ios.supportsVideo).toBe(true);
    expect(StreamVideoRN.setRingingCallLifecycleHooks).toHaveBeenCalledTimes(1);
  });

  it('Android: eigener Push-Anbieter, eigener Anruf-Kanal, Titel mit Vorname und shayra.', () => {
    const cfg = (StreamVideoRN.setPushConfig as jest.Mock).mock.calls[0][0];
    expect(cfg.android.pushProviderName).toBe(FCM_PROVIDER);
    expect(cfg.android.incomingChannel.id).toBe('incoming_calls');
    expect(cfg.android.incomingChannel.name).toBeTruthy();
    expect(cfg.android.smallIcon).toBe('notification_icon');
    expect(cfg.android.titleTransformer('Leyla', true)).toBe('Leyla · shayra.');
    expect(callTitle('  ')).toBe('shayra.');
  });

  it('eigene ausgehende Anrufe lösen kein «Annehmen» aus', async () => {
    const hooks = (StreamVideoRN.setRingingCallLifecycleHooks as jest.Mock).mock.calls[0][0];
    await hooks.onBeforeCallJoin({ id: 'c3', isCreatedByMe: true });
    expect(mockAnswerCall).not.toHaveBeenCalled();
    mockAnswerCall.mockResolvedValue({ ok: true, maxSeconds: 600 });
    await hooks.onBeforeCallJoin({ id: 'c4', isCreatedByMe: false });
    expect(mockAnswerCall).toHaveBeenCalledWith('c4');
  });

  it('Firebase wird nicht in die iPhone-App eingebaut', () => {
    const cfg = require('../react-native.config.js');
    expect(cfg.dependencies['@react-native-firebase/app'].platforms.ios).toBeNull();
    expect(cfg.dependencies['@react-native-firebase/messaging'].platforms.ios).toBeNull();
  });
});
