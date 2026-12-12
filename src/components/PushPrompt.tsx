import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { LinkButton, PrimaryButton } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import {
  listenForPushTaps,
  markPushOffered,
  pushPermission,
  pushSupported,
  registerPush,
  shouldOfferPush,
  wasPushOffered,
} from '@/lib/push';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/**
 * Für angemeldete Personen mit fertigem Profil:
 * - Gerät beim Server anmelden, wenn Benachrichtigungen schon erlaubt sind (aktuelle Sprache mitschicken)
 * - einmal erklären und fragen, bevor das Handy selbst fragt
 * - Tipp auf eine Benachrichtigung öffnet Chat oder Match
 */
export function PushPrompt() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const rtl = isRTL(i18n.language as Language);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => listenForPushTaps((url) => router.push(url as never)), []);

  useEffect(() => {
    if (!pushSupported) return;
    let active = true;
    (async () => {
      const permission = await pushPermission();
      if (permission === 'granted') {
        await registerPush(i18n.language, false);
        return;
      }
      const offer = shouldOfferPush({ supported: pushSupported, complete: true, permission, asked: await wasPushOffered() });
      if (active && offer) setVisible(true);
    })();
    return () => {
      active = false;
    };
  }, [i18n.language]);

  const close = async (enable: boolean) => {
    setBusy(true);
    await markPushOffered();
    if (enable) await registerPush(i18n.language, true);
    setBusy(false);
    setVisible(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('push.promptTitle')}</Text>
          <Text style={[styles.text, { color: app.text }]}>{t('push.promptText')}</Text>
          <PrimaryButton label={t('push.enable')} onPress={() => close(true)} loading={busy} />
          <LinkButton label={t('push.later')} onPress={() => close(false)} disabled={busy} />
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
