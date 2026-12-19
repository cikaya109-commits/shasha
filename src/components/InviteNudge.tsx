import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { inviteNudgeDone, noteAppOpen, takeInviteNudge } from '@/lib/invite';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * Merkt sich die Tage, an denen die App offen war (einmal pro Tag), und zeigt höchstens 2-mal den Hinweis
 * «Gefällt dir shayra.? Lade Freunde ein» – wann, entscheidet der Server (7 Tage, 3 Aktivtage, kein Gold).
 */
export function InviteNudge() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const [visible, setVisible] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = async () => {
      await noteAppOpen();
      // Pro App-Start höchstens einmal fragen; kurz warten, damit nichts anderes gleichzeitig aufgeht
      if (asked.current || Platform.OS === 'web') return;
      asked.current = true;
      timer = setTimeout(async () => {
        if (await takeInviteNudge()) setVisible(true);
      }, 6000);
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') noteAppOpen();
    });
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const later = () => setVisible(false);
  const invite = async () => {
    setVisible(false);
    try {
      await inviteNudgeDone();
    } catch {
      /* nicht wichtig */
    }
    router.push('/invite');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={later}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('invite.nudgeTitle')}</Text>
          <Text style={[styles.text, { color: app.text }]}>{t('invite.nudgeText')}</Text>
          <PrimaryButton tone="gender" label={t('invite.title')} onPress={invite} />
          <LinkButton label={t('invite.later')} onPress={later} />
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
