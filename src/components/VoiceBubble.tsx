import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { formatDuration } from '@/lib/voice';
import { fonts } from '@/theme/tokens';

/** Abspiel-Zeile für eine Sprachnachricht (oder die eigene Aufnahme vor dem Senden). */
export function VoiceBubble({
  seconds,
  playing,
  loading,
  progress,
  color,
  trackColor,
  onToggle,
}: {
  seconds: number;
  playing: boolean;
  loading?: boolean;
  /** 0–1, nur wenn diese Nachricht gerade läuft */
  progress: number;
  color: string;
  trackColor: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${playing ? t('chat.pause') : t('chat.play')}, ${t('chat.voiceLength', { time: formatDuration(seconds) })}`}
        onPress={onToggle}
        hitSlop={8}
        style={[styles.btn, { borderColor: color }]}
      >
        {loading ? (
          <ActivityIndicator color={color} size="small" />
        ) : playing ? (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill={color}>
            <Rect x="6" y="5" width="4" height="14" rx="1" />
            <Rect x="14" y="5" width="4" height="14" rx="1" />
          </Svg>
        ) : (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill={color} style={{ marginLeft: 2 }}>
            <Path d="M7 5v14l12-7z" />
          </Svg>
        )}
      </Pressable>
      <View style={[styles.track, { backgroundColor: trackColor }]}>
        <View style={[styles.bar, { width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`, backgroundColor: color }]} />
      </View>
      <Text style={[styles.time, { color }]}>{formatDuration(seconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 190, paddingVertical: 2 },
  btn: { width: 34, height: 34, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 4, borderRadius: 999, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 999 },
  time: { fontFamily: fonts.bodyMedium, fontSize: 13, minWidth: 34, textAlign: 'right' },
});
