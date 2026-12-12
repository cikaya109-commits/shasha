/**
 * Schöne Schrift für Arabisch und Urdu.
 * Unsere Markenschriften (Afacad Flux, Instrument Sans) haben keine arabischen Buchstaben – das Handy nahm
 * bisher irgendeine Ersatzschrift. Jetzt: Text mit arabischer Schrift bekommt Noto Naskh Arabic,
 * bei Urdu als App-Sprache Noto Nastaliq Urdu (die in Pakistan übliche Schreibweise).
 * Lateinischer Text (Namen, Logo, Zahlen) behält die Markenschrift.
 */
import * as Font from 'expo-font';
import type { TextStyle } from 'react-native';

import { fonts } from '@/theme/tokens';

export const SCRIPT_FONTS = {
  naskh: { regular: 'NotoNaskhArabic_400Regular', bold: 'NotoNaskhArabic_700Bold' },
  nastaliq: { regular: 'NotoNastaliqUrdu_400Regular', bold: 'NotoNastaliqUrdu_700Bold' },
} as const;

export type Script = keyof typeof SCRIPT_FONTS;

/** Arabische Schrift (Arabisch, Urdu, Persisch …) im Text? */
const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
export const hasArabicScript = (text: string): boolean => ARABIC.test(text);

/** Arabische Abschnitte (mit Leerzeichen/ZWNJ dazwischen) – alles andere (Latein, Zahlen 0-9) bleibt Markenschrift */
const ARABIC_RUN = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+(?:[\s\u200c\u200d]+[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+)*/g;

export type ScriptRun = { text: string; arabic: boolean };

/** Teilt Text in Abschnitte: arabische Schrift vs. alles andere. Zusammengefügt ergibt es wieder den Text. */
export function splitScript(text: string): ScriptRun[] {
  const runs: ScriptRun[] = [];
  let last = 0;
  for (const m of text.matchAll(ARABIC_RUN)) {
    const i = m.index ?? 0;
    if (i > last) runs.push({ text: text.slice(last, i), arabic: false });
    runs.push({ text: m[0], arabic: true });
    last = i + m[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), arabic: false });
  return runs;
}

/** Welche Schrift für arabische Buchstaben: Urdu-Oberfläche → Nastaliq, sonst Naskh */
export const scriptFor = (lang: string): Script => (lang.startsWith('ur') ? 'nastaliq' : 'naskh');

const BOLD = new Set<string>([fonts.heading, fonts.bodySemiBold]);

const isBold = (style: TextStyle) =>
  (!!style.fontFamily && BOLD.has(style.fontFamily)) || (!!style.fontWeight && Number(style.fontWeight) >= 600);

/** Stil nur für die arabischen Buchstaben innerhalb eines Textes (lateinische behalten die Markenschrift) */
export function scriptSpanStyle(style: TextStyle, script: Script): TextStyle {
  const f = SCRIPT_FONTS[script];
  return { fontFamily: isBold(style) ? f.bold : f.regular, fontWeight: 'normal', letterSpacing: 0 };
}

/** Zeilenhöhe für einen Absatz mit arabischen Buchstaben (sonst schneiden Nastaliq-Bögen ab) */
export function scriptLineHeight(style: TextStyle, script: Script): number | undefined {
  const size = style.fontSize ?? 14;
  const minLine = Math.round(size * (script === 'nastaliq' ? 2.0 : 1.6));
  return style.lineHeight ? Math.max(style.lineHeight, minLine) : undefined;
}

/** Stil für Text in arabischer Schrift: passende Schrift, keine Sperrung (zerreisst die Buchstaben), genug Zeilenhöhe */
export function scriptStyle(style: TextStyle, script: Script): TextStyle {
  const f = SCRIPT_FONTS[script];
  return {
    ...style,
    fontFamily: isBold(style) ? f.bold : f.regular,
    fontWeight: undefined,
    letterSpacing: 0,
    lineHeight: scriptLineHeight(style, script),
  };
}

// ---- Laden (erst wenn gebraucht) und Bescheid geben, sobald geladen ----
const loaded: Record<Script, boolean> = { naskh: false, nastaliq: false };
const loading: Partial<Record<Script, Promise<void>>> = {};
const listeners = new Set<() => void>();
let version = 0;

export const scriptFontsVersion = () => version;
export function subscribeScriptFonts(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function scriptLoaded(script: Script): boolean {
  return loaded[script];
}

export function ensureScriptFont(script: Script): void {
  if (loaded[script] || loading[script]) return;
  const files: Record<string, Font.FontSource> =
    script === 'naskh'
      ? {
          [SCRIPT_FONTS.naskh.regular]: require('@expo-google-fonts/noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf'),
          [SCRIPT_FONTS.naskh.bold]: require('@expo-google-fonts/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'),
        }
      : {
          [SCRIPT_FONTS.nastaliq.regular]: require('@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf'),
          [SCRIPT_FONTS.nastaliq.bold]: require('@expo-google-fonts/noto-nastaliq-urdu/700Bold/NotoNastaliqUrdu_700Bold.ttf'),
        };
  loading[script] = Font.loadAsync(files)
    .then(() => {
      loaded[script] = true;
      version++;
      listeners.forEach((l) => l());
    })
    .catch(() => {
      // Ohne Schrift geht es mit der Ersatzschrift des Handys weiter
    });
}
