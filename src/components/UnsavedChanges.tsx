'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { inAppDestination } from '@/lib/navigation';
import { ConfirmDialog } from './ui';

function DiscardDialog({ open, onKeep, onDiscard }: { open: boolean; onKeep: () => void; onDiscard: () => void }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      open={open}
      title={t('unsaved.title')}
      message={t('unsaved.message')}
      cancelLabel={t('unsaved.keep')}
      confirmLabel={t('unsaved.discard')}
      onClose={onKeep}
      onConfirm={onDiscard}
    />
  );
}

/** For a dialog with a form: `requestClose` asks first, but only if something was changed. */
export function useCloseGuard(dirty: boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false);
  return {
    requestClose: () => (dirty ? setAsking(true) : onClose()),
    discardDialog: (
      <DiscardDialog
        open={asking}
        onKeep={() => setAsking(false)}
        onDiscard={() => {
          setAsking(false);
          onClose();
        }}
      />
    ),
  };
}

/**
 * For a page with a form: asks before a link in the app, a reload or closing the
 * tab throws edits away. Next has no way to hold back the browser's back button,
 * so that one is not covered.
 */
export function LeaveGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter();
  const [destination, setDestination] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (event: MouseEvent) => {
      const url = inAppDestination(event);
      if (!url) return;
      event.preventDefault();
      event.stopPropagation();
      setDestination(url.pathname + url.search + url.hash);
    };
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Capturing on the window gets there before the link's own handler does.
    window.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty]);

  return (
    <DiscardDialog
      open={destination !== null}
      onKeep={() => setDestination(null)}
      onDiscard={() => {
        if (destination) router.push(destination);
        setDestination(null);
      }}
    />
  );
}
