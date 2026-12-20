'use client';

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AddressFields, EmailField, Field, Form } from '@/components/form';
import { send } from '@/lib/client';

export interface ClientRecord {
  _id?: string;
  name: string;
  email: string;
  address: {
    street: string;
    buildingNumber: string;
    zip: string;
    city: string;
    country: string;
  };
  notes: string;
}

export const blankClient = (): ClientRecord => ({
  name: '',
  email: '',
  address: { street: '', buildingNumber: '', zip: '', city: '', country: 'CH' },
  notes: '',
});

export default function ClientDialog({
  open,
  client,
  onClose,
  onSaved,
}: {
  open: boolean;
  client: ClientRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ClientRecord>(blankClient);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(client ? { ...blankClient(), ...client } : blankClient());
      setError(null);
    }
  }, [open, client]);

  const updateAddress = (patch: Partial<ClientRecord['address']>) =>
    setForm((current) => ({ ...current, address: { ...current.address, ...patch } }));

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      const payload = { ...form };
      delete (payload as { _id?: string })._id;
      if (client?._id) await send(`/api/clients/${client._id}`, 'PATCH', payload);
      else await send('/api/clients', 'POST', payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('clientDialog.couldNotBeSaved'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <Form onSubmit={save} sx={{ display: 'contents' }}>
        <DialogTitle>{client?._id ? t('clientDialog.editTitle') : t('clientDialog.newTitle')}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 7 }}>
                <Field
                  name="clientName"
                  label={t('clientDialog.name')}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 5 }}>
                <EmailField
                  name="clientEmail"
                  label={t('clientDialog.email')}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid size={12}>
                <AddressFields value={form.address} onChange={updateAddress} />
              </Grid>
              <Grid size={12}>
                <Field
                  name="notes"
                  label={t('clientDialog.notes')}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  multiline
                  minRows={2}
                  fullWidth
                />
              </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? t('common.saving') : t('clientDialog.save')}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  );
}
