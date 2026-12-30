import { useTranslation } from 'react-i18next';

import { maskDate, parseDate } from '@/utils/date';
import { TextField } from './text-field';

const COMPLETE = 'dd/mm/yyyy'.length;

interface DateFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
}

/** A date typed with digits only. The slashes are added while typing. */
export function DateField({ label, value, onChangeText }: DateFieldProps) {
  const { t } = useTranslation();
  const invalid = value.length === COMPLETE && parseDate(value) === null;

  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(text) => onChangeText(maskDate(text))}
      placeholder={t('history.datePlaceholder')}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={COMPLETE}
      error={invalid ? t('history.invalidDate') : undefined}
    />
  );
}
