import { useTranslation } from 'react-i18next';

import { AppScreen, PlaceholderCard } from '@/components/AppScreen';
import { aboutOther } from '@/i18n/gender';
import { useTheme } from '@/theme/ThemeContext';

export default function Matches() {
  const { t } = useTranslation();
  const { gender } = useTheme();
  return (
    <AppScreen title={t('tabs.matches')}>
      <PlaceholderCard text={t('matches.empty', aboutOther(gender))} stage={3} />
    </AppScreen>
  );
}
