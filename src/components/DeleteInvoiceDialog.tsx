'use client';

import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { send } from '@/lib/client';

export default function DeleteInvoiceDialog({
  open,
  invoice,
  onClose,
  onDeleted,
}: {
  open: boolean;
  invoice: { _id: string; entryCount?: number };
  onClose: () => void;
  onDeleted: () => void | Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [hours, setHours] = useState<'delete' | 'unbill'>('unbill');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setHours('unbill');
      setError(null);
    }
  }, [open]);

  const remove = async () => {
    setError(null);
    setBusy(true);
    try {
      await send(`/api/invoices/${invoice._id}`, 'DELETE', { hours });
      onClose();
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{t('invoices.deleteTitle')}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <DialogContentText sx={{ mb: 2 }}>{t('invoices.deleteMessage')}</DialogContentText>

        {(invoice.entryCount ?? 0) > 0 && (
          <FormControl component="fieldset">
            <FormLabel component="legend">{t('invoices.hoursHeading')}</FormLabel>
            <RadioGroup value={hours} onChange={(e) => setHours(e.target.value as 'delete' | 'unbill')}>
              <FormControlLabel value="unbill" control={<Radio size="small" />} label={t('invoices.hoursUnbill')} />
              <FormControlLabel value="delete" control={<Radio size="small" />} label={t('invoices.hoursDelete')} />
            </RadioGroup>
          </FormControl>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          onClick={remove}
        >
          {t('common.delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
