import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { OfferForm } from '@/core/form';
import type { CurrencyCode } from '@/core/types';
import type { FormErrors } from '@/core/validate';
import { offerLetter, offerTitle } from '@/utils/report';
import { Card } from './card';
import { IconButton } from './icon-button';
import { OfferFields, PaymentFields, paymentSummary } from './offer-fields';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';
import { Collapsible } from './ui/collapsible';

interface OfferCardProps {
  /** Position of the offer, which the functions below receive. */
  index: number;
  offer: OfferForm;
  currency: CurrencyCode;
  errors?: FormErrors['offers'][number];
  /** Shows the down payment and the first-payment timing. */
  isOpen: boolean;
  onChange: (index: number, patch: Partial<OfferForm>) => void;
  onToggle: (index: number) => void;
  onRemove: (index: number) => void;
}

/**
 * One of the offers being compared. There can be many, so typing in one must not draw the others
 * again: the functions have to stay the same between renders.
 */
export const OfferCard = memo(function OfferCard({
  index,
  offer,
  currency,
  errors,
  isOpen,
  onChange,
  onToggle,
  onRemove,
}: OfferCardProps) {
  const { t } = useTranslation();
  const change = (patch: Partial<OfferForm>) => onChange(index, patch);
  const fields = { offer, currency, errors, onChange: change };

  return (
    <Card>
      <View style={styles.heading}>
        <ThemedText type="heading" accessibilityRole="header" style={styles.title}>
          {offerTitle(index)}
        </ThemedText>
        <IconButton
          name="trash"
          label={t('input.removeOffer', { letter: offerLetter(index) })}
          onPress={() => onRemove(index)}
        />
      </View>
      <TextField
        label={t('input.store')}
        value={offer.store}
        onChangeText={(store) => change({ store })}
        hint={t('input.storeHint')}
        maxLength={40}
      />
      <OfferFields {...fields} />
      <Collapsible
        title={t('input.paymentOptions')}
        summary={paymentSummary(offer, currency)}
        open={isOpen}
        onToggle={() => onToggle(index)}>
        <PaymentFields {...fields} />
      </Collapsible>
    </Card>
  );
});

const styles = StyleSheet.create({
  // The button is larger than its icon, so the margins bring the icon closer to the corner.
  heading: { flexDirection: 'row', alignItems: 'center', margin: -Spacing.two, marginLeft: 0 },
  title: { flex: 1 },
});
