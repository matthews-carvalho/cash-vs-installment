/**
 * Locale-tolerant numeric parsing for free-text inputs. Accepts both Brazilian
 * ("1.500,50") and US ("1,500.50") groupings by treating whichever of comma/dot
 * appears last as the decimal separator.
 */
export function parseDecimal(raw: string): number | null {
  if (raw == null) return null;
  let s = raw.trim().replace(/[^0-9.,-]/g, '');
  if (!s) return null;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  if (lastComma > lastDot) {
    // Comma is the decimal separator; dots are thousands separators.
    s = s.replace(/\./g, '').replace(/,/g, '.');
  } else {
    // Dot is the decimal separator (or none); commas are thousands separators.
    s = s.replace(/,/g, '');
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Parse a whole number from free text (ignores any fractional part). */
export function parseInteger(raw: string): number | null {
  const value = parseDecimal(raw);
  if (value == null) return null;
  return Math.trunc(value);
}
