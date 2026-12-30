import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import type { Calculation } from '@/core/types';
import { buildPdf } from './pdf';
import { fileName } from './report';

/** On Android and iOS both exports open the system share sheet (PRD §5.5). See export.web.ts. */

/** Shares a view as a PNG image. */
export async function shareImage(
  view: Parameters<typeof captureRef>[0],
  calculation: Calculation,
  name?: string,
): Promise<void> {
  const captured = new File(
    await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' }),
  );
  const file = new File(Paths.cache, `${fileName(calculation, name)}.png`);
  await captured.move(file, { overwrite: true });
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}

export async function exportPdf(calculation: Calculation, name?: string): Promise<void> {
  const file = new File(Paths.cache, `${fileName(calculation, name)}.pdf`);
  file.create({ overwrite: true });
  file.write(await buildPdf(calculation, name));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
