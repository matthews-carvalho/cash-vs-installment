import Head from 'expo-router/head';
import type { ReactElement } from 'react';
import { Platform } from 'react-native';

import i18n from '@/i18n';

interface ScreenLayoutProps {
  options: { title?: string };
  children: ReactElement;
}

/** A `screenLayout` for navigators that also shows the screen's title in the browser tab. */
export function withPageTitle({ options, children }: ScreenLayoutProps) {
  if (Platform.OS !== 'web') return children;
  // The structure never changes, because React would rebuild the screen and lose its state.
  return (
    <>
      {options.title ? (
        <Head>
          <title>{`${options.title} | ${i18n.t('common.appName')}`}</title>
        </Head>
      ) : null}
      {children}
    </>
  );
}
