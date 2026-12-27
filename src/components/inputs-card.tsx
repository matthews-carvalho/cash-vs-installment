import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { isComparison } from '@/core/evaluate';
import type { Calculation } from '@/core/types';
import { offerName, offerRows, rateRow } from '@/utils/report';
import { Card } from './card';
import { DetailRows } from './detail-rows';
import { ThemedText } from './themed-text';

/** The values the result was calculated from. */
export function InputsCard({ calculation }: { calculation: Calculation }) {
  const { t } = useTranslation();
  const comparing = isComparison(calculation);

  return (
    <Card>
      <ThemedText type="smallBold">{t('results.inputs')}</ThemedText>
      {calculation.offers.map((offer, index) => (
        <View key={index} style={{ gap: Spacing.two }}>
          {comparing ? <ThemedText type="smallBold">{offerName(offer, index)}</ThemedText> : null}
          <DetailRows rows={offerRows(calculation, index)} />
        </View>
      ))}
      <DetailRows rows={[rateRow(calculation)]} />
    </Card>
  );
}
