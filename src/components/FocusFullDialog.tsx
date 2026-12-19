import { router } from 'expo-router';
import { Modal, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * Fokus-Regel: Alle Gespräche sind belegt → zuerst eines freundlich beenden.
 * Kommt, bevor ein Interesse geschickt wird (das Interesse wird dann nicht geschickt).
 */
export function FocusFullDialog({ visible, max, onClose }: { visible: boolean; max: number; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);

  const toMatches = () => {
    onClose();
    router.navigate('/matches');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('focus.fullTitle', { n: max })}</Text>
          <Text style={[styles.text, { color: app.text }]}>{t('focus.fullText', { n: max })}</Text>
          <PrimaryButton label={t('focus.fullToMatches')} onPress={toMatches} />
          <LinkButton label={t('focus.fullCancel')} onPress={onClose} />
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
});
