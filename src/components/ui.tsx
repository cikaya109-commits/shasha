import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

function useAlign() {
  const { i18n } = useTranslation();
  return isRTL(i18n.language as Language) ? 'right' : 'left';
}

/** Gelber Hauptknopf (SPEC: Gelb für Hauptbuttons). */
export function PrimaryButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  const { theme } = useTheme();
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: brand.yellow, opacity: inactive ? 0.5 : pressed ? 0.85 : 1 }]}
    >
      {loading ? (
        <ActivityIndicator color={theme.primaryButton.text} />
      ) : (
        <Text style={[styles.primaryText, { color: theme.gender === 'female' ? brand.roseDeep : brand.navy }]}>{label}</Text>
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
      placeholderTextColor="#8A8D93"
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
          { borderColor: checked ? theme.app.accent : '#8A8D93', backgroundColor: checked ? theme.app.accent : theme.app.surface },
        ]}
      >
        {checked ? <Text style={styles.tick}>✓</Text> : null}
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

export function ErrorText({ children }: { children: ReactNode }) {
  const align = useAlign();
  if (!children) return null;
  return (
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.error, { textAlign: align }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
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
