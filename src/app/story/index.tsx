import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { PlainPage } from '@/components/PlainPage';
import { Body, useAlign } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { loadMatches, sortMatches, type Match } from '@/lib/matches';
import { useTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

/** «Wir haben uns über shayra. gefunden»: zuerst die Person wählen (aus Pause oder Konto löschen). */
export default function StoryPicker() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const align = useAlign();
  const { loading, registered, complete } = useAuth();
  const [list, setList] = useState<Match[] | null>(null);

  useEffect(() => {
    loadMatches().then((r) => setList(r.ok ? sortMatches(r.matches) : []));
  }, []);

  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (!complete) return <Redirect href="/setup" />;

  return (
    <PlainPage title={t('story.title')} back>
      <Body>{t('story.pickHint')}</Body>
      {list === null ? <ActivityIndicator color={app.accent} /> : null}
      {list && list.length === 0 ? <Body muted>{t('story.pickEmpty')}</Body> : null}
      {list?.map((m) => (
        <Pressable
          key={m.match_id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/story/[id]', params: { id: m.match_id } })}
          style={[styles.row, { backgroundColor: app.surface, borderColor: app.border }]}
        >
          <Text style={[styles.name, { color: app.text, textAlign: align }]}>{m.first_name}</Text>
        </Pressable>
      ))}
    </PlainPage>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 18 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
});
