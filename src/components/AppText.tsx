/**
 * Text und TextInput der App: wie in React Native, aber Text in arabischer Schrift bekommt automatisch
 * eine passende Schrift (Naskh bzw. Nastaliq für Urdu). Alle Seiten nutzen diese Bausteine.
 */
import { Children, useEffect, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextStyle,
} from 'react-native';

import i18n from '@/i18n';
import {
  ensureScriptFont,
  hasArabicScript,
  scriptFontsVersion,
  scriptFor,
  scriptLoaded,
  scriptStyle,
  subscribeScriptFonts,
} from '@/lib/scriptFonts';

/** Nur die Zeichenketten direkt im Text (verschachtelte <Text> regeln ihre Schrift selbst) */
function ownText(children: ReactNode): string {
  let out = '';
  Children.forEach(children, (c) => {
    if (typeof c === 'string' || typeof c === 'number') out += String(c);
    else if (Array.isArray(c)) out += ownText(c);
  });
  return out;
}

const subscribeLang = (fn: () => void) => {
  i18n.on('languageChanged', fn);
  return () => i18n.off('languageChanged', fn);
};
const currentLang = () => i18n.language ?? '';

function useScript(wanted: boolean) {
  useSyncExternalStore(subscribeScriptFonts, scriptFontsVersion, scriptFontsVersion);
  const lang = useSyncExternalStore(subscribeLang, currentLang, currentLang);
  const script = scriptFor(lang);
  useEffect(() => {
    if (wanted) ensureScriptFont(script);
  }, [wanted, script]);
  return wanted && scriptLoaded(script) ? script : null;
}

export function Text(props: ComponentProps<typeof RNText>) {
  const arabic = hasArabicScript(ownText(props.children));
  const script = useScript(arabic);
  if (!script) return <RNText {...props} />;
  const flat = (StyleSheet.flatten(props.style) ?? {}) as TextStyle;
  return <RNText {...props} style={scriptStyle(flat, script)} />;
}

export function TextInput(props: ComponentProps<typeof RNTextInput>) {
  const lang = i18n.language ?? '';
  const arabic = hasArabicScript(props.value ?? props.defaultValue ?? '') || lang.startsWith('ar') || lang.startsWith('ur');
  const script = useScript(arabic);
  if (!script) return <RNTextInput {...props} />;
  const flat = (StyleSheet.flatten(props.style) ?? {}) as TextStyle;
  return <RNTextInput {...props} style={scriptStyle(flat, script)} />;
}
