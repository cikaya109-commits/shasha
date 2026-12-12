import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { ErrorText, LinkButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { blockUser } from '@/lib/matches';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** Bestätigung «Name blockieren?». Ruft onBlocked nach Erfolg auf. */
export function BlockDialog({ visible, name, personId, onClose, onBlocked }: { visible: boolean; name: string; personId: string; onClose: () => void; onBlocked: () => void }) {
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
    const ok = await blockUser(personId);
    setBusy(false);
    if (!ok) {
      setError(true);
      return;
    }
    onBlocked();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('block.title', { name })}</Text>
          <Text style={[styles.text, { color: app.text }]}>{t('block.text', { name })}</Text>
          {error ? <ErrorText>{t('block.error')}</ErrorText> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy }}
            disabled={busy}
            onPress={confirm}
            style={({ pressed }) => [styles.danger, { opacity: busy ? 0.6 : pressed ? 0.85 : 1 }]}
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.dangerText}>{t('block.confirm')}</Text>}
          </Pressable>
          <LinkButton label={t('block.cancel')} onPress={onClose} disabled={busy} />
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
  danger: { height: 52, borderRadius: 999, backgroundColor: brand.red, alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: '#FFFFFF' },
});
