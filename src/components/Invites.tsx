'use client';

import { Alert, Button, Card, CardContent, IconButton, Stack, TextField, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { ErrorNote } from '@/components/ui';
import { fetcher, formatDate, send } from '@/lib/client';

interface PendingInvite {
  _id: string;
  email: string;
  expiresAt: string;
}

/** Admin only: creates sign-up links to pass on, and withdraws unused ones. */
export default function Invites() {
  const { t } = useTranslation();
  const { data, mutate } = useSWR<PendingInvite[]>('/api/invites', fetcher);
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      void mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  const invite = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      setCreated(await send('/api/invites', 'POST', { email }));
      setCopied(false);
      setEmail('');
    });
  };

  const withdraw = (pending: PendingInvite) =>
    run(async () => {
      await send(`/api/invites/${pending._id}`, 'DELETE');
      if (created?.email === pending.email) setCreated(null);
    });

  const copy = async () => {
    if (!created) return;
    // Refused outside https; the link can still be selected by hand.
    await navigator.clipboard?.writeText(created.url).then(() => setCopied(true), () => {});
  };

  return (
    <Card sx={{ mt: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {t('invites.title')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t('invites.description')}
        </Typography>

        <ErrorNote error={error} />

        <Stack component="form" onSubmit={invite} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label={t('invites.email')}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            sx={{ flex: 1 }}
          />
          <Button type="submit" variant="contained" disabled={busy || !email} sx={{ flexShrink: 0 }}>
            {t('invites.create')}
          </Button>
        </Stack>

        {created && (
          <Alert severity="success" sx={{ mt: 2, '& .MuiAlert-message': { flex: 1, minWidth: 0 } }}>
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              {t('invites.created', { email: created.email })}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                label={t('invites.link')}
                value={created.url}
                size="small"
                onFocus={(e) => e.target.select()}
                slotProps={{ htmlInput: { readOnly: true } }}
                sx={{ flex: 1 }}
              />
              <Button onClick={copy}>{copied ? t('invites.copied') : t('invites.copy')}</Button>
            </Stack>
          </Alert>
        )}

        {data && data.length > 0 && (
          <Stack spacing={1} sx={{ mt: 3 }}>
            <Typography variant="subtitle2">{t('invites.pending')}</Typography>
            {data.map((pending) => (
              <Stack key={pending._id} direction="row" alignItems="center" spacing={1}>
                <Stack sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap>
                    {pending.email}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t('invites.expires', { date: formatDate(pending.expiresAt) })}
                  </Typography>
                </Stack>
                <IconButton
                  onClick={() => withdraw(pending)}
                  disabled={busy}
                  aria-label={t('invites.withdraw', { email: pending.email })}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
