import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { ChatIcon, CompassIcon, PersonIcon } from '@/components/icons';
import { InviteNudge } from '@/components/InviteNudge';
import { PushPrompt } from '@/components/PushPrompt';
import { useAuth } from '@/lib/auth';
import { badgeLabel } from '@/lib/inbox';
import { useNotifications } from '@/lib/notifications';
import { useOpenWarning } from '@/lib/warnings';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** Tab-Leiste unten: Entdecken, Matches, Profil (Stitch-Prototyp). */
export default function TabsLayout() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const { loading, registered, complete, profile } = useAuth();
  const { count } = useNotifications();
  const warning = useOpenWarning(!loading && registered && !profile?.deletion_requested_at);

  // Die App-Seiten gibt es nur nach abgeschlossener Registrierung
  if (loading) return null;
  if (!registered) return <Redirect href="/" />;
  if (profile?.deletion_requested_at) return <Redirect href="/account-deleting" />;
  if (profile?.last_chance && !profile.last_chance_seen_at) return <Redirect href="/last-chance" />;
  if (!complete) return <Redirect href="/setup" />;
  if (warning) return <Redirect href="/warning" />;

  return (
    <>
      <PushPrompt />
      <InviteNudge />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: app.tabActive,
          tabBarInactiveTintColor: app.tabInactive,
          tabBarStyle: { backgroundColor: app.surface, borderTopColor: app.border, minHeight: 60 },
          tabBarLabelStyle: { fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 16 },
        }}
      >
        <Tabs.Screen
          name="discover"
          options={{ title: t('tabs.discover'), tabBarIcon: ({ color }) => <CompassIcon color={color} size={20} /> }}
        />
        <Tabs.Screen
          name="matches"
          options={{
            title: t('tabs.matches'),
            tabBarIcon: ({ color }) => <ChatIcon color={color} size={20} />,
            tabBarBadge: badgeLabel(count),
            tabBarBadgeStyle: { backgroundColor: brand.green, color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 11 },
            tabBarAccessibilityLabel: count > 0 ? `${t('tabs.matches')}, ${t('notify.badge', { count })}` : t('tabs.matches'),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: t('tabs.profile'), tabBarIcon: ({ color }) => <PersonIcon color={color} size={20} /> }}
        />
      </Tabs>
    </>
  );
}
