import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { aboutMe } from '@/i18n/gender';
import { isRTL, type Language } from '@/i18n/languages';
import { endConversation } from '@/lib/matches';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Props = { visible: boolean; matchId: string; name: string; onClose: () => void; onEnded: () => void };

/** Rückfrage «Gespräch freundlich beenden?» mit dem Abschiedstext (Fokus-Regel). */
export function EndConversationDialog({ visible, matchId, name, onClose, onEnded }: Props) {
  const { t, i18n } = useTranslation();
  const { theme, gender } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const align = rtl ? 'right' : 'left';
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (visible) setError(false);
  }, [visible]);

  const confirm = async () => {
    setEnding(true);
    setError(false);
    const ok = await endConversation(matchId);
    setEnding(false);
    if (!ok) return setError(true);
    onEnded();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text, textAlign: align }]}>{t('focus.confirmTitle')}</Text>
          <Text style={[styles.text, { color: app.text, textAlign: align }]}>{t('focus.confirmText', { name })}</Text>
          <View style={[styles.quote, { backgroundColor: app.background[0] }]}>
            <Text style={[styles.text, { color: app.text, fontStyle: 'italic', textAlign: align }]}>«{t('focus.farewellText', aboutMe(gender))}»</Text>
          </View>
          <Text style={[styles.text, { color: app.textMuted, textAlign: align }]}>{t('focus.confirmAfter')}</Text>
          {error ? <Text accessibilityRole="alert" style={[styles.error, { color: app.error }]}>{t('focus.error')}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={ending}
            onPress={confirm}
            style={({ pressed }) => [styles.btn, { backgroundColor: app.accent, opacity: pressed || ending ? 0.7 : 1 }]}
          >
            {ending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>{t('focus.confirm')}</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" disabled={ending} onPress={onClose} style={styles.cancel}>
            <Text style={[styles.cancelText, { color: app.textMuted }]}>{t('block.cancel')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 12 },
  dialog: { borderRadius: 20, padding: 20, gap: 12, marginBottom: 12 },
  title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  quote: { borderRadius: 14, padding: 12 },
  error: { fontFamily: fonts.bodyMedium, fontSize: 13, textAlign: 'center' },
  btn: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  btnText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: '#FFFFFF' },
  cancel: { paddingVertical: 16, alignItems: 'center' },
  cancelText: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
});
