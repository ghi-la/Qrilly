'use client';

import { LinearProgress } from '@mui/material';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Suspense, useEffect, useState } from 'react';
import { inAppDestination } from '@/lib/navigation';

/**
 * Next only swaps the page once the next route has loaded, so a click on a
 * link otherwise looks like nothing happened. This starts a top bar on any
 * in-app link click and stops it when the location changes.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);

  useEffect(() => setPending(false), [pathname, search]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (inAppDestination(event)) setPending(true);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  if (!pending) return null;
  return (
    <LinearProgress
      aria-label={t('common.loading')}
      sx={{ position: 'fixed', top: 0, left: 0, right: 0, height: 3, zIndex: (t) => t.zIndex.tooltip + 1 }}
    />
  );
}

export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
