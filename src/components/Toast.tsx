'use client';

import { Alert, Box, Snackbar } from '@mui/material';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { visuallyHidden } from './form';

const ToastContext = createContext<(message: string) => void>(() => {});

/**
 * Says briefly that something worked. Never for errors: those stay next to what
 * failed until they are dealt with.
 */
export const useToast = () => useContext(ToastContext);

/** Sits in the app's layout, so a message survives moving to another page. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState({ message: '', key: 0 });
  const [open, setOpen] = useState(false);

  const show = useCallback((message: string) => {
    setToast((last) => ({ message, key: last.key + 1 }));
    setOpen(true);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Always there, so that filling it in is announced. */}
      <Box role="status" sx={visuallyHidden}>
        {open && <span key={toast.key}>{toast.message}</span>}
      </Box>
      <Snackbar
        key={toast.key}
        open={open}
        autoHideDuration={4000}
        onClose={(_event, reason) => reason !== 'clickaway' && setOpen(false)}
        // At the top, as the bottom holds the navigation and the editor's save bar.
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{ mt: { xs: 7, md: 0 } }}
        aria-hidden
      >
        <Alert severity="success" variant="filled" role="presentation">
          {toast.message}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  );
}
