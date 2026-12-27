import type { CurrencyCode, Decision, SavedCalculation } from '@/core/types';
import { toIsoDate } from './date';

/** Filters of the history (PRD §5.4). `null` means any. Dates are YYYY-MM-DD and inclusive. */
export interface HistoryFilter {
  query: string;
  decision: Decision | null;
  currency: CurrencyCode | null;
  from: string | null;
  to: string | null;
}

/** Ignores case and accents, so "geladeira" and "televisao" find "Geladeira" and "Televisão". */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function filterHistory(
  entries: SavedCalculation[],
  { query, decision, currency, from, to }: HistoryFilter,
): SavedCalculation[] {
  const text = normalize(query);
  return entries.filter((entry) => {
    const day = toIsoDate(new Date(entry.savedAt)); // the user's day, not the UTC day
    return (
      normalize(entry.name).includes(text) &&
      (decision === null || entry.decision === decision) &&
      (currency === null || entry.currency === currency) &&
      (from === null || day >= from) &&
      (to === null || day <= to)
    );
  });
}
