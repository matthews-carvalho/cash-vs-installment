import i18n from '@/i18n';

type Separator = ',' | '.';

const PASTED_SYMBOLS = /\s|%|€|£|R\$|US\$|\$|ARS/g;

function parseAs(text: string, decimal: Separator): number | null {
  const group = decimal === ',' ? '\\.' : ',';
  const wellFormed = new RegExp(
    `^-?(\\d+|[1-9]\\d{0,2}(${group}\\d{3})+)?(\\${decimal}\\d*)?$`,
  );
  if (!/\d/.test(text) || !wellFormed.test(text)) return null;
  return Number(text.replace(new RegExp(group, 'g'), '').replace(decimal, '.'));
}

/**
 * Parses a number typed in the format of the app's language (PRD §5.1.1): in Portuguese "1.808"
 * is 1808 and "14,75" is 14.75.
 *
 * Text that can't be in that format is read in the other one, because the decimal key of a phone
 * keyboard follows the phone's language, not the app's: "14.75" can only mean 14.75.
 */
export function parseDecimal(raw: string): number | null {
  const text = raw.replace(PASTED_SYMBOLS, '');
  const decimal = decimalSeparator();
  return parseAs(text, decimal) ?? parseAs(text, decimal === ',' ? '.' : ',');
}

export function decimalSeparator(): Separator {
  return i18n.language.startsWith('pt') ? ',' : '.';
}
