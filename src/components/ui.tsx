import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { isRTL, type Language } from '@/i18n/languages';
import { contactKind } from '@/lib/contact';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

function useAlign() {
  const { i18n } = useTranslation();
  return isRTL(i18n.language as Language) ? 'right' : 'left';
}

/** Gelber Hauptknopf (SPEC: Gelb für Hauptbuttons). tone="gender": dunkles Pink (Frauen) bzw. dunkles Blau (Männer), weisse Schrift. */
export function PrimaryButton({ label, onPress, disabled, loading, tone = 'yellow' }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; tone?: 'yellow' | 'gender' }) {
  const { theme } = useTheme();
  const inactive = disabled || loading;
  const female = theme.gender === 'female';
  const bg = tone === 'gender' ? (female ? brand.roseDeep : brand.navy) : brand.yellow;
  const fg = tone === 'gender' ? brand.white : female ? brand.roseDeep : brand.navy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: bg, opacity: inactive ? 0.5 : pressed ? 0.85 : 1 }]}
    >
      {loading ? (
        <ActivityIndicator color={tone === 'gender' ? brand.white : theme.primaryButton.text} />
      ) : (
        <Text style={[styles.primaryText, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Zurückhaltender Text-Knopf. */
export function LinkButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} hitSlop={8} style={styles.link}>
      <Text style={[styles.linkText, { color: disabled ? theme.app.textMuted : theme.app.accent }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  const { theme } = useTheme();
  const align = useAlign();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.app.textMuted, textAlign: align }]}>{label}</Text>
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const { theme } = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.app.placeholder}
      {...props}
      style={[styles.input, { borderColor: theme.app.border, color: theme.app.text, backgroundColor: theme.app.surface }, props.style]}
    />
  );
}

export function Checkbox({ checked, onToggle, children, testID }: { checked: boolean; onToggle: () => void; children: ReactNode; testID?: string }) {
  const { theme } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={styles.checkRow}
    >
      <View
        style={[
          styles.box,
          { borderColor: checked ? theme.app.accent : theme.app.placeholder, backgroundColor: checked ? theme.app.accent : theme.app.surface },
        ]}
      >
        {checked ? <Text style={[styles.tick, { color: theme.app.onAccent }]}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const { theme } = useTheme();
  const align = useAlign();
  return <Text style={[styles.body, { color: muted ? theme.app.textMuted : theme.app.text, textAlign: align }, style]}>{children}</Text>;
}

/** Warnt sofort, wenn ein Text eine Telefonnummer, E-Mail oder einen Link enthält. */
export function ContactWarning({ text }: { text: string }) {
  const { t } = useTranslation();
  const kind = contactKind(text);
  if (!kind) return null;
  return <ErrorText>{t(`setup.contact.${kind}`)}</ErrorText>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const align = useAlign();
  if (!children) return null;
  return (
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.error, { color: theme.app.error, textAlign: align }]}>
      {children}
    </Text>
  );
}

/** Auswahl-Chips: eine (value) oder mehrere (values) Antworten. */
export function Chips<T extends string>({
  options,
  value,
  values,
  onSelect,
}: {
  options: { value: T; label: string }[];
  value?: T | null;
  values?: T[];
  onSelect: (v: T) => void;
}) {
  const { theme } = useTheme();
  const multi = values !== undefined;
  return (
    <View style={styles.chips} accessibilityRole={multi ? undefined : 'radiogroup'}>
      {options.map((o) => {
        const on = multi ? values.includes(o.value) : o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on }}
            onPress={() => onSelect(o.value)}
            style={[
              styles.chip,
              { borderColor: on ? theme.app.accent : theme.app.border, backgroundColor: on ? theme.app.accent : theme.app.surface },
            ]}
          >
            <Text style={[styles.chipText, { color: on ? theme.app.onAccent : theme.app.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Eine Antwort aus einer Liste (Radio-Knopf mit ganzer Zeile zum Antippen). */
export function RadioRow({ selected, onPress, label }: { selected: boolean; onPress: () => void; label: string }) {
  const { theme } = useTheme();
  const align = useAlign();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.radioRow,
        { borderColor: selected ? theme.app.accent : theme.app.border, backgroundColor: theme.app.surface },
      ]}
    >
      <View style={[styles.radio, { borderColor: selected ? theme.app.accent : theme.app.placeholder }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: theme.app.accent }]} /> : null}
      </View>
      <Text style={[styles.body, { flex: 1, color: theme.app.text, textAlign: align }]}>{label}</Text>
    </Pressable>
  );
}

/** Zahl mit − und + innerhalb von Grenzen. */
export function Stepper({ value, onChange, min, max, label, step = 1 }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string; step?: number }) {
  const { theme } = useTheme();
  const btn = (sign: -1 | 1, text: string) => {
    const next = Math.min(max, Math.max(min, value + sign * step));
    const disabled = next === value;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${text}`}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={[styles.stepBtn, { borderColor: theme.app.border, backgroundColor: theme.app.surface, opacity: disabled ? 0.4 : 1 }]}
      >
        <Text style={[styles.stepBtnText, { color: theme.app.accent }]}>{text}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[styles.stepper, { direction: 'ltr' }]}>
      {btn(-1, '−')}
      <Text accessibilityLabel={label} style={[styles.stepValue, { color: theme.app.text }]}>{value}</Text>
      {btn(1, '+')}
    </View>
  );
}

/** Mehrzeiliges Textfeld mit Zeichenzähler. */
export function TextArea({ value, onChangeText, max, label, placeholder }: { value: string; onChangeText: (v: string) => void; max: number; label: string; placeholder?: string }) {
  const { theme } = useTheme();
  const align = useAlign();
  return (
    <View style={{ gap: 4 }}>
      <Input
        value={value}
        onChangeText={(v) => onChangeText(v.slice(0, max))}
        multiline
        maxLength={max}
        accessibilityLabel={label}
        placeholder={placeholder}
        textAlignVertical="top"
        style={[styles.textArea, { textAlign: align }]}
      />
      <Text style={[styles.counter, { color: theme.app.textMuted }]}>{`${value.length}/${max}`}</Text>
    </View>
  );
}

/** Feld, das eine Auswahl-Liste öffnet (z. B. Land). */
export function SelectButton({ text, placeholder, onPress, label }: { text?: string; placeholder: string; onPress: () => void; label: string }) {
  const { theme } = useTheme();
  const align = useAlign();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.input, styles.select, { borderColor: theme.app.border, backgroundColor: theme.app.surface }]}
    >
      <Text numberOfLines={1} style={[styles.selectText, { color: text ? theme.app.text : theme.app.placeholder, textAlign: align }]}>
        {text ?? placeholder}
      </Text>
      <Text style={{ color: theme.app.textMuted, fontSize: 14 }}>▾</Text>
    </Pressable>
  );
}

/** Zeile mit Titel, Erklärung und Schalter (z. B. Foto-Einstellungen). */
export function SwitchRow({
  title,
  hint,
  value,
  onChange,
  disabled,
  grouped,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  /** In einer SwitchGroup: ohne eigenen Rahmen, mit Trennlinie */
  grouped?: boolean;
}) {
  const { theme } = useTheme();
  const app = theme.app;
  return (
    <View style={[styles.switchRow, grouped ? { borderWidth: 0, borderRadius: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: app.border } : { borderColor: app.border, backgroundColor: app.surface }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.switchTitle, { color: app.text }]}>{title}</Text>
        {hint ? <Text style={[styles.switchHint, { color: app.textMuted }]}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={title}
        trackColor={{ true: app.accent, false: app.switchOff }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </View>
  );
}

/** Karte, die mehrere SwitchRow (grouped) zusammenfasst – wie im Stitch-Entwurf. */
export function SwitchGroup({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return <View style={[styles.group, { borderColor: theme.app.border, backgroundColor: theme.app.surface }]}>{children}</View>;
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 14 },
  switchTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15 },
  switchHint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  radio: { width: 22, height: 22, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 999 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: { width: 48, height: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 24, lineHeight: 28, fontFamily: fonts.bodySemiBold },
  stepValue: { minWidth: 32, textAlign: 'center', fontFamily: fonts.bodySemiBold, fontSize: 20 },
  textArea: { height: 140, paddingTop: 12, fontSize: 16, lineHeight: 22 },
  counter: { alignSelf: 'flex-end', fontFamily: fonts.body, fontSize: 12 },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectText: { flex: 1, fontFamily: fonts.body, fontSize: 17 },
  primary: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  primaryText: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
  link: { alignSelf: 'center', paddingVertical: 8 },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: 14 },
  field: { gap: 6 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
  input: { height: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 17 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tick: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', lineHeight: 18 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  error: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: '#C2373C' },
});
