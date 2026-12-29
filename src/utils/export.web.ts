import { captureRef } from 'react-native-view-shot';

import type { Calculation } from '@/core/types';
import { fileName } from './report';

/** On the web both exports download the file (PRD §5.5). */

function download(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}

/** Downloads a view as a PNG image. */
export async function shareImage(
  view: Parameters<typeof captureRef>[0],
  calculation: Calculation,
  name?: string,
): Promise<void> {
  const url = await captureRef(view, { format: 'png', quality: 1, result: 'data-uri' });
  // Browsers limit how tall an image can be. With dozens of offers it can come out empty.
  if (!url.startsWith('data:image/png')) throw new Error('The browser could not draw the image');
  download(url, `${fileName(calculation, name)}.png`);
}

export async function exportPdf(calculation: Calculation, name?: string): Promise<void> {
  // Loaded on demand, because most visits don't export anything.
  const { buildPdf } = await import('./pdf');
  const bytes = await buildPdf(calculation, name);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  download(url, `${fileName(calculation, name)}.pdf`);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
