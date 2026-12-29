import { useTranslation } from 'react-i18next';

import type { Calculation } from '@/core/types';
import { offerRows, rateRow } from '@/utils/report';
import { Card } from './card';
import { DetailRows } from './detail-rows';
import { ThemedText } from './themed-text';

/** The values a single offer was calculated from. For a comparison, ComparisonOptions has them. */
export function InputsCard({ calculation }: { calculation: Calculation }) {
  const { t } = useTranslation();

  return (
    <Card>
      <ThemedText type="smallBold">{t('results.inputs')}</ThemedText>
      <DetailRows rows={[...offerRows(calculation, 0), rateRow(calculation)]} />
    </Card>
  );
}
