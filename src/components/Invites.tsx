'use client';

import { Alert, Box, Button, Card, CardContent, IconButton, Stack, TextField, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import { EmailField, Form } from '@/components/form';
import { ErrorNote, ItemList, focusContent } from '@/components/ui';
import { fetcher, formatMoment, send } from '@/lib/client';

interface PendingInvite {
  _id: string;
  email: string;
  expiresAt: string;
}

/** Admin only: creates sign-up links to pass on, and withdraws unused ones. */
export default function Invites() {
  const { t } = useTranslation();
  const { data, error: loadError, mutate } = useSWR<PendingInvite[]>('/api/invites', fetcher);
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState<{ email: string; url: string } | null>(null);
  const [copyResult, setCopyResult] = useState<'copied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.somethingWentWrong'));
    } finally {
      setBusy(false);
    }
  };

  const invite = () =>
    run(async () => {
      setCreated(await send('/api/invites', 'POST', { email }));
      setCopyResult(null);
      setEmail('');
    });

  const withdraw = (pending: PendingInvite) =>
    run(async () => {
      await send(`/api/invites/${pending._id}`, 'DELETE');
      if (created?.email === pending.email) setCreated(null);
    }).then(focusContent);

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.url);
      setCopyResult('copied');
    } catch {
      // Refused, or missing outside https. The link can still be selected by hand.
      setCopyResult('failed');
    }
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

        <ErrorNote error={error ?? loadError?.message} />

        <Form
          onSubmit={invite}
          key={created?.url}
          sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', gap: 2 }}
        >
          <EmailField
            label={t('invites.email')}
            name="invitee"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
          />
          <Button type="submit" variant="contained" disabled={busy} sx={{ flexShrink: 0 }}>
            {t('invites.create')}
          </Button>
        </Form>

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
              <Button onClick={copy}>{t('invites.copy')}</Button>
            </Stack>
            <Box role="status">{copyResult && t(`invites.${copyResult}`)}</Box>
          </Alert>
        )}

        {data && data.length > 0 && (
          <Stack spacing={1} sx={{ mt: 3 }}>
            <Typography variant="subtitle2" component="h3">
              {t('invites.pending')}
            </Typography>
            <ItemList>
              {data.map((pending) => (
                <Stack component="li" key={pending._id} direction="row" alignItems="center" spacing={1}>
                  <Stack sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" noWrap>
                      {pending.email}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('invites.expires', { date: formatMoment(pending.expiresAt) })}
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
            </ItemList>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
