import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import i18n from '@/i18n';

/** The HTML page around every route. Web only, and it runs only while exporting. */
export default function Html({ children }: PropsWithChildren) {
  return (
    <html lang={i18n.language}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="description" content={i18n.t('input.subtitle')} />
        <ScrollViewStyleReset />
        {/* Created by scripts/make-offline.mjs. Without it, the app just needs the network. */}
        {__DEV__ ? null : (
          <script
            dangerouslySetInnerHTML={{
              __html: "navigator.serviceWorker?.register('/sw.js').catch(() => {})",
            }}
          />
        )}
      </head>
      <body>{children}</body>
    </html>
  );
}
