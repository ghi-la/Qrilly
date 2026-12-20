'use client';

import { CssBaseline, ThemeProvider } from '@mui/material';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { SessionProvider } from 'next-auth/react';
import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MODE_STORAGE_KEY } from '@/lib/colorScheme';
import { theme } from '@/lib/theme';
import i18n, { resolveInitialLanguage, switchLanguage } from '@/lib/i18n';

export default function Providers({ children }: { children: React.ReactNode }) {
  // Read after mount: the server has no way to know the stored language, so
  // the initial render is always English, then this switches to the real one.
  useEffect(() => {
    switchLanguage(resolveInitialLanguage(), { persist: false });
    document.documentElement.lang = i18n.language;
    const onLanguageChanged = (lang: string) => {
      document.documentElement.lang = lang;
    };
    i18n.on('languageChanged', onLanguageChanged);
    return () => i18n.off('languageChanged', onLanguageChanged);
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <AppRouterCacheProvider options={{ key: 'mui' }}>
        <ThemeProvider theme={theme} defaultMode="system" modeStorageKey={MODE_STORAGE_KEY}>
          <CssBaseline enableColorScheme />
          <SessionProvider>{children}</SessionProvider>
        </ThemeProvider>
      </AppRouterCacheProvider>
    </I18nextProvider>
  );
}
