/**
 * Text und TextInput der App: wie in React Native, aber arabische Buchstaben bekommen automatisch
 * eine passende Schrift (Naskh bzw. Nastaliq für Urdu). Lateinische Buchstaben und Zahlen im selben Text
 * (z. B. «Elif», «Köln», «CHF 19.90») behalten die Markenschrift – in allen 7 Sprachen gleich.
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
  scriptLineHeight,
  scriptLoaded,
  scriptSpanStyle,
  scriptStyle,
  splitScript,
  type Script,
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

/** Zeichenketten in Abschnitte teilen: nur die arabischen bekommen die arabische Schrift */
function withScriptSpans(children: ReactNode, span: TextStyle): ReactNode {
  let key = 0;
  const map = (c: ReactNode): ReactNode => {
    if (Array.isArray(c)) return c.map(map);
    if (typeof c !== 'string' || !hasArabicScript(c)) return c;
    return splitScript(c).map((r) =>
      r.arabic ? (
        <RNText key={`s${key++}`} style={span}>
          {r.text}
        </RNText>
      ) : (
        r.text
      ),
    );
  };
  return Children.count(children) === 1 && !Array.isArray(children) ? map(children) : map(Children.toArray(children));
}

export function Text(props: ComponentProps<typeof RNText>) {
  const arabic = hasArabicScript(ownText(props.children));
  const script: Script | null = useScript(arabic);
  if (!script) return <RNText {...props} />;
  const flat = (StyleSheet.flatten(props.style) ?? {}) as TextStyle;
  const lineHeight = scriptLineHeight(flat, script);
  return (
    <RNText {...props} style={lineHeight ? [props.style, { lineHeight }] : props.style}>
      {withScriptSpans(props.children, scriptSpanStyle(flat, script))}
    </RNText>
  );
}

export function TextInput(props: ComponentProps<typeof RNTextInput>) {
  const lang = i18n.language ?? '';
  // Ein Eingabefeld kann nur eine Schrift haben: arabische Schrift nur, wenn keine lateinischen Buchstaben drin sind
  const shown = props.value || props.defaultValue || props.placeholder || '';
  const latin = /[A-Za-zÀ-ɏ]/.test(shown);
  const arabic = !latin && (hasArabicScript(shown) || (!shown && (lang.startsWith('ar') || lang.startsWith('ur'))));
  const script = useScript(arabic);
  if (!script) return <RNTextInput {...props} />;
  const flat = (StyleSheet.flatten(props.style) ?? {}) as TextStyle;
  return <RNTextInput {...props} style={scriptStyle(flat, script)} />;
}
