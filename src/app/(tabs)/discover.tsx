import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';

export default function Discover() {
  const { t } = useTranslation();
  return (
    <AppScreen title={t('tabs.discover')}>
      <PlaceholderCard text={t('discover.placeholder')} stage={3} />
    </AppScreen>
  );
}
