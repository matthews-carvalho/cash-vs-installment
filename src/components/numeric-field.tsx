import { amountText } from '@/utils/format';
import { parseDecimal } from '@/utils/parse';
import { TextField, type TextFieldProps } from './text-field';

interface NumericFieldProps extends Omit<TextFieldProps, 'keyboardType' | 'inputMode'> {
  value: string;
  onChangeText: (text: string) => void;
  /** "decimal-pad" for money and rates, "number-pad" for whole numbers. */
  keyboardType?: 'decimal-pad' | 'number-pad';
}

/**
 * A number typed in the format of the app's language. Leaving the field rewrites it in that
 * format ("1808.04" becomes "1.808,04"), so the user sees how it was understood.
 */
export function NumericField({
  keyboardType = 'decimal-pad',
  onBlur,
  ...props
}: NumericFieldProps) {
  const { value, onChangeText } = props;

  const tidyUp = () => {
    const parsed = parseDecimal(value);
    if (parsed !== null && amountText(parsed) !== value) onChangeText(amountText(parsed));
  };

  return (
    <TextField
      {...props}
      keyboardType={keyboardType}
      inputMode={keyboardType === 'number-pad' ? 'numeric' : 'decimal'}
      maxLength={20}
      onBlur={(event) => {
        tidyUp();
        onBlur?.(event);
      }}
    />
  );
}
