import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body } from '@/components/ui';

/** Platzhalter für AGB und Datenschutz – die echten Texte kommen in Etappe 7. */
export default function LegalDoc() {
  const { t } = useTranslation();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const title = doc === 'privacy' ? t('legal.privacyTitle') : t('legal.termsTitle');
  return (
    <RegisterFrame title={title}>
      <Body>{t('legal.draft')}</Body>
    </RegisterFrame>
  );
}
