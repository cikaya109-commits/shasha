import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { ErrorText, LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** Bestätigung «Profil pausieren?». onConfirm gibt true zurück, wenn es gespeichert ist. */
export function PauseDialog({ visible, onClose, onConfirm }: { visible: boolean; onClose: () => void; onConfirm: () => Promise<boolean> }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    const ok = await onConfirm();
    setBusy(false);
    if (!ok) setError(true);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('pause.dialogTitle')}</Text>
          <Text style={[styles.text, { color: app.text }]}>{t('pause.dialogText')}</Text>
          {error ? <ErrorText>{t('pause.error')}</ErrorText> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy }}
            disabled={busy}
            onPress={confirm}
            style={({ pressed }) => [styles.primary, { backgroundColor: app.accent, opacity: busy ? 0.6 : pressed ? 0.85 : 1 }]}
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{t('pause.confirm')}</Text>}
          </Pressable>
          <LinkButton label={t('pause.cancel')} onPress={onClose} disabled={busy} />
          <LinkButton
            label={t('story.foundLink')}
            onPress={() => {
              onClose();
              router.push('/story');
            }}
            disabled={busy}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 20, padding: 24, gap: 14, width: '100%', maxWidth: 420 },
  title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  primary: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: '#FFFFFF' },
});
