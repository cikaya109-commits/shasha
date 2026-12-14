/**
 * Töne beim Anruf (nur solange die App offen ist):
 * - Angerufene: Klingelton in Schleife + Vibration. Respektiert den Lautlos-Schalter (dann nur Vibration).
 * - Anrufer: leiser Freiton über die Anruf-Tonleitung (Ohr bzw. Lautsprecher bei Video).
 * Die Player halten die Audio-Sitzung offen (keepAudioSessionActive), damit beim Stoppen des Tons
 * der laufende Anruf nicht stumm wird; freigegeben wird erst, wenn der Anruf vorbei ist.
 */
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Vibration } from 'react-native';

import type { CallSound } from '@/lib/calls';

const SOURCES = {
  ring: require('../../../assets/sounds/ring.wav'),
  ringback: require('../../../assets/sounds/ringback.wav'),
};

export function useCallSound(sound: CallSound, released: boolean) {
  const players = useRef<Partial<Record<'ring' | 'ringback', AudioPlayer>>>({});

  useEffect(() => {
    let vib: ReturnType<typeof setInterval> | null = null;
    let active = true;
    if (sound) {
      if (sound === 'ring') {
        Vibration.vibrate();
        vib = setInterval(() => Vibration.vibrate(), 2000);
      }
      (async () => {
        try {
          // Klingeln vor dem Anruf: Lautlos-Schalter gilt (wie beim Telefon).
          // Beim Freiton nichts umstellen: dort gehört die Tonleitung schon dem Anruf.
          if (sound === 'ring') await setAudioModeAsync({ playsInSilentMode: false, allowsRecording: false, interruptionMode: 'doNotMix' });
          if (!active) return;
          let p = players.current[sound];
          if (!p) {
            p = createAudioPlayer(SOURCES[sound], { keepAudioSessionActive: true });
            p.loop = true;
            p.volume = sound === 'ring' ? 1 : 0.6;
            players.current[sound] = p;
          }
          await p.seekTo(0);
          if (active) p.play();
        } catch {
          // Ton ist nur Beigabe: Fehler nie den Anruf stören lassen
        }
      })();
    }
    return () => {
      active = false;
      if (vib) clearInterval(vib);
      if (sound === 'ring') Vibration.cancel();
      const p = sound ? players.current[sound] : undefined;
      try {
        p?.pause();
      } catch {
        // schon weg
      }
    };
  }, [sound]);

  // Anruf vorbei oder Bildschirm zu: Player freigeben
  useEffect(() => {
    if (!released) return;
    for (const p of Object.values(players.current)) {
      try {
        p?.pause();
        p?.remove();
      } catch {
        // schon weg
      }
    }
    players.current = {};
  }, [released]);

  useEffect(
    () => () => {
      for (const p of Object.values(players.current)) {
        try {
          p?.remove();
        } catch {
          // schon weg
        }
      }
    },
    [],
  );
}
