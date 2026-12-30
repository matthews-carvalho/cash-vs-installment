import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { ReferenceRates } from '@/core/reference-rates';
import { loadReferenceRates, refreshReferenceRates } from '@/storage/reference-rates';

/** The reference rates on the device, updated when the app opens or comes back to the screen. */
export function useReferenceRates(): ReferenceRates {
  const [rates, setRates] = useState<ReferenceRates>({});

  useEffect(() => {
    let active = true;
    const show = (next: ReferenceRates) => {
      if (active) setRates(next);
    };
    const refresh = () => refreshReferenceRates().then(show);

    loadReferenceRates().then(show).then(refresh);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return rates;
}
