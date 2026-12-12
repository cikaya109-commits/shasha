import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { isRTL, type Language } from '@/i18n/languages';
import type { BannerPreview } from '@/lib/inbox';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

import { ChatIcon } from './icons';

/** Einblendung oben: «Neue Nachricht von …». Antippen öffnet den Chat, X schliesst. */
export function NewMessageBanner({
  name,
  preview,
  onOpen,
  onClose,
}: {
  name: string;
  preview: BannerPreview;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const insets = useSafeAreaInsets();
  const rtl = isRTL(i18n.language as Language);
  const slide = useRef(new Animated.Value(0)).current;

  const title = t('notify.newFrom', { name });
  const text = preview.kind === 'hidden' ? t('matches.hidden') : preview.kind === 'voice' ? t('matches.voice') : preview.text;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) slide.setValue(1);
        else Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: false }).start();
      });
    AccessibilityInfo.announceForAccessibility?.(`${title}. ${text}`);
  }, [slide, title, text]);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          top: insets.top + 8,
          opacity: slide,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
        },
      ]}
    >
      <View style={[styles.card, { backgroundColor: app.surface, borderColor: app.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${text}`}
          accessibilityHint={t('notify.openHint')}
          style={[styles.main, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
        >
          <View style={[styles.icon, { backgroundColor: app.accent }]}>
            <ChatIcon color={app.onAccent} size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: app.text, textAlign: rtl ? 'right' : 'left' }]} numberOfLines={1}>
              {title}
            </Text>
            {text ? (
              <Text
                style={[styles.text, { color: app.textMuted, textAlign: rtl ? 'right' : 'left', fontStyle: preview.kind === 'text' ? 'normal' : 'italic' }]}
                numberOfLines={1}
              >
                {text}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('notify.close')} hitSlop={10} style={styles.close}>
          <Text style={[styles.x, { color: app.textMuted }]}>✕</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000, elevation: 12, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  main: { flex: 1, alignItems: 'center', gap: 10, minHeight: 44 },
  icon: { width: 36, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
  text: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  close: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  x: { fontSize: 16 },
});
